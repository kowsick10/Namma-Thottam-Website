package com.nammathottam.service;

import com.nammathottam.entity.Order;
import com.nammathottam.entity.OrderStatus;

/**
 * Published inside the transaction that changed an order's status, whoever changed it (admin, store manager,
 * delivery partner or the scheduler). Listeners run synchronously in the same transaction, so a failing
 * side effect (e.g. not enough batch stock to pack) rolls the status change back too.
 */
public record OrderStatusChangedEvent(Order order, OrderStatus from, OrderStatus to) {
}
