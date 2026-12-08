package com.opspulse.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class EscalationScheduler {

    private static final Logger log = LoggerFactory.getLogger(EscalationScheduler.class);
    private final IncidentService incidents;

    public EscalationScheduler(IncidentService incidents) {
        this.incidents = incidents;
    }

    @Scheduled(initialDelay = 10_000, fixedDelayString = "${app.escalation-check-ms:30000}")
    public void sweep() {
        try {
            int escalated = incidents.escalateOverdue();
            if (escalated > 0) {
                log.info("SLA sweep escalated {} incident(s)", escalated);
            }
        } catch (Exception e) {
            // e.g. an optimistic-lock conflict with a user action; the next sweep simply retries
            log.warn("SLA sweep skipped: {}", e.getMessage());
        }
    }
}
