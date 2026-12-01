package com.nammathottam.repository;

import com.nammathottam.entity.InventoryBatch;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface InventoryBatchRepository extends JpaRepository<InventoryBatch, Long> {

    /**
     * Batches with stock left in First-Expired-First-Out order (no expiry date last, then oldest received),
     * locked so two packers cannot draw the same units.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT b FROM InventoryBatch b
            WHERE b.product.id = :productId AND b.quantityRemaining > 0
            ORDER BY b.expiryDate ASC NULLS LAST, b.receivedAt ASC, b.id ASC
            """)
    List<InventoryBatch> lockFefo(@Param("productId") Long productId);

    /** Same order as {@link #lockFefo} without locking: used to show pickers which batch to take. */
    @Query("""
            SELECT b FROM InventoryBatch b
            WHERE b.product.id IN :productIds AND b.quantityRemaining > 0
            ORDER BY b.product.id, b.expiryDate ASC NULLS LAST, b.receivedAt ASC, b.id ASC
            """)
    List<InventoryBatch> findFefo(@Param("productIds") List<Long> productIds);

    @Query("""
            SELECT b FROM InventoryBatch b JOIN FETCH b.product p
            WHERE b.product.id = :productId
            ORDER BY b.quantityRemaining DESC, b.expiryDate ASC NULLS LAST, b.receivedAt DESC
            """)
    List<InventoryBatch> findForProduct(@Param("productId") Long productId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM InventoryBatch b WHERE b.id = :id")
    Optional<InventoryBatch> lockById(@Param("id") Long id);

    @Query("""
            SELECT b FROM InventoryBatch b JOIN FETCH b.product p
            WHERE b.quantityRemaining > 0 AND b.expiryDate IS NOT NULL AND b.expiryDate <= :until
            ORDER BY b.expiryDate ASC, p.name ASC
            """)
    List<InventoryBatch> findExpiringBy(@Param("until") LocalDate until);

    @Query("""
            SELECT COUNT(b) FROM InventoryBatch b
            WHERE b.quantityRemaining > 0 AND b.expiryDate IS NOT NULL AND b.expiryDate <= :until
            """)
    long countExpiringBy(@Param("until") LocalDate until);

    @Query("SELECT COALESCE(SUM(b.quantityRemaining), 0) FROM InventoryBatch b WHERE b.product.id = :productId")
    long sumRemaining(@Param("productId") Long productId);
}
