package com.nammathottam.entity;

/** Signed quantity: RECEIVED / RETURNED are positive, the rest are negative (ADJUSTMENT can be either). */
public enum StockMovementType {
    RECEIVED, PICKED, RETURNED, DAMAGED, EXPIRED, ADJUSTMENT
}
