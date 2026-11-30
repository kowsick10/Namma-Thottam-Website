package com.nammathottam.repository;

import com.nammathottam.entity.DeliverySlot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeliverySlotRepository extends JpaRepository<DeliverySlot, Long> {

    List<DeliverySlot> findByActiveTrueOrderByStartTimeAsc();

    List<DeliverySlot> findAllByOrderByStartTimeAsc();
}
