package com.opspulse.dto;

import com.opspulse.model.Severity;
import com.opspulse.model.Status;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** All request / response shapes in one place. */
public final class Dto {

    private Dto() {
    }

    // ---------- requests ----------
    public record CreateIncident(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 5000) String description,
            @NotBlank @Size(max = 80) String service,
            @NotNull Severity severity,
            @NotBlank @Size(max = 80) String reporter) {
    }

    public record ChangeStatus(
            @NotNull Status status,
            @Size(max = 2000) String note,
            @NotBlank @Size(max = 80) String author) {
    }

    public record AddComment(
            @NotBlank @Size(max = 2000) String message,
            @NotBlank @Size(max = 80) String author) {
    }

    public record Assign(
            @NotBlank @Size(max = 80) String assignee,
            @NotBlank @Size(max = 80) String author) {
    }

    // ---------- responses ----------
    public record UpdateView(Long id, String type, String message, String author, Instant createdAt) {
    }

    public record IncidentView(
            Long id,
            String title,
            String description,
            String service,
            Severity severity,
            Status status,
            Set<Status> allowedNext,
            String assignee,
            Instant createdAt,
            Instant acknowledgedAt,
            Instant resolvedAt,
            Instant slaDeadline,
            boolean slaBreached,
            int escalationCount,
            List<UpdateView> timeline) {
    }

    /** Pushed over WebSocket: type is CREATED, UPDATED or ESCALATED. */
    public record IncidentEvent(String type, IncidentView incident) {
    }

    public record ServiceHealth(String service, Severity worstSeverity, int activeCount) {
    }

    public record Stats(
            int active,
            int slaBreached,
            int resolvedLast24h,
            Double mttaMinutes,
            Double mttrMinutes,
            Map<Severity, Integer> activeBySeverity,
            Map<Status, Integer> byStatus,
            List<ServiceHealth> services) {
    }
}
