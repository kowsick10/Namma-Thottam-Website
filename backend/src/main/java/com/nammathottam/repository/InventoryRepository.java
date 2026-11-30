package com.nammathottam.repository;

import com.nammathottam.entity.Inventory;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface InventoryRepository extends JpaRepository<Inventory, Long> {

    Optional<Inventory> findByProductId(Long productId);

    /** Pessimistic row lock used while reserving stock so two checkouts cannot oversell. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Inventory i WHERE i.product.id = :productId")
    Optional<Inventory> lockByProductId(@Param("productId") Long productId);

    /** Atomic stock decrement. Returns 0 when there is not enough stock (no row updated). */
    @Modifying
    @Query("""
            UPDATE Inventory i SET i.quantity = i.quantity - :qty, i.updatedAt = CURRENT_TIMESTAMP
            WHERE i.product.id = :productId AND i.quantity >= :qty
            """)
    int decrementIfAvailable(@Param("productId") Long productId, @Param("qty") int qty);

    @Modifying
    @Query("""
            UPDATE Inventory i SET i.quantity = i.quantity + :qty, i.updatedAt = CURRENT_TIMESTAMP
            WHERE i.product.id = :productId
            """)
    int increment(@Param("productId") Long productId, @Param("qty") int qty);

    @Query("SELECT i.quantity FROM Inventory i WHERE i.product.id = :productId")
    Optional<Integer> findQuantityByProductId(@Param("productId") Long productId);

    @Query(value = """
            SELECT i FROM Inventory i JOIN FETCH i.product p JOIN FETCH p.category
            WHERE (:q = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :q, '%')))
              AND (:lowOnly = false OR i.quantity <= i.lowStockThreshold)
            ORDER BY i.quantity ASC, p.name ASC
            """,
            countQuery = """
            SELECT COUNT(i) FROM Inventory i JOIN i.product p
            WHERE (:q = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :q, '%')))
              AND (:lowOnly = false OR i.quantity <= i.lowStockThreshold)
            """)
    Page<Inventory> search(@Param("q") String q, @Param("lowOnly") boolean lowOnly, Pageable pageable);

    @Query("SELECT COUNT(i) FROM Inventory i WHERE i.quantity <= i.lowStockThreshold")
    long countLowStock();
}
