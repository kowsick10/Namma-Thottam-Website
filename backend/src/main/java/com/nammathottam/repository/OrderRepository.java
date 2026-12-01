package com.nammathottam.repository;

import com.nammathottam.entity.Order;
import com.nammathottam.entity.OrderStatus;
import com.nammathottam.entity.PaymentMethod;
import com.nammathottam.entity.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    Page<Order> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    Optional<Order> findByOrderNumber(String orderNumber);

    Optional<Order> findByOrderNumberAndUserId(String orderNumber, Long userId);

    boolean existsByOrderNumber(String orderNumber);

    @Query("""
            SELECT COUNT(o) FROM Order o
            WHERE o.deliveryDate = :date AND o.deliverySlot.id = :slotId AND o.status <> :excluded
            """)
    long countBookedInSlot(@Param("date") LocalDate date, @Param("slotId") Long slotId,
                           @Param("excluded") OrderStatus excluded);

    @Query(value = """
            SELECT o FROM Order o
            WHERE (:status IS NULL OR o.status = :status)
              AND (:q = '' OR LOWER(o.orderNumber) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(o.shipName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR o.shipPhone LIKE CONCAT('%', :q, '%')
                   OR o.shipPincode LIKE CONCAT('%', :q, '%'))
              AND (CAST(:date AS LocalDate) IS NULL OR o.deliveryDate = :date)
            ORDER BY o.createdAt DESC
            """,
            countQuery = """
            SELECT COUNT(o) FROM Order o
            WHERE (:status IS NULL OR o.status = :status)
              AND (:q = '' OR LOWER(o.orderNumber) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(o.shipName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR o.shipPhone LIKE CONCAT('%', :q, '%')
                   OR o.shipPincode LIKE CONCAT('%', :q, '%'))
              AND (CAST(:date AS LocalDate) IS NULL OR o.deliveryDate = :date)
            """)
    Page<Order> adminSearch(@Param("status") OrderStatus status, @Param("q") String q,
                            @Param("date") LocalDate date, Pageable pageable);

    List<Order> findTop8ByOrderByCreatedAtDesc();

    @Query("SELECT COALESCE(SUM(o.total), 0) FROM Order o WHERE o.status <> :cancelled AND o.paymentStatus = :paid")
    BigDecimal totalPaidSales(@Param("cancelled") OrderStatus cancelled, @Param("paid") PaymentStatus paid);

    long countByStatus(OrderStatus status);

    @Query("""
            SELECT o FROM Order o
            WHERE o.createdAt >= :from AND o.createdAt < :to AND o.status <> :cancelled
            """)
    List<Order> findForReport(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to,
                              @Param("cancelled") OrderStatus cancelled);

    @Query("""
            SELECT o FROM Order o
            WHERE o.paymentMethod = :method AND o.paymentStatus IN :statuses
              AND o.status = :status AND o.createdAt < :before
            """)
    List<Order> findStaleUnpaid(@Param("method") PaymentMethod method,
                                @Param("statuses") Collection<PaymentStatus> statuses,
                                @Param("status") OrderStatus status,
                                @Param("before") LocalDateTime before);

    // ---------------------------------------------------------------- store operations

    Optional<Order> findByIdAndStoreId(Long id, Long storeId);

    @Query("""
            SELECT o FROM Order o
            WHERE o.store.id = :storeId AND o.status IN :statuses
            ORDER BY o.deliveryDate ASC, o.createdAt ASC
            """)
    List<Order> findStoreQueue(@Param("storeId") Long storeId, @Param("statuses") Collection<OrderStatus> statuses);

    @Query(value = """
            SELECT o FROM Order o
            WHERE o.store.id = :storeId
              AND (:status IS NULL OR o.status = :status)
              AND (:q = '' OR LOWER(o.orderNumber) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(o.shipName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR o.shipPhone LIKE CONCAT('%', :q, '%'))
              AND (CAST(:date AS LocalDate) IS NULL OR o.deliveryDate = :date)
            ORDER BY o.createdAt DESC
            """,
            countQuery = """
            SELECT COUNT(o) FROM Order o
            WHERE o.store.id = :storeId
              AND (:status IS NULL OR o.status = :status)
              AND (:q = '' OR LOWER(o.orderNumber) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(o.shipName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR o.shipPhone LIKE CONCAT('%', :q, '%'))
              AND (CAST(:date AS LocalDate) IS NULL OR o.deliveryDate = :date)
            """)
    Page<Order> storeSearch(@Param("storeId") Long storeId, @Param("status") OrderStatus status, @Param("q") String q,
                            @Param("date") LocalDate date, Pageable pageable);

    @Query("""
            SELECT o FROM Order o
            WHERE o.store.id = :storeId AND o.createdAt >= :from AND o.createdAt < :to
            """)
    List<Order> findForStoreReport(@Param("storeId") Long storeId, @Param("from") LocalDateTime from,
                                   @Param("to") LocalDateTime to);

    long countByStoreIdAndStatus(Long storeId, OrderStatus status);

    /** Packed orders that nobody is currently carrying: candidates for (re)assignment. */
    @Query("""
            SELECT o FROM Order o
            WHERE o.status = com.nammathottam.entity.OrderStatus.PACKED AND o.store IS NOT NULL
              AND NOT EXISTS (SELECT a FROM DeliveryAssignment a WHERE a.order = o
                              AND a.status IN (com.nammathottam.entity.AssignmentStatus.OFFERED,
                                               com.nammathottam.entity.AssignmentStatus.ACCEPTED,
                                               com.nammathottam.entity.AssignmentStatus.PICKED_UP))
            ORDER BY o.packedAt ASC
            """)
    List<Order> findPackedAwaitingPartner();
}
