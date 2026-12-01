package com.nammathottam.entity;

import jakarta.persistence.*;

/** Records which batch (and how much of it) a packed order line was taken from. */
@Entity
@Table(name = "order_item_batches")
public class OrderItemBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_item_id")
    private OrderItem orderItem;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "batch_id")
    private InventoryBatch batch;

    @Column(nullable = false)
    private int quantity;

    public OrderItemBatch() {
    }

    public OrderItemBatch(OrderItem orderItem, InventoryBatch batch, int quantity) {
        this.orderItem = orderItem;
        this.batch = batch;
        this.quantity = quantity;
    }

    public Long getId() { return id; }
    public OrderItem getOrderItem() { return orderItem; }
    public InventoryBatch getBatch() { return batch; }
    public int getQuantity() { return quantity; }
}
