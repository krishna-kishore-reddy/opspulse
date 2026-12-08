package com.opspulse.service;

import com.opspulse.dto.Dto.*;
import com.opspulse.exception.ApiException;
import com.opspulse.model.Incident;
import com.opspulse.model.IncidentUpdate;
import com.opspulse.model.Severity;
import com.opspulse.model.Status;
import com.opspulse.repo.IncidentRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class IncidentService {

    public static final List<String> KNOWN_SERVICES = List.of(
            "api-gateway", "identity-service", "observability", "payments-api", "kubernetes", "mysql-primary");

    private final IncidentRepository repo;
    private final SimpMessagingTemplate ws;

    public IncidentService(IncidentRepository repo, SimpMessagingTemplate ws) {
        this.repo = repo;
        this.ws = ws;
    }

    // ------------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public List<IncidentView> list(Status status, Severity severity, String service, String q) {
        String needle = (q == null || q.isBlank()) ? null : q.toLowerCase();
        return repo.findAllByOrderByCreatedAtDesc().stream()
                .filter(i -> status == null || i.getStatus() == status)
                .filter(i -> severity == null || i.getSeverity() == severity)
                .filter(i -> service == null || service.isBlank() || i.getService().equalsIgnoreCase(service))
                .filter(i -> needle == null
                        || i.getTitle().toLowerCase().contains(needle)
                        || (i.getDescription() != null && i.getDescription().toLowerCase().contains(needle)))
                .map(this::toView)
                .toList();
    }

    @Transactional(readOnly = true)
    public IncidentView get(Long id) {
        return toView(find(id));
    }

    @Transactional(readOnly = true)
    public Stats stats() {
        return computeStats();
    }

    // ----------------------------------------------------------------- commands

    @Transactional
    public IncidentView create(CreateIncident req) {
        Incident i = new Incident(req.title().trim(), req.description(), req.service().trim().toLowerCase(), req.severity());
        i.addUpdate("CREATED", "Incident reported as " + req.severity()
                + " (ack within " + req.severity().getAckMinutes() + " min, resolve within "
                + req.severity().getResolveMinutes() + " min)", req.reporter());
        repo.saveAndFlush(i);
        IncidentView view = toView(i);
        publish("CREATED", view);
        return view;
    }

    @Transactional
    public IncidentView changeStatus(Long id, ChangeStatus req) {
        Incident i = find(id);
        Status from = i.getStatus();
        Status to = req.status();

        if (!from.canMoveTo(to)) {
            throw ApiException.conflict("Cannot move incident from " + from + " to " + to
                    + ". Allowed next states: " + from.allowedNext());
        }
        boolean hasNote = req.note() != null && !req.note().isBlank();
        if (to == Status.RESOLVED && !hasNote) {
            throw ApiException.badRequest("A resolution note is required to resolve an incident");
        }

        Instant now = Instant.now();
        i.setStatus(to);

        switch (to) {
            case ACKNOWLEDGED -> {
                i.setAcknowledgedAt(now);
                if (i.getAssignee() == null) {          // whoever acknowledges owns it
                    i.setAssignee(req.author());
                    i.addUpdate("ASSIGNMENT", req.author() + " took ownership", req.author());
                }
            }
            case RESOLVED -> i.setResolvedAt(now);
            case INVESTIGATING -> {
                if (from == Status.RESOLVED) {           // reopen
                    i.setResolvedAt(null);
                }
            }
            default -> { }
        }

        String msg = (from == Status.RESOLVED ? "Reopened: " : "Status ") + from + " → " + to
                + (hasNote ? " — " + req.note().trim() : "");
        i.addUpdate("STATUS_CHANGE", msg, req.author());

        repo.saveAndFlush(i);
        IncidentView view = toView(i);
        publish("UPDATED", view);
        return view;
    }

    @Transactional
    public IncidentView comment(Long id, AddComment req) {
        Incident i = find(id);
        i.addUpdate("COMMENT", req.message().trim(), req.author());
        repo.saveAndFlush(i);
        IncidentView view = toView(i);
        publish("UPDATED", view);
        return view;
    }

    @Transactional
    public IncidentView assign(Long id, Assign req) {
        Incident i = find(id);
        if (i.getStatus() == Status.RESOLVED) {
            throw ApiException.conflict("Cannot reassign a resolved incident; reopen it first");
        }
        String previous = i.getAssignee();
        i.setAssignee(req.assignee().trim());
        i.addUpdate("ASSIGNMENT", previous == null
                ? "Assigned to " + i.getAssignee()
                : "Reassigned " + previous + " → " + i.getAssignee(), req.author());
        repo.saveAndFlush(i);
        IncidentView view = toView(i);
        publish("UPDATED", view);
        return view;
    }

    /**
     * SLA sweep (called by the scheduler): an incident that stays OPEN longer than its
     * severity's acknowledge window is bumped one severity level, and the clock restarts.
     */
    @Transactional
    public int escalateOverdue() {
        Instant now = Instant.now();
        int count = 0;
        for (Incident i : repo.findByStatus(Status.OPEN)) {
            Severity current = i.getSeverity();
            if (current.isTop()) continue;

            Instant reference = i.getLastEscalatedAt() != null ? i.getLastEscalatedAt() : i.getCreatedAt();
            if (now.isAfter(reference.plus(Duration.ofMinutes(current.getAckMinutes())))) {
                Severity next = current.escalate();
                i.setSeverity(next);
                i.setLastEscalatedAt(now);
                i.setEscalationCount(i.getEscalationCount() + 1);
                i.addUpdate("ESCALATION", "Auto-escalated " + current + " → " + next
                        + ": not acknowledged within " + current.getAckMinutes() + " min", "opspulse-bot");
                repo.saveAndFlush(i);
                publish("ESCALATED", toView(i));
                count++;
            }
        }
        return count;
    }

    // ------------------------------------------------------------------ helpers

    private Incident find(Long id) {
        return repo.findWithTimelineById(id)
                .orElseThrow(() -> ApiException.notFound("Incident " + id + " not found"));
    }

    private static Instant deadline(Incident i) {
        return i.getCreatedAt().plus(Duration.ofMinutes(i.getSeverity().getResolveMinutes()));
    }

    private static boolean breached(Incident i, Instant now) {
        Instant end = i.getResolvedAt() != null ? i.getResolvedAt() : now;
        return end.isAfter(deadline(i));
    }

    private IncidentView toView(Incident i) {
        List<UpdateView> timeline = i.getTimeline().stream()
                .map((IncidentUpdate u) -> new UpdateView(u.getId(), u.getType(), u.getMessage(), u.getAuthor(), u.getCreatedAt()))
                .toList();
        return new IncidentView(i.getId(), i.getTitle(), i.getDescription(), i.getService(),
                i.getSeverity(), i.getStatus(), i.getStatus().allowedNext(), i.getAssignee(),
                i.getCreatedAt(), i.getAcknowledgedAt(), i.getResolvedAt(),
                deadline(i), breached(i, Instant.now()), i.getEscalationCount(), timeline);
    }

    /** Broadcast only after the DB transaction commits, so clients never see rolled-back data. */
    private void publish(String type, IncidentView view) {
        Runnable broadcast = () -> {
            ws.convertAndSend("/topic/incidents", new IncidentEvent(type, view));
            ws.convertAndSend("/topic/stats", computeStats());
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    broadcast.run();
                }
            });
        } else {
            broadcast.run();
        }
    }

    private Stats computeStats() {
        List<Incident> all = repo.findAll();
        Instant now = Instant.now();
        Instant d30 = now.minus(30, ChronoUnit.DAYS);
        Instant d1 = now.minus(1, ChronoUnit.DAYS);

        List<Incident> active = all.stream().filter(i -> i.getStatus() != Status.RESOLVED).toList();

        Map<Severity, Integer> bySeverity = new EnumMap<>(Severity.class);
        for (Severity s : Severity.values()) bySeverity.put(s, 0);
        active.forEach(i -> bySeverity.merge(i.getSeverity(), 1, Integer::sum));

        Map<Status, Integer> byStatus = new EnumMap<>(Status.class);
        for (Status s : Status.values()) byStatus.put(s, 0);
        all.forEach(i -> byStatus.merge(i.getStatus(), 1, Integer::sum));

        int breachedCount = (int) active.stream().filter(i -> breached(i, now)).count();
        int resolved24h = (int) all.stream()
                .filter(i -> i.getStatus() == Status.RESOLVED && i.getResolvedAt() != null && i.getResolvedAt().isAfter(d1))
                .count();

        Double mtta = averageMinutes(all.stream()
                .filter(i -> i.getAcknowledgedAt() != null && i.getCreatedAt().isAfter(d30))
                .map(i -> Duration.between(i.getCreatedAt(), i.getAcknowledgedAt())));
        Double mttr = averageMinutes(all.stream()
                .filter(i -> i.getStatus() == Status.RESOLVED && i.getResolvedAt() != null && i.getResolvedAt().isAfter(d30))
                .map(i -> Duration.between(i.getCreatedAt(), i.getResolvedAt())));

        Set<String> services = new LinkedHashSet<>(KNOWN_SERVICES);
        all.forEach(i -> services.add(i.getService()));
        Map<String, List<Incident>> activeByService = active.stream().collect(Collectors.groupingBy(Incident::getService));
        List<ServiceHealth> health = services.stream().map(svc -> {
            List<Incident> list = activeByService.getOrDefault(svc, List.of());
            Severity worst = list.stream().map(Incident::getSeverity).min(Comparator.naturalOrder()).orElse(null);
            return new ServiceHealth(svc, worst, list.size());
        }).toList();

        return new Stats(active.size(), breachedCount, resolved24h, mtta, mttr, bySeverity, byStatus, health);
    }

    private static Double averageMinutes(java.util.stream.Stream<Duration> durations) {
        OptionalDouble avg = durations.mapToDouble(d -> d.toSeconds() / 60.0).average();
        return avg.isPresent() ? Math.round(avg.getAsDouble() * 10) / 10.0 : null;
    }
}
