package com.nammathottam.repository;

import com.nammathottam.entity.OrderItemBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface OrderItemBatchRepository extends JpaRepository<OrderItemBatch, Long> {

    @Query("""
            SELECT oib FROM OrderItemBatch oib JOIN FETCH oib.batch b JOIN FETCH oib.orderItem i
            WHERE i.order.id = :orderId
            ORDER BY oib.id
            """)
    List<OrderItemBatch> findByOrderId(@Param("orderId") Long orderId);

    boolean existsByOrderItemOrderId(Long orderId);
}
