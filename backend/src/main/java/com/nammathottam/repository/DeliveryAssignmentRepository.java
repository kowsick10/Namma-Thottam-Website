package com.nammathottam.repository;

import com.nammathottam.entity.AssignmentStatus;
import com.nammathottam.entity.DeliveryAssignment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DeliveryAssignmentRepository extends JpaRepository<DeliveryAssignment, Long> {

    List<AssignmentStatus> LIVE = List.of(AssignmentStatus.OFFERED, AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP);

    Optional<DeliveryAssignment> findFirstByOrderIdAndStatusIn(Long orderId, Collection<AssignmentStatus> statuses);

    /** The assignment that is (or was last) carrying the order: live first, then delivered. */
    Optional<DeliveryAssignment> findFirstByOrderIdAndStatusInOrderByIdDesc(Long orderId,
                                                                           Collection<AssignmentStatus> statuses);

    @Query("""
            SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o
            WHERE a.partner.id = :partnerId AND a.status IN :statuses
            ORDER BY a.offeredAt ASC
            """)
    List<DeliveryAssignment> findByPartnerAndStatuses(@Param("partnerId") Long partnerId,
                                                      @Param("statuses") Collection<AssignmentStatus> statuses);

    long countByPartnerIdAndStatusIn(Long partnerId, Collection<AssignmentStatus> statuses);

    @Query("SELECT a.partner.id FROM DeliveryAssignment a WHERE a.order.id = :orderId AND a.status IN :statuses")
    List<Long> partnerIdsForOrder(@Param("orderId") Long orderId,
                                  @Param("statuses") Collection<AssignmentStatus> statuses);

    List<DeliveryAssignment> findByStatusAndOfferedAtBefore(AssignmentStatus status, LocalDateTime before);

    @Query(value = """
            SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o
            WHERE a.partner.id = :partnerId AND a.status IN :statuses
            ORDER BY a.offeredAt DESC
            """,
            countQuery = "SELECT COUNT(a) FROM DeliveryAssignment a WHERE a.partner.id = :partnerId AND a.status IN :statuses")
    Page<DeliveryAssignment> history(@Param("partnerId") Long partnerId,
                                     @Param("statuses") Collection<AssignmentStatus> statuses, Pageable pageable);

    @Query("""
            SELECT a FROM DeliveryAssignment a
            WHERE a.partner.id = :partnerId AND a.status = com.nammathottam.entity.AssignmentStatus.DELIVERED
              AND a.deliveredAt >= :from AND a.deliveredAt < :to
            ORDER BY a.deliveredAt ASC
            """)
    List<DeliveryAssignment> deliveredBetween(@Param("partnerId") Long partnerId, @Param("from") LocalDateTime from,
                                              @Param("to") LocalDateTime to);

    @Query("""
            SELECT a FROM DeliveryAssignment a
            WHERE a.partner.id = :partnerId AND a.status = com.nammathottam.entity.AssignmentStatus.DELIVERED
            """)
    List<DeliveryAssignment> allDelivered(@Param("partnerId") Long partnerId);

    @Query("""
            SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o
            WHERE a.partner.id = :partnerId AND a.status = com.nammathottam.entity.AssignmentStatus.DELIVERED
              AND a.cashSettled = false AND a.cashCollected > 0
            ORDER BY a.deliveredAt ASC
            """)
    List<DeliveryAssignment> unsettledCash(@Param("partnerId") Long partnerId);

    @Query("""
            SELECT COALESCE(SUM(a.cashCollected), 0) FROM DeliveryAssignment a
            WHERE a.partner.id = :partnerId AND a.status = com.nammathottam.entity.AssignmentStatus.DELIVERED
              AND a.cashSettled = false
            """)
    BigDecimal unsettledCashTotal(@Param("partnerId") Long partnerId);

    @Query("SELECT AVG(a.rating) FROM DeliveryAssignment a WHERE a.partner.id = :partnerId AND a.rating IS NOT NULL")
    Double averageRating(@Param("partnerId") Long partnerId);

    @Query("SELECT COUNT(a) FROM DeliveryAssignment a WHERE a.partner.id = :partnerId AND a.rating IS NOT NULL")
    long ratingCount(@Param("partnerId") Long partnerId);

    @Query("""
            SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o JOIN FETCH a.partner p JOIN FETCH p.user
            WHERE o.store.id = :storeId AND a.status IN :statuses
            ORDER BY a.offeredAt ASC
            """)
    List<DeliveryAssignment> findForStore(@Param("storeId") Long storeId,
                                          @Param("statuses") Collection<AssignmentStatus> statuses);

    @Query("""
            SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o
            WHERE o.store.id = :storeId AND a.status = com.nammathottam.entity.AssignmentStatus.DELIVERED
              AND a.deliveredAt >= :from AND a.deliveredAt < :to
            """)
    List<DeliveryAssignment> deliveredForStore(@Param("storeId") Long storeId, @Param("from") LocalDateTime from,
                                               @Param("to") LocalDateTime to);
}
