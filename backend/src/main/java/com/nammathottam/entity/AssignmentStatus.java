package com.nammathottam.entity;

/**
 * OFFERED -> ACCEPTED -> PICKED_UP -> DELIVERED.
 * REJECTED (partner declined), EXPIRED (no answer, re-offered to someone else, no penalty) and
 * CANCELLED (the order was cancelled or reassigned by the store) are final.
 */
public enum AssignmentStatus {
    OFFERED, ACCEPTED, PICKED_UP, DELIVERED, REJECTED, EXPIRED, CANCELLED;

    public boolean isLive() {
        return this == OFFERED || this == ACCEPTED || this == PICKED_UP;
    }
}
