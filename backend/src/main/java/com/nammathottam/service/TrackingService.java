package com.nammathottam.service;

import com.nammathottam.dto.PartnerDtos.RatingRequest;
import com.nammathottam.dto.PartnerDtos.TrackingPartner;
import com.nammathottam.dto.PartnerDtos.TrackingResponse;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.repository.DeliveryAssignmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/** Live delivery tracking, the delivery OTP and delivery ratings for the customer who owns the order. */
@Service
public class TrackingService {

    private static final Set<OrderStatus> OTP_VISIBLE = EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.PACKED,
            OrderStatus.OUT_FOR_DELIVERY);

    private final OrderService orderService;
    private final DeliveryAssignmentRepository assignmentRepository;

    public TrackingService(OrderService orderService, DeliveryAssignmentRepository assignmentRepository) {
        this.orderService = orderService;
        this.assignmentRepository = assignmentRepository;
    }

    @Transactional(readOnly = true)
    public TrackingResponse tracking(Long userId, String orderNumber) {
        Order order = orderService.requireOwned(userId, orderNumber);
        DeliveryAssignment a = current(order);
        TrackingPartner partner = null;
        if (a != null && a.getStatus() != AssignmentStatus.OFFERED) {
            DeliveryPartner p = a.getPartner();
            // The partner's live position is shared only while they are carrying this order.
            boolean live = a.getStatus() == AssignmentStatus.PICKED_UP;
            partner = new TrackingPartner(p.getUser().getFullName(),
                    a.getStatus() == AssignmentStatus.DELIVERED ? null : p.getUser().getPhone(),
                    p.getVehicleType(), p.getVehicleNumber(),
                    live ? p.getLastLatitude() : null, live ? p.getLastLongitude() : null,
                    live ? p.getLastLocationAt() : null);
        }
        Store store = order.getStore();
        boolean delivered = a != null && a.getStatus() == AssignmentStatus.DELIVERED;
        return new TrackingResponse(order.getOrderNumber(), order.getStatus(),
                OTP_VISIBLE.contains(order.getStatus()) ? order.getDeliveryOtp() : null,
                store == null ? null : store.getName(), store == null ? null : store.getLatitude(),
                store == null ? null : store.getLongitude(),
                a == null ? null : a.getStatus().name(), partner,
                delivered && a.getRating() == null, a == null ? null : a.getRating(),
                a == null ? null : a.getRatingComment(), order.getDeliveredAt());
    }

    @Transactional
    public TrackingResponse rate(Long userId, String orderNumber, RatingRequest req) {
        Order order = orderService.requireOwned(userId, orderNumber);
        DeliveryAssignment a = current(order);
        if (order.getStatus() != OrderStatus.DELIVERED || a == null || a.getStatus() != AssignmentStatus.DELIVERED) {
            throw new BadRequestException("You can rate the delivery once your order has been delivered");
        }
        if (a.getRating() != null) {
            throw new BadRequestException("You have already rated this delivery");
        }
        a.setRating(req.rating());
        a.setRatingComment(req.comment() == null || req.comment().isBlank() ? null : req.comment().trim());
        return tracking(userId, orderNumber);
    }

    private DeliveryAssignment current(Order order) {
        return assignmentRepository.findFirstByOrderIdAndStatusInOrderByIdDesc(order.getId(),
                List.of(AssignmentStatus.OFFERED, AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP,
                        AssignmentStatus.DELIVERED)).orElse(null);
    }
}
