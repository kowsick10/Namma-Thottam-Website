package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.dto.DeliveryDtos.*;
import com.nammathottam.entity.DeliverySlot;
import com.nammathottam.entity.DeliveryZone;
import com.nammathottam.entity.OrderStatus;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.DeliverySlotRepository;
import com.nammathottam.repository.DeliveryZoneRepository;
import com.nammathottam.repository.OrderRepository;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.ValidationPatterns;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Same-day delivery rules:
 * <ul>
 *   <li>Only PIN codes configured as serviceable are delivered to.</li>
 *   <li>Same-day slots are offered only when the zone allows same day AND the current time is before the
 *       zone cutoff AND there is enough preparation time before the slot starts.</li>
 *   <li>Each slot has a per-day capacity (max orders).</li>
 *   <li>Delivery is free above the zone's free-delivery threshold, otherwise the zone charge applies.</li>
 * </ul>
 */
@Service
public class DeliveryService {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter DAY_FMT = DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH);

    public record SlotSelection(DeliverySlot slot, LocalDate date, boolean sameDay) {
    }

    private final DeliveryZoneRepository zoneRepository;
    private final DeliverySlotRepository slotRepository;
    private final OrderRepository orderRepository;
    private final AppProperties props;
    private final Clock clock;

    public DeliveryService(DeliveryZoneRepository zoneRepository, DeliverySlotRepository slotRepository,
                           OrderRepository orderRepository, AppProperties props, Clock clock) {
        this.zoneRepository = zoneRepository;
        this.slotRepository = slotRepository;
        this.orderRepository = orderRepository;
        this.props = props;
        this.clock = clock;
    }

    private com.nammathottam.repository.StoreRepository storeRepository;

    /** Setter injection keeps the constructor (and its unit tests) unchanged; only zone admin needs stores. */
    @org.springframework.beans.factory.annotation.Autowired
    void setStoreRepository(com.nammathottam.repository.StoreRepository storeRepository) {
        this.storeRepository = storeRepository;
    }

    // ---------------------------------------------------------------- customer facing

    @Transactional(readOnly = true)
    public PincodeCheckResponse checkPincode(String pincode) {
        Optional<DeliveryZone> zoneOpt = findServiceableZone(pincode);
        if (zoneOpt.isEmpty()) {
            return new PincodeCheckResponse(pincode, false, false, null, null, null, null, null, null,
                    unserviceableMessage(pincode));
        }
        DeliveryZone zone = zoneOpt.get();
        LocalDateTime now = LocalDateTime.now(clock);
        boolean sameDay = isSameDayPossible(zone, now);
        String message = sameDay
                ? "Same-day delivery available! Order before " + zone.getSameDayCutoff().format(TIME_FMT)
                : zone.isSameDayAvailable()
                    ? "Today's same-day cutoff (" + zone.getSameDayCutoff().format(TIME_FMT) + ") has passed - next-day delivery available"
                    : "Next-day delivery available for " + zone.getAreaName();
        return new PincodeCheckResponse(zone.getPincode(), true, sameDay, zone.getAreaName(), zone.getDistrict(),
                zone.getDeliveryCharge(), zone.getFreeDeliveryAbove(), zone.getMinOrderAmount(),
                zone.getSameDayCutoff(), message);
    }

    @Transactional(readOnly = true)
    public DeliveryOptionsResponse getOptions(String pincode) {
        Optional<DeliveryZone> zoneOpt = findServiceableZone(pincode);
        if (zoneOpt.isEmpty()) {
            return new DeliveryOptionsResponse(pincode, false, false, unserviceableMessage(pincode), List.of());
        }
        DeliveryZone zone = zoneOpt.get();
        LocalDateTime now = LocalDateTime.now(clock);
        List<DeliverySlot> slots = slotRepository.findByActiveTrueOrderByStartTimeAsc();
        List<DeliveryDay> days = new ArrayList<>();
        boolean sameDayPossible = false;
        for (int i = 0; i < Math.max(1, props.delivery().bookingDaysAhead()); i++) {
            LocalDate date = now.toLocalDate().plusDays(i);
            List<SlotAvailability> availability = new ArrayList<>();
            for (DeliverySlot slot : slots) {
                long booked = orderRepository.countBookedInSlot(date, slot.getId(), OrderStatus.CANCELLED);
                String reason = unavailableReason(zone, slot, date, now, booked, props.delivery().preparationMinutes());
                availability.add(new SlotAvailability(slot.getId(), slot.getLabel(), slot.getStartTime(),
                        slot.getEndTime(), reason == null, reason));
                if (i == 0 && reason == null) {
                    sameDayPossible = true;
                }
            }
            String label = i == 0 ? "Today" : i == 1 ? "Tomorrow" : date.format(DAY_FMT);
            days.add(new DeliveryDay(date, label, i == 0, availability));
        }
        String message = sameDayPossible ? "Same-day delivery available" : "Same-day delivery is not available right now";
        return new DeliveryOptionsResponse(zone.getPincode(), true, sameDayPossible, message, days);
    }

    // ---------------------------------------------------------------- used by cart / checkout

    public Optional<DeliveryZone> findServiceableZone(String pincode) {
        if (pincode == null || !pincode.matches(ValidationPatterns.TN_PINCODE)) {
            return Optional.empty();
        }
        return zoneRepository.findByPincode(pincode).filter(DeliveryZone::isServiceable);
    }

    public DeliveryZone requireServiceableZone(String pincode) {
        return findServiceableZone(pincode).orElseThrow(() -> new BadRequestException(unserviceableMessage(pincode)));
    }

    public static BigDecimal deliveryCharge(DeliveryZone zone, BigDecimal payableBeforeDelivery) {
        if (payableBeforeDelivery.compareTo(zone.getFreeDeliveryAbove()) >= 0) {
            return BigDecimal.ZERO.setScale(2);
        }
        return zone.getDeliveryCharge();
    }

    /** Validates the customer's chosen date and slot at the moment the order is placed. */
    @Transactional(readOnly = true)
    public SlotSelection validateSelection(DeliveryZone zone, LocalDate date, Long slotId) {
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDate today = now.toLocalDate();
        int daysAhead = Math.max(1, props.delivery().bookingDaysAhead());
        if (date.isBefore(today) || !date.isBefore(today.plusDays(daysAhead))) {
            throw new BadRequestException("Please choose a delivery date within the next " + daysAhead + " days");
        }
        DeliverySlot slot = slotRepository.findById(slotId).filter(DeliverySlot::isActive)
                .orElseThrow(() -> new BadRequestException("The selected delivery slot is not available"));
        long booked = orderRepository.countBookedInSlot(date, slot.getId(), OrderStatus.CANCELLED);
        String reason = unavailableReason(zone, slot, date, now, booked, props.delivery().preparationMinutes());
        if (reason != null) {
            throw new BadRequestException("Selected slot is no longer available: " + reason
                    + ". Please pick another slot.");
        }
        return new SlotSelection(slot, date, date.equals(today));
    }

    /**
     * Core rule, kept static and side-effect free so it is easy to unit test.
     *
     * @return null when the slot can be booked, otherwise a customer-friendly reason
     */
    static String unavailableReason(DeliveryZone zone, DeliverySlot slot, LocalDate date, LocalDateTime now,
                                    long booked, int preparationMinutes) {
        if (!slot.isActive()) {
            return "Slot inactive";
        }
        if (date.equals(now.toLocalDate())) {
            if (!zone.isSameDayAvailable()) {
                return "Same-day delivery is not offered for this PIN code";
            }
            if (!now.toLocalTime().isBefore(zone.getSameDayCutoff())) {
                return "Same-day order cutoff (" + zone.getSameDayCutoff().format(TIME_FMT) + ") has passed";
            }
            LocalTime earliestStart = now.toLocalTime().plusMinutes(preparationMinutes);
            boolean wrapsPastMidnight = earliestStart.isBefore(now.toLocalTime());
            if (wrapsPastMidnight || slot.getStartTime().isBefore(earliestStart)) {
                return "Slot has closed for today";
            }
        }
        if (booked >= slot.getMaxOrders()) {
            return "Slot is fully booked";
        }
        return null;
    }

    static boolean isSameDayPossible(DeliveryZone zone, LocalDateTime now) {
        return zone.isSameDayAvailable() && now.toLocalTime().isBefore(zone.getSameDayCutoff());
    }

    private static String unserviceableMessage(String pincode) {
        if (pincode == null || !pincode.matches(ValidationPatterns.TN_PINCODE)) {
            return "Please enter a valid Tamil Nadu PIN code. We currently deliver only within Tamil Nadu.";
        }
        return "Sorry, we do not deliver to " + pincode + " yet. We are expanding across Tamil Nadu soon!";
    }

    // ---------------------------------------------------------------- admin: zones

    @Transactional(readOnly = true)
    public List<DeliveryZoneResponse> listZones() {
        return zoneRepository.findAllByOrderByDistrictAscPincodeAsc().stream().map(DtoMapper::toZone).toList();
    }

    @Transactional
    public DeliveryZoneResponse createZone(DeliveryZoneRequest req) {
        if (zoneRepository.existsByPincode(req.pincode())) {
            throw new ConflictException("PIN code " + req.pincode() + " is already configured");
        }
        DeliveryZone z = new DeliveryZone();
        applyZone(z, req);
        return DtoMapper.toZone(zoneRepository.save(z));
    }

    @Transactional
    public DeliveryZoneResponse updateZone(Long id, DeliveryZoneRequest req) {
        DeliveryZone z = zoneRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Delivery zone", id));
        if (!z.getPincode().equals(req.pincode()) && zoneRepository.existsByPincode(req.pincode())) {
            throw new ConflictException("PIN code " + req.pincode() + " is already configured");
        }
        applyZone(z, req);
        return DtoMapper.toZone(z);
    }

    @Transactional
    public void deleteZone(Long id) {
        DeliveryZone z = zoneRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Delivery zone", id));
        zoneRepository.delete(z);
    }

    private void applyZone(DeliveryZone z, DeliveryZoneRequest req) {
        if (req.storeId() != null) {
            z.setStore(storeRepository.findById(req.storeId())
                    .orElseThrow(() -> ResourceNotFoundException.of("Store", req.storeId())));
        } else if (z.getStore() == null && storeRepository != null) {
            // With a single dark store there is nothing to choose: serve the zone from it.
            List<com.nammathottam.entity.Store> stores = storeRepository.findAllByOrderByNameAsc().stream()
                    .filter(com.nammathottam.entity.Store::isActive).toList();
            if (stores.size() == 1) {
                z.setStore(stores.get(0));
            }
        }
        z.setPincode(req.pincode());
        z.setAreaName(req.areaName().trim());
        z.setDistrict(req.district().trim());
        z.setServiceable(req.serviceable());
        z.setSameDayAvailable(req.sameDayAvailable());
        z.setSameDayCutoff(req.sameDayCutoff());
        z.setDeliveryCharge(req.deliveryCharge());
        z.setFreeDeliveryAbove(req.freeDeliveryAbove());
        z.setMinOrderAmount(req.minOrderAmount());
    }

    // ---------------------------------------------------------------- admin: slots

    @Transactional(readOnly = true)
    public List<DeliverySlotResponse> listSlots() {
        return slotRepository.findAllByOrderByStartTimeAsc().stream().map(DtoMapper::toSlot).toList();
    }

    @Transactional
    public DeliverySlotResponse createSlot(DeliverySlotRequest req) {
        DeliverySlot s = new DeliverySlot();
        applySlot(s, req);
        return DtoMapper.toSlot(slotRepository.save(s));
    }

    @Transactional
    public DeliverySlotResponse updateSlot(Long id, DeliverySlotRequest req) {
        DeliverySlot s = slotRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Delivery slot", id));
        applySlot(s, req);
        return DtoMapper.toSlot(s);
    }

    /** Slots referenced by past orders are deactivated instead of deleted. */
    @Transactional
    public void deleteSlot(Long id) {
        DeliverySlot s = slotRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Delivery slot", id));
        try {
            slotRepository.delete(s);
            slotRepository.flush();
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            throw new BadRequestException("This slot is used by existing orders. Mark it inactive instead.");
        }
    }

    private static void applySlot(DeliverySlot s, DeliverySlotRequest req) {
        if (!req.endTime().isAfter(req.startTime())) {
            throw new BadRequestException("Slot end time must be after start time");
        }
        s.setLabel(req.label().trim());
        s.setStartTime(req.startTime());
        s.setEndTime(req.endTime());
        s.setMaxOrders(req.maxOrders());
        s.setActive(req.active());
    }
}
