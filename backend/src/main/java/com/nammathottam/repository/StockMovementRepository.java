package com.nammathottam.repository;

import com.nammathottam.entity.StockMovement;
import com.nammathottam.entity.StockMovementType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    @Query(value = """
            SELECT m FROM StockMovement m JOIN FETCH m.product p LEFT JOIN FETCH m.batch LEFT JOIN FETCH m.user
            WHERE (:productId IS NULL OR p.id = :productId)
              AND (:type IS NULL OR m.type = :type)
            ORDER BY m.createdAt DESC, m.id DESC
            """,
            countQuery = """
            SELECT COUNT(m) FROM StockMovement m
            WHERE (:productId IS NULL OR m.product.id = :productId)
              AND (:type IS NULL OR m.type = :type)
            """)
    Page<StockMovement> search(@Param("productId") Long productId, @Param("type") StockMovementType type,
                               Pageable pageable);

    /** Units written off (damaged / expired) per type in a period, for store reports. */
    @Query("""
            SELECT m.type, COALESCE(SUM(m.quantity), 0) FROM StockMovement m
            WHERE m.createdAt >= :from AND m.createdAt < :to
            GROUP BY m.type
            """)
    List<Object[]> sumByType(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
}
