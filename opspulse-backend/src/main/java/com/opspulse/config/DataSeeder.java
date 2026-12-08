package com.opspulse.config;

import com.opspulse.model.Incident;
import com.opspulse.model.Severity;
import com.opspulse.model.Status;
import com.opspulse.repo.IncidentRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Loads realistic demo data on an empty database so the dashboard is alive on first start. */
@Component
@ConditionalOnProperty(name = "app.seed", havingValue = "true")
public class DataSeeder implements ApplicationRunner {

    private final IncidentRepository repo;

    public DataSeeder(IncidentRepository repo) {
        this.repo = repo;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (repo.count() > 0) return;

        // Unacknowledged for 8 min: will auto-escalate SEV2 -> SEV1 ~7 minutes after startup
        seed("502s on /v2/orders route in API gateway",
                "Upstream connect errors spiking on the orders route after the latest route config rollout.",
                "api-gateway", Severity.SEV2, Status.OPEN, null, 8, null, null, null);

        // Open for 70 min at SEV3: escalates to SEV2 on the first sweep
        seed("Cluster autoscaler flapping on prod node pool",
                "Node pool scaling up and down every few minutes, causing pod rescheduling churn.",
                "kubernetes", Severity.SEV3, Status.OPEN, null, 70, null, null, null);

        seed("Prometheus remote-write lag above 5 minutes",
                "Remote-write queue is backing up; Grafana dashboards are showing stale data for several teams.",
                "observability", Severity.SEV2, Status.INVESTIGATING, "asha", 95, 6, null, null);

        seed("Token validation latency spike in identity service",
                "p99 on /oauth/introspect went from 80ms to 2.4s. Mitigated by scaling replicas; root cause still open.",
                "identity-service", Severity.SEV1, Status.MITIGATED, "ravi", 190, 3, null, null);

        seed("Grafana dashboards intermittently slow to load",
                "Users report 10s+ load times on large dashboards during business hours.",
                "observability", Severity.SEV4, Status.ACKNOWLEDGED, "meera", 400, 45, null, null);

        seed("Ingress TLS certificate expiring in 24h",
                "cert-manager renewal failed on the wildcard cert.",
                "api-gateway", Severity.SEV2, Status.RESOLVED, "ravi", 1500, 5, 42,
                "Renewed cert manually and fixed the DNS-01 solver credentials.");

        seed("Disk pressure on MySQL replica",
                "Replica volume at 91% due to binlog retention.",
                "mysql-primary", Severity.SEV3, Status.RESOLVED, "asha", 2200, 20, 130,
                "Lowered binlog retention and expanded the volume by 100GB.");
    }

    private void seed(String title, String description, String service, Severity severity, Status status,
                      String assignee, long ageMinutes, Integer ackAfterMin, Integer resolveAfterMin,
                      String resolution) {
        Instant created = Instant.now().minus(ageMinutes, ChronoUnit.MINUTES);
        Incident i = new Incident(title, description, service, severity);
        i.setCreatedAt(created);
        i.setStatus(status);
        i.setAssignee(assignee);
        i.addUpdate("CREATED", "Incident reported as " + severity, "monitoring", created);

        if (ackAfterMin != null) {
            Instant ack = created.plus(ackAfterMin, ChronoUnit.MINUTES);
            i.setAcknowledgedAt(ack);
            i.addUpdate("STATUS_CHANGE", "Status OPEN → ACKNOWLEDGED", assignee, ack);
        }
        if (status == Status.INVESTIGATING || status == Status.MITIGATED || status == Status.RESOLVED) {
            Instant t = created.plus((ackAfterMin == null ? 0 : ackAfterMin) + 3L, ChronoUnit.MINUTES);
            i.addUpdate("COMMENT", "Looking at recent deploys and dashboards for correlated changes.", assignee, t);
        }
        if (status == Status.MITIGATED) {
            i.addUpdate("STATUS_CHANGE", "Status INVESTIGATING → MITIGATED — scaled replicas, latency recovering",
                    assignee, created.plus(ackAfterMin + 25L, ChronoUnit.MINUTES));
        }
        if (resolveAfterMin != null) {
            Instant done = created.plus(resolveAfterMin, ChronoUnit.MINUTES);
            i.setResolvedAt(done);
            i.addUpdate("STATUS_CHANGE", "Status MITIGATED → RESOLVED — " + resolution, assignee, done);
        }
        repo.save(i);
    }
}
