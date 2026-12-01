package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.repository.DeliveryAssignmentRepository;
import com.nammathottam.repository.DeliveryPartnerRepository;
import com.nammathottam.repository.OrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Connects the order lifecycle to the store and the delivery fleet:
 * <ul>
 *   <li>PACKED: draws the units from FEFO batches and offers the order to the nearest idle partner.</li>
 *   <li>DELIVERED: completes the partner's assignment and credits their earning.</li>
 *   <li>CANCELLED: returns packed units to their batches and withdraws any live assignment.</li>
 * </ul>
 * Offers that are not answered within the configured time are passed on to another partner. Partners are
 * never shown a countdown and are not penalised for missed or declined offers.
 */
@Service
public class FulfilmentService {

    private static final Logger log = LoggerFactory.getLogger(FulfilmentService.class);

    private final DeliveryAssignmentRepository assignmentRepository;
    private final DeliveryPartnerRepository partnerRepository;
    private final OrderRepository orderRepository;
    private final StockService stockService;
    private final AppProperties props;
    private final Clock clock;

    public FulfilmentService(DeliveryAssignmentRepository assignmentRepository, DeliveryPartnerRepository partnerRepository,
                             OrderRepository orderRepository, StockService stockService, AppProperties props, Clock clock) {
        this.assignmentRepository = assignmentRepository;
        this.partnerRepository = partnerRepository;
        this.orderRepository = orderRepository;
        this.stockService = stockService;
        this.props = props;
        this.clock = clock;
    }

    @EventListener
    public void onStatusChanged(OrderStatusChangedEvent event) {
        Order order = event.order();
        switch (event.to()) {
            case PACKED -> {
                stockService.consumeForOrder(order);
                autoAssign(order);
            }
            case DELIVERED -> completeLiveAssignment(order);
            case CANCELLED -> {
                stockService.restoreForOrder(order);
                withdrawLiveAssignment(order, "Order cancelled");
            }
            default -> {
            }
        }
    }

    // ---------------------------------------------------------------- assignment

    /**
     * Offers the order to the best available partner of its store: online, verified, with spare capacity,
     * who has not already declined it. Closest to the store first (when locations are known), then the
     * partner with the fewest deliveries today so work is shared fairly.
     *
     * @return the new offer, or empty when nobody is free (the scheduler retries)
     */
    @Transactional
    public Optional<DeliveryAssignment> autoAssign(Order order) {
        if (order.getStatus() != OrderStatus.PACKED || order.getStore() == null) {
            return Optional.empty();
        }
        if (assignmentRepository.findFirstByOrderIdAndStatusIn(order.getId(), DeliveryAssignmentRepository.LIVE).isPresent()) {
            return Optional.empty();
        }
        Set<Long> declined = new HashSet<>(assignmentRepository.partnerIdsForOrder(order.getId(),
                List.of(AssignmentStatus.REJECTED)));
        Set<Long> missed = new HashSet<>(assignmentRepository.partnerIdsForOrder(order.getId(),
                List.of(AssignmentStatus.EXPIRED)));

        List<DeliveryPartner> candidates = rankedCandidates(order.getStore(), declined);
        // Partners who simply missed the offer get it again only if nobody else is free.
        candidates.sort(Comparator.comparing((DeliveryPartner p) -> missed.contains(p.getId())));
        for (DeliveryPartner candidate : candidates) {
            DeliveryPartner locked = partnerRepository.lockById(candidate.getId()).orElse(null);
            if (locked == null || !locked.isOnline() || activeCount(locked.getId()) >= maxActive()) {
                continue;
            }
            return Optional.of(offer(order, locked));
        }
        return Optional.empty();
    }

    /** Store manager hands the order to a specific partner (replacing an unanswered offer). */
    @Transactional
    public DeliveryAssignment assignTo(Order order, DeliveryPartner partner) {
        if (order.getStatus() != OrderStatus.PACKED) {
            throw new BadRequestException("Only packed orders can be assigned to a delivery partner");
        }
        if (!partner.canWork() || !partner.isOnline()) {
            throw new BadRequestException(partner.getUser().getFullName() + " is not online right now");
        }
        if (order.getStore() == null || partner.getStore() == null
                || !partner.getStore().getId().equals(order.getStore().getId())) {
            throw new BadRequestException("This partner works for a different store");
        }
        Optional<DeliveryAssignment> live = assignmentRepository.findFirstByOrderIdAndStatusIn(order.getId(),
                DeliveryAssignmentRepository.LIVE);
        if (live.isPresent()) {
            DeliveryAssignment current = live.get();
            if (current.getPartner().getId().equals(partner.getId())) {
                return current;
            }
            if (current.getStatus() == AssignmentStatus.PICKED_UP) {
                throw new BadRequestException("The order has already been picked up by "
                        + current.getPartner().getUser().getFullName());
            }
            current.setStatus(AssignmentStatus.CANCELLED);
            current.setRespondedAt(now());
            current.setRejectReason("Reassigned by store");
            assignmentRepository.flush();
        }
        DeliveryPartner locked = partnerRepository.lockById(partner.getId()).orElseThrow();
        if (activeCount(locked.getId()) >= maxActive()) {
            throw new BadRequestException(partner.getUser().getFullName() + " is already on a delivery");
        }
        return offer(order, locked);
    }

    /** Partners the store manager can choose from, best first, with distance to the store when known. */
    @Transactional(readOnly = true)
    public List<DeliveryPartner> rankedCandidates(Store store, Set<Long> exclude) {
        List<DeliveryPartner> list = new ArrayList<>(partnerRepository.findAvailableForStore(store.getId()).stream()
                .filter(p -> !exclude.contains(p.getId()))
                .filter(p -> activeCount(p.getId()) < maxActive())
                .toList());
        LocalDateTime startOfDay = now().toLocalDate().atStartOfDay();
        Map<Long, Integer> deliveredToday = new HashMap<>();
        for (DeliveryPartner p : list) {
            deliveredToday.put(p.getId(), assignmentRepository.deliveredBetween(p.getId(), startOfDay,
                    startOfDay.plusDays(1)).size());
        }
        list.sort(Comparator
                .comparing((DeliveryPartner p) -> Optional.ofNullable(distanceKm(store, p)).orElse(Double.MAX_VALUE))
                .thenComparing(p -> deliveredToday.get(p.getId())));
        return list;
    }

    public int activeCount(Long partnerId) {
        return (int) assignmentRepository.countByPartnerIdAndStatusIn(partnerId, DeliveryAssignmentRepository.LIVE);
    }

    /** Straight-line distance in km between the store and the partner's last reported position. */
    public static Double distanceKm(Store store, DeliveryPartner p) {
        if (store == null || store.getLatitude() == null || store.getLongitude() == null
                || p.getLastLatitude() == null || p.getLastLongitude() == null) {
            return null;
        }
        return haversineKm(store.getLatitude().doubleValue(), store.getLongitude().doubleValue(),
                p.getLastLatitude().doubleValue(), p.getLastLongitude().doubleValue());
    }

    static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 6371.0 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    // ---------------------------------------------------------------- lifecycle hooks

    private void completeLiveAssignment(Order order) {
        assignmentRepository.findFirstByOrderIdAndStatusIn(order.getId(), DeliveryAssignmentRepository.LIVE)
                .ifPresent(a -> {
                    a.setStatus(AssignmentStatus.DELIVERED);
                    a.setDeliveredAt(order.getDeliveredAt() == null ? now() : order.getDeliveredAt());
                    if (a.getPickedUpAt() == null) {
                        a.setPickedUpAt(a.getDeliveredAt());
                    }
                    a.setEarning(props.partner().basePay());
                });
    }

    private void withdrawLiveAssignment(Order order, String reason) {
        assignmentRepository.findFirstByOrderIdAndStatusIn(order.getId(), DeliveryAssignmentRepository.LIVE)
                .ifPresent(a -> {
                    a.setStatus(AssignmentStatus.CANCELLED);
                    a.setRejectReason(reason);
                    a.setRespondedAt(now());
                });
    }

    // ---------------------------------------------------------------- scheduler

    /** Passes unanswered offers on (no penalty) and finds partners for packed orders still waiting. */
    @Scheduled(fixedDelayString = "PT30S", initialDelayString = "PT45S")
    @Transactional
    public void dispatchPending() {
        LocalDateTime cutoff = now().minusSeconds(props.partner().offerTimeoutSeconds());
        for (DeliveryAssignment stale : assignmentRepository.findByStatusAndOfferedAtBefore(AssignmentStatus.OFFERED, cutoff)) {
            stale.setStatus(AssignmentStatus.EXPIRED);
            stale.setRespondedAt(now());
        }
        assignmentRepository.flush();
        for (Order order : orderRepository.findPackedAwaitingPartner()) {
            try {
                autoAssign(order).ifPresent(a -> log.info("Offered order {} to partner {}",
                        order.getOrderNumber(), a.getPartner().getId()));
            } catch (RuntimeException e) {
                log.warn("Could not assign order {}: {}", order.getOrderNumber(), e.getMessage());
            }
        }
    }

    private DeliveryAssignment offer(Order order, DeliveryPartner partner) {
        DeliveryAssignment a = new DeliveryAssignment();
        a.setOrder(order);
        a.setPartner(partner);
        a.setStatus(AssignmentStatus.OFFERED);
        a.setOfferedAt(now());
        a.setEarning(BigDecimal.ZERO);
        return assignmentRepository.save(a);
    }

    private int maxActive() {
        return Math.max(1, props.partner().maxActiveDeliveries());
    }

    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }
}
