package com.nammathottam.repository;

import com.nammathottam.entity.DeliveryPartner;
import com.nammathottam.entity.KycStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface DeliveryPartnerRepository extends JpaRepository<DeliveryPartner, Long> {

    @Query("SELECT p FROM DeliveryPartner p JOIN FETCH p.user LEFT JOIN FETCH p.store WHERE p.user.id = :userId")
    Optional<DeliveryPartner> findByUserId(@Param("userId") Long userId);

    /** Locks the partner row so two orders cannot be offered to the same idle partner at the same moment. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM DeliveryPartner p WHERE p.id = :id")
    Optional<DeliveryPartner> lockById(@Param("id") Long id);

    @Query("""
            SELECT p FROM DeliveryPartner p JOIN FETCH p.user u
            WHERE p.store.id = :storeId AND p.online = true AND p.kycStatus = com.nammathottam.entity.KycStatus.APPROVED
              AND u.enabled = true
            """)
    List<DeliveryPartner> findAvailableForStore(@Param("storeId") Long storeId);

    @Query("SELECT p FROM DeliveryPartner p JOIN FETCH p.user u WHERE p.store.id = :storeId ORDER BY p.online DESC, u.fullName ASC")
    List<DeliveryPartner> findByStoreId(@Param("storeId") Long storeId);

    @Query(value = """
            SELECT p FROM DeliveryPartner p JOIN FETCH p.user u LEFT JOIN FETCH p.store
            WHERE (:kyc IS NULL OR p.kycStatus = :kyc)
              AND (:q = '' OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR u.phone LIKE CONCAT('%', :q, '%'))
            ORDER BY p.createdAt DESC
            """,
            countQuery = """
            SELECT COUNT(p) FROM DeliveryPartner p JOIN p.user u
            WHERE (:kyc IS NULL OR p.kycStatus = :kyc)
              AND (:q = '' OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR u.phone LIKE CONCAT('%', :q, '%'))
            """)
    Page<DeliveryPartner> search(@Param("kyc") KycStatus kyc, @Param("q") String q, Pageable pageable);

    long countByStoreIdAndOnlineTrue(Long storeId);
}
