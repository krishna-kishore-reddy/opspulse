package com.opspulse.model;

/**
 * Severity levels. Each level carries its own SLA:
 *  - ackMinutes:     how long an incident may stay OPEN (unacknowledged) before auto-escalation
 *  - resolveMinutes: deadline (from creation) to fully resolve the incident
 */
public enum Severity {
    SEV1(5, 60),
    SEV2(15, 240),
    SEV3(60, 1440),
    SEV4(240, 4320);

    private final int ackMinutes;
    private final int resolveMinutes;

    Severity(int ackMinutes, int resolveMinutes) {
        this.ackMinutes = ackMinutes;
        this.resolveMinutes = resolveMinutes;
    }

    public int getAckMinutes() {
        return ackMinutes;
    }

    public int getResolveMinutes() {
        return resolveMinutes;
    }

    public boolean isTop() {
        return this == SEV1;
    }

    /** One level more severe (SEV3 -> SEV2). SEV1 stays SEV1. */
    public Severity escalate() {
        return isTop() ? this : values()[ordinal() - 1];
    }
}
