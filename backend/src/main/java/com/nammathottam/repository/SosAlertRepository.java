package com.nammathottam.repository;

import com.nammathottam.entity.SosAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SosAlertRepository extends JpaRepository<SosAlert, Long> {

    @Query("""
            SELECT s FROM SosAlert s JOIN FETCH s.partner p JOIN FETCH p.user LEFT JOIN FETCH s.order
            WHERE (:storeId IS NULL OR p.store.id = :storeId)
            ORDER BY s.resolved ASC, s.createdAt DESC
            """)
    List<SosAlert> findRecent(@Param("storeId") Long storeId, org.springframework.data.domain.Pageable pageable);

    @Query("SELECT COUNT(s) FROM SosAlert s WHERE s.resolved = false AND (:storeId IS NULL OR s.partner.store.id = :storeId)")
    long countOpen(@Param("storeId") Long storeId);
}
