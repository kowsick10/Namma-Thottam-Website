package com.nammathottam.repository;

import com.nammathottam.entity.PartnerPayout;
import com.nammathottam.entity.PayoutStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

public interface PartnerPayoutRepository extends JpaRepository<PartnerPayout, Long> {

    List<PartnerPayout> findByPartnerIdOrderByRequestedAtDesc(Long partnerId);

    @Query("""
            SELECT COALESCE(SUM(p.amount), 0) FROM PartnerPayout p
            WHERE p.partner.id = :partnerId AND p.status IN :statuses
            """)
    BigDecimal sumByStatus(@Param("partnerId") Long partnerId, @Param("statuses") Collection<PayoutStatus> statuses);

    @Query(value = """
            SELECT p FROM PartnerPayout p JOIN FETCH p.partner dp JOIN FETCH dp.user
            WHERE (:status IS NULL OR p.status = :status)
            ORDER BY p.requestedAt DESC
            """,
            countQuery = "SELECT COUNT(p) FROM PartnerPayout p WHERE (:status IS NULL OR p.status = :status)")
    Page<PartnerPayout> search(@Param("status") PayoutStatus status, Pageable pageable);
}
