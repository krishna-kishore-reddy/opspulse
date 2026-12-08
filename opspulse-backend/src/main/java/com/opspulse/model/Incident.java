package com.opspulse.model;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "incidents", indexes = {
        @Index(name = "idx_incident_status", columnList = "status"),
        @Index(name = "idx_incident_service", columnList = "service"),
        @Index(name = "idx_incident_created", columnList = "createdAt")
})
public class Incident {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 80)
    private String service;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Severity severity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.OPEN;

    @Column(length = 80)
    private String assignee;

    @Column(nullable = false)
    private Instant createdAt;

    private Instant acknowledgedAt;
    private Instant resolvedAt;
    private Instant lastEscalatedAt;

    @Column(nullable = false)
    private int escalationCount = 0;

    /** Optimistic lock: a stale write (e.g. SLA sweep vs. a user action) fails instead of silently overwriting. */
    @Version
    private Long version;

    @OneToMany(mappedBy = "incident", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("createdAt ASC, id ASC")
    private List<IncidentUpdate> timeline = new ArrayList<>();

    protected Incident() {
    }

    public Incident(String title, String description, String service, Severity severity) {
        this.title = title;
        this.description = description;
        this.service = service;
        this.severity = severity;
        this.createdAt = Instant.now();
    }

    public void addUpdate(String type, String message, String author) {
        addUpdate(type, message, author, Instant.now());
    }

    public void addUpdate(String type, String message, String author, Instant at) {
        timeline.add(new IncidentUpdate(this, type, message, author, at));
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getService() { return service; }
    public Severity getSeverity() { return severity; }
    public void setSeverity(Severity severity) { this.severity = severity; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getAssignee() { return assignee; }
    public void setAssignee(String assignee) { this.assignee = assignee; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public void setAcknowledgedAt(Instant acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }
    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
    public Instant getLastEscalatedAt() { return lastEscalatedAt; }
    public void setLastEscalatedAt(Instant lastEscalatedAt) { this.lastEscalatedAt = lastEscalatedAt; }
    public int getEscalationCount() { return escalationCount; }
    public void setEscalationCount(int escalationCount) { this.escalationCount = escalationCount; }
    public List<IncidentUpdate> getTimeline() { return timeline; }
}
