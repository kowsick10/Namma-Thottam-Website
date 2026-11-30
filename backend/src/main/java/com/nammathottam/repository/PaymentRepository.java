package com.nammathottam.repository;

import com.nammathottam.entity.Payment;
import com.nammathottam.entity.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByRazorpayOrderId(String razorpayOrderId);

    List<Payment> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    @Query("SELECT p FROM Payment p JOIN FETCH p.order o WHERE o.user.id = :userId ORDER BY p.createdAt DESC")
    List<Payment> findByUserId(@Param("userId") Long userId);

    @Query(value = """
            SELECT p FROM Payment p JOIN FETCH p.order o
            WHERE (:status IS NULL OR p.status = :status)
            ORDER BY p.createdAt DESC
            """,
            countQuery = "SELECT COUNT(p) FROM Payment p WHERE (:status IS NULL OR p.status = :status)")
    Page<Payment> adminSearch(@Param("status") PaymentStatus status, Pageable pageable);
}
