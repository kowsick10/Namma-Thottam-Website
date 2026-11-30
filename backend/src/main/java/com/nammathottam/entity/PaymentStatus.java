package com.nammathottam.entity;

/**
 * Used both for the order's overall payment state and for individual payment attempts.
 * PENDING        - awaiting payment (online) or collection on delivery (COD)
 * PAID           - verified on the server (Razorpay signature / webhook) or collected (COD)
 * FAILED         - attempt failed; the customer may retry while the order is open
 * CANCELLED      - order cancelled before any money was taken
 * REFUND_PENDING - order cancelled after payment; refund must be issued
 * REFUNDED       - refund completed
 */
public enum PaymentStatus {
    PENDING, PAID, FAILED, CANCELLED, REFUND_PENDING, REFUNDED
}
