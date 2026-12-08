package com.opspulse.model;

import java.util.EnumSet;
import java.util.Set;

/**
 * Incident lifecycle. Only the transitions below are legal.
 *
 *   OPEN -> ACKNOWLEDGED -> INVESTIGATING -> MITIGATED -> RESOLVED
 *                 \______________\_______________/ (can jump to RESOLVED)
 *   MITIGATED -> INVESTIGATING (regression), RESOLVED -> INVESTIGATING (reopen)
 */
public enum Status {
    OPEN,
    ACKNOWLEDGED,
    INVESTIGATING,
    MITIGATED,
    RESOLVED;

    public Set<Status> allowedNext() {
        return switch (this) {
            case OPEN -> EnumSet.of(ACKNOWLEDGED);
            case ACKNOWLEDGED -> EnumSet.of(INVESTIGATING, MITIGATED, RESOLVED);
            case INVESTIGATING -> EnumSet.of(MITIGATED, RESOLVED);
            case MITIGATED -> EnumSet.of(INVESTIGATING, RESOLVED);
            case RESOLVED -> EnumSet.of(INVESTIGATING);
        };
    }

    public boolean canMoveTo(Status target) {
        return allowedNext().contains(target);
    }
}
