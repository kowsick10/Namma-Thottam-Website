package com.nammathottam.repository;

import com.nammathottam.entity.DeliveryZone;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeliveryZoneRepository extends JpaRepository<DeliveryZone, Long> {

    Optional<DeliveryZone> findByPincode(String pincode);

    boolean existsByPincode(String pincode);

    List<DeliveryZone> findAllByOrderByDistrictAscPincodeAsc();

    long countByStoreId(Long storeId);
}
