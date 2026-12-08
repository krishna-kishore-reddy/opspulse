package com.opspulse.model;

import jakarta.persistence.*;

import java.time.Instant;

/** One entry in an incident's timeline (status change, comment, escalation, ...). */
@Entity
@Table(name = "incident_updates")
public class IncidentUpdate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "incident_id")
    private Incident incident;

    @Column(nullable = false, length = 30)
    private String type;

    @Column(nullable = false, length = 2500)
    private String message;

    @Column(nullable = false, length = 80)
    private String author;

    @Column(nullable = false)
    private Instant createdAt;

    protected IncidentUpdate() {
    }

    public IncidentUpdate(Incident incident, String type, String message, String author, Instant createdAt) {
        this.incident = incident;
        this.type = type;
        this.message = message;
        this.author = author;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getType() {
        return type;
    }

    public String getMessage() {
        return message;
    }

    public String getAuthor() {
        return author;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
