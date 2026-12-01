package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.dto.AuthDtos.AuthResponse;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.PartnerDtos.*;
import com.nammathottam.entity.*;
import com.nammathottam.exception.ApiException;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.*;
import com.nammathottam.security.JwtService;
import com.nammathottam.security.UserPrincipal;
import com.nammathottam.util.DtoMapper;
import com.nammathottam.util.MoneyUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * The delivery partner app. Safety rules: offers have no visible countdown, declining or missing an offer has
 * no penalty, pay does not depend on speed, and an SOS button is always available.
 */
@Service
public class PartnerService {

    private static final Logger log = LoggerFactory.getLogger(PartnerService.class);
    private static final int MAX_OTP_ATTEMPTS = 5;
    private static final List<AssignmentStatus> PAST = List.of(AssignmentStatus.DELIVERED, AssignmentStatus.REJECTED,
            AssignmentStatus.EXPIRED, AssignmentStatus.CANCELLED);

    private final DeliveryPartnerRepository partnerRepository;
    private final DeliveryAssignmentRepository assignmentRepository;
    private final PartnerPayoutRepository payoutRepository;
    private final SosAlertRepository sosRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final OrderService orderService;
    private final FulfilmentService fulfilmentService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;
    private final Clock clock;
    /** Wrong delivery-OTP attempts per assignment; after the limit the partner must call the store. */
    private final Map<Long, Integer> otpFailures = new ConcurrentHashMap<>();

    public PartnerService(DeliveryPartnerRepository partnerRepository, DeliveryAssignmentRepository assignmentRepository,
                          PartnerPayoutRepository payoutRepository, SosAlertRepository sosRepository,
                          UserRepository userRepository, RoleRepository roleRepository, OrderService orderService,
                          FulfilmentService fulfilmentService, PasswordEncoder passwordEncoder, JwtService jwtService,
                          AppProperties props, Clock clock) {
        this.partnerRepository = partnerRepository;
        this.assignmentRepository = assignmentRepository;
        this.payoutRepository = payoutRepository;
        this.sosRepository = sosRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.orderService = orderService;
        this.fulfilmentService = fulfilmentService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.props = props;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- registration & profile

    @Transactional
    public AuthResponse register(PartnerRegisterRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        Role role = roleRepository.findByName(RoleName.ROLE_DELIVERY_PARTNER)
                .orElseThrow(() -> new IllegalStateException("ROLE_DELIVERY_PARTNER missing - run database migrations"));
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPhone(req.phone());
        user.setPassword(passwordEncoder.encode(req.password()));
        user.setEnabled(true);
        user.setRoles(new HashSet<>(Set.of(role)));
        userRepository.save(user);

        DeliveryPartner partner = new DeliveryPartner();
        partner.setUser(user);
        partner.setVehicleType(req.vehicleType());
        partner.setVehicleNumber(upper(req.vehicleNumber()));
        partner.setLicenceNumber(upper(req.licenceNumber()));
        partner.setBankAccountName(blankToNull(req.bankAccountName()));
        partner.setBankAccountNumber(blankToNull(req.bankAccountNumber()));
        partner.setBankIfsc(upper(req.bankIfsc()));
        partner.setKycStatus(KycStatus.PENDING);
        partnerRepository.save(partner);

        String token = jwtService.generateToken(UserPrincipal.from(user));
        return new AuthResponse(token, "Bearer", jwtService.getExpirationSeconds(), DtoMapper.toUser(user));
    }

    @Transactional(readOnly = true)
    public PartnerProfileResponse profile(Long userId) {
        return toProfile(require(userId));
    }

    @Transactional
    public PartnerProfileResponse updateProfile(Long userId, PartnerProfileUpdateRequest req) {
        DeliveryPartner p = require(userId);
        // The app only ever shows a masked number, so "not sent" means keep the account on file.
        String newAccount = req.bankAccountNumber() == null ? p.getBankAccountNumber() : blankToNull(req.bankAccountNumber());
        String newIfsc = upper(req.bankIfsc());
        if (!Objects.equals(newAccount, p.getBankAccountNumber()) || !Objects.equals(newIfsc, p.getBankIfsc())) {
            p.setBankVerified(false); // new bank details must be verified again before payouts
        }
        boolean vehicleChanged = req.vehicleType() != p.getVehicleType()
                || !Objects.equals(upper(req.vehicleNumber()), p.getVehicleNumber())
                || !Objects.equals(upper(req.licenceNumber()), p.getLicenceNumber());
        if (vehicleChanged && p.getKycStatus() == KycStatus.REJECTED) {
            p.setKycStatus(KycStatus.PENDING); // corrected documents go back for review
            p.setKycNote("Resubmitted by partner");
        }
        p.setVehicleType(req.vehicleType());
        p.setVehicleNumber(upper(req.vehicleNumber()));
        p.setLicenceNumber(upper(req.licenceNumber()));
        p.setBankAccountName(blankToNull(req.bankAccountName()));
        p.setBankAccountNumber(newAccount);
        p.setBankIfsc(newIfsc);
        return toProfile(p);
    }

    @Transactional
    public PartnerProfileResponse setOnline(Long userId, boolean online) {
        DeliveryPartner p = require(userId);
        if (online) {
            if (p.getKycStatus() != KycStatus.APPROVED) {
                throw new BadRequestException("Your documents are still being verified. You can go online once approved.");
            }
            if (p.getStore() == null) {
                throw new BadRequestException("You are not attached to a store yet. Please contact support.");
            }
            if (!p.getUser().isEnabled()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Your account is disabled. Please contact support.");
            }
        } else {
            List<DeliveryAssignment> live = assignmentRepository.findByPartnerAndStatuses(p.getId(),
                    DeliveryAssignmentRepository.LIVE);
            if (live.stream().anyMatch(a -> a.getStatus() != AssignmentStatus.OFFERED)) {
                throw new BadRequestException("Finish your current delivery before going offline");
            }
            // Pending offers are simply passed to someone else - no penalty.
            live.forEach(a -> {
                a.setStatus(AssignmentStatus.EXPIRED);
                a.setRespondedAt(now());
            });
        }
        p.setOnline(online);
        return toProfile(p);
    }

    @Transactional
    public void updateLocation(Long userId, LocationRequest req) {
        DeliveryPartner p = require(userId);
        if (!p.isOnline()) {
            return; // location is only collected while the partner is working
        }
        p.setLastLatitude(req.latitude());
        p.setLastLongitude(req.longitude());
        p.setLastLocationAt(now());
    }

    // ---------------------------------------------------------------- tasks

    @Transactional(readOnly = true)
    public List<TaskResponse> tasks(Long userId) {
        DeliveryPartner p = require(userId);
        return assignmentRepository.findByPartnerAndStatuses(p.getId(), DeliveryAssignmentRepository.LIVE).stream()
                .map(this::toTask).toList();
    }

    @Transactional
    public TaskResponse accept(Long userId, Long assignmentId) {
        DeliveryAssignment a = requireTask(userId, assignmentId);
        if (a.getStatus() == AssignmentStatus.ACCEPTED) {
            return toTask(a);
        }
        if (a.getStatus() != AssignmentStatus.OFFERED) {
            throw new BadRequestException("This delivery is no longer available");
        }
        if (a.getOrder().getStatus() != OrderStatus.PACKED) {
            throw new BadRequestException("This order is no longer waiting for pickup");
        }
        a.setStatus(AssignmentStatus.ACCEPTED);
        a.setRespondedAt(now());
        return toTask(a);
    }

    @Transactional
    public void reject(Long userId, Long assignmentId, String reason) {
        DeliveryAssignment a = requireTask(userId, assignmentId);
        if (a.getStatus() != AssignmentStatus.OFFERED && a.getStatus() != AssignmentStatus.ACCEPTED) {
            throw new BadRequestException("This delivery can no longer be declined");
        }
        a.setStatus(AssignmentStatus.REJECTED);
        a.setRespondedAt(now());
        a.setRejectReason(blankToNull(reason));
        assignmentRepository.flush();
        fulfilmentService.autoAssign(a.getOrder());
    }

    /** At the store: the partner types the pickup code from the packing slip to confirm they have the bag. */
    @Transactional
    public TaskResponse pickup(Long userId, Long assignmentId, String code) {
        DeliveryAssignment a = requireTask(userId, assignmentId);
        if (a.getStatus() != AssignmentStatus.ACCEPTED) {
            throw new BadRequestException(a.getStatus() == AssignmentStatus.OFFERED
                    ? "Accept the delivery first" : "This delivery is not waiting for pickup");
        }
        Order order = a.getOrder();
        if (order.getStatus() != OrderStatus.PACKED) {
            throw new BadRequestException("The store has not finished packing this order yet");
        }
        if (!constantTimeEquals(order.getPickupCode(), code)) {
            throw new BadRequestException("Pickup code does not match. Check the code on the packing slip.");
        }
        a.setStatus(AssignmentStatus.PICKED_UP);
        a.setPickedUpAt(now());
        orderService.transition(order, OrderStatus.OUT_FOR_DELIVERY,
                "Picked up by " + a.getPartner().getUser().getFullName() + " - on the way to you");
        return toTask(a);
    }

    /** At the door: the customer's OTP proves the hand-over; cash is recorded for cash-on-delivery orders. */
    @Transactional
    public HistoryItem deliver(Long userId, Long assignmentId, DeliverRequest req) {
        DeliveryAssignment a = requireTask(userId, assignmentId);
        if (a.getStatus() != AssignmentStatus.PICKED_UP) {
            throw new BadRequestException("Confirm pickup at the store before completing the delivery");
        }
        Order order = a.getOrder();
        int failures = otpFailures.getOrDefault(a.getId(), 0);
        if (failures >= MAX_OTP_ATTEMPTS) {
            throw new BadRequestException("Too many wrong OTP attempts. Please call the store to complete this delivery.");
        }
        if (!constantTimeEquals(order.getDeliveryOtp(), req.otp())) {
            otpFailures.put(a.getId(), failures + 1);
            int left = MAX_OTP_ATTEMPTS - failures - 1;
            throw new BadRequestException("Wrong OTP. Ask the customer to read the 4-digit code from their order page"
                    + (left > 0 ? " (" + left + " attempts left)" : ""));
        }
        BigDecimal cash = BigDecimal.ZERO;
        if (order.getPaymentMethod() == PaymentMethod.COD) {
            if (req.cashCollected() == null || req.cashCollected().compareTo(order.getTotal()) != 0) {
                throw new BadRequestException("Collect exactly ₹" + order.getTotal().toPlainString()
                        + " in cash and enter the amount");
            }
            cash = order.getTotal();
        }
        otpFailures.remove(a.getId());
        a.setCashCollected(MoneyUtil.scale(cash));
        a.setReceivedBy(req.receivedBy().trim());
        a.setDeliveryNote(blankToNull(req.note()));
        a.setDeliveryLatitude(req.latitude());
        a.setDeliveryLongitude(req.longitude());
        orderService.transition(order, OrderStatus.DELIVERED, "Delivered by " + a.getPartner().getUser().getFullName()
                + " (received by " + req.receivedBy().trim() + ")");
        return toHistory(a);
    }

    @Transactional(readOnly = true)
    public PageResponse<HistoryItem> history(Long userId, int page, int size) {
        DeliveryPartner p = require(userId);
        var result = assignmentRepository.history(p.getId(), PAST,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50)));
        return PageResponse.of(result, this::toHistory);
    }

    // ---------------------------------------------------------------- earnings & payouts

    @Transactional(readOnly = true)
    public EarningsResponse earnings(Long userId) {
        DeliveryPartner p = require(userId);
        AppProperties.Partner cfg = props.partner();
        LocalDate today = LocalDate.now(clock);

        Map<LocalDate, List<DeliveryAssignment>> byDay = assignmentRepository.allDelivered(p.getId()).stream()
                .filter(a -> a.getDeliveredAt() != null)
                .collect(Collectors.groupingBy(a -> a.getDeliveredAt().toLocalDate()));
        BigDecimal lifetimeBase = BigDecimal.ZERO;
        BigDecimal lifetimeIncentive = BigDecimal.ZERO;
        for (List<DeliveryAssignment> day : byDay.values()) {
            lifetimeBase = lifetimeBase.add(sumEarnings(day));
            lifetimeIncentive = lifetimeIncentive.add(incentiveFor(day.size()));
        }
        List<EarningDay> last7 = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            last7.add(earningDay(d, byDay.getOrDefault(d, List.of())));
        }
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        BigDecimal week = BigDecimal.ZERO;
        for (LocalDate d = monday; !d.isAfter(today); d = d.plusDays(1)) {
            week = week.add(earningDay(d, byDay.getOrDefault(d, List.of())).total());
        }
        EarningDay todayStats = earningDay(today, byDay.getOrDefault(today, List.of()));

        BigDecimal lifetime = lifetimeBase.add(lifetimeIncentive);
        BigDecimal paid = payoutRepository.sumByStatus(p.getId(), List.of(PayoutStatus.PAID));
        BigDecimal pending = payoutRepository.sumByStatus(p.getId(), List.of(PayoutStatus.REQUESTED));
        BigDecimal available = lifetime.subtract(paid).subtract(pending).max(BigDecimal.ZERO);
        List<PayoutResponse> payouts = payoutRepository.findByPartnerIdOrderByRequestedAtDesc(p.getId()).stream()
                .map(PartnerService::toPayout).toList();
        return new EarningsResponse(todayStats.total(), MoneyUtil.scale(week), MoneyUtil.scale(lifetime),
                MoneyUtil.scale(lifetimeIncentive), MoneyUtil.scale(paid), MoneyUtil.scale(pending),
                MoneyUtil.scale(available), MoneyUtil.scale(assignmentRepository.unsettledCashTotal(p.getId())),
                cfg.minPayout(), cfg.basePay(), cfg.dailyIncentiveTarget(), cfg.dailyIncentiveBonus(),
                todayStats.deliveries(), last7, payouts);
    }

    @Transactional
    public PayoutResponse requestPayout(Long userId, PayoutRequest req) {
        DeliveryPartner p = partnerRepository.lockById(require(userId).getId()).orElseThrow();
        if (p.getBankAccountNumber() == null || p.getBankIfsc() == null) {
            throw new BadRequestException("Add your bank account in Profile before withdrawing");
        }
        if (!p.isBankVerified()) {
            throw new BadRequestException("Your bank account is waiting for verification by our team");
        }
        BigDecimal cashInHand = assignmentRepository.unsettledCashTotal(p.getId());
        if (cashInHand.signum() > 0) {
            throw new BadRequestException("Please deposit ₹" + cashInHand.toPlainString()
                    + " of collected cash at the store before withdrawing");
        }
        EarningsResponse e = earnings(userId);
        if (req.amount().compareTo(props.partner().minPayout()) < 0) {
            throw new BadRequestException("The minimum withdrawal is ₹" + props.partner().minPayout().toPlainString());
        }
        if (req.amount().compareTo(e.availableBalance()) > 0) {
            throw new BadRequestException("You can withdraw up to ₹" + e.availableBalance().toPlainString());
        }
        PartnerPayout payout = new PartnerPayout();
        payout.setPartner(p);
        payout.setAmount(MoneyUtil.scale(req.amount()));
        payout.setStatus(PayoutStatus.REQUESTED);
        payout.setRequestedAt(now());
        return toPayout(payoutRepository.save(payout));
    }

    // ---------------------------------------------------------------- safety

    @Transactional
    public void sos(Long userId, SosRequest req) {
        DeliveryPartner p = require(userId);
        SosAlert alert = new SosAlert();
        alert.setPartner(p);
        alert.setLatitude(req.latitude() != null ? req.latitude() : p.getLastLatitude());
        alert.setLongitude(req.longitude() != null ? req.longitude() : p.getLastLongitude());
        alert.setMessage(blankToNull(req.message()));
        alert.setCreatedAt(now());
        assignmentRepository.findByPartnerAndStatuses(p.getId(), List.of(AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP))
                .stream().findFirst().ifPresent(a -> alert.setOrder(a.getOrder()));
        sosRepository.save(alert);
        log.warn("SOS from delivery partner {} ({}) at {},{}: {}", p.getUser().getFullName(), p.getUser().getPhone(),
                alert.getLatitude(), alert.getLongitude(), alert.getMessage());
    }

    // ---------------------------------------------------------------- helpers

    DeliveryPartner require(Long userId) {
        return partnerRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "This account is not a delivery partner account"));
    }

    private DeliveryAssignment requireTask(Long userId, Long assignmentId) {
        DeliveryPartner p = require(userId);
        DeliveryAssignment a = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> ResourceNotFoundException.of("Delivery", assignmentId));
        if (!a.getPartner().getId().equals(p.getId())) {
            throw ResourceNotFoundException.of("Delivery", assignmentId);
        }
        return a;
    }

    private EarningDay earningDay(LocalDate date, List<DeliveryAssignment> day) {
        BigDecimal base = sumEarnings(day);
        BigDecimal incentive = incentiveFor(day.size());
        return new EarningDay(date, day.size(), MoneyUtil.scale(base), MoneyUtil.scale(incentive),
                MoneyUtil.scale(base.add(incentive)));
    }

    private BigDecimal incentiveFor(int deliveries) {
        AppProperties.Partner cfg = props.partner();
        return cfg.dailyIncentiveTarget() > 0 && deliveries >= cfg.dailyIncentiveTarget()
                ? cfg.dailyIncentiveBonus() : BigDecimal.ZERO;
    }

    private static BigDecimal sumEarnings(List<DeliveryAssignment> list) {
        return list.stream().map(DeliveryAssignment::getEarning).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private PartnerProfileResponse toProfile(DeliveryPartner p) {
        LocalDateTime start = LocalDate.now(clock).atStartOfDay();
        long deliveredTotal = assignmentRepository.countByPartnerIdAndStatusIn(p.getId(), List.of(AssignmentStatus.DELIVERED));
        long accepted = assignmentRepository.countByPartnerIdAndStatusIn(p.getId(),
                List.of(AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP, AssignmentStatus.DELIVERED));
        long rejected = assignmentRepository.countByPartnerIdAndStatusIn(p.getId(), List.of(AssignmentStatus.REJECTED));
        Double acceptance = accepted + rejected == 0 ? null
                : StoreOpsService.round1(100.0 * accepted / (accepted + rejected));
        PartnerStats stats = new PartnerStats(deliveredTotal,
                assignmentRepository.deliveredBetween(p.getId(), start, start.plusDays(1)).size(),
                StoreOpsService.round1(assignmentRepository.averageRating(p.getId())),
                assignmentRepository.ratingCount(p.getId()), acceptance, accepted + rejected);
        Store s = p.getStore();
        StoreContact store = s == null ? null
                : new StoreContact(s.getId(), s.getName(), s.getAddress() + ", " + s.getCity() + " - " + s.getPincode(),
                s.getPhone(), s.getLatitude(), s.getLongitude());
        User u = p.getUser();
        return new PartnerProfileResponse(p.getId(), u.getFullName(), u.getEmail(), u.getPhone(), p.getVehicleType(),
                p.getVehicleNumber(), p.getLicenceNumber(), p.getKycStatus(), p.getKycNote(), p.getBankAccountName(),
                mask(p.getBankAccountNumber()), p.getBankIfsc(), p.isBankVerified(), p.isOnline(), p.canWork(), store,
                MoneyUtil.scale(assignmentRepository.unsettledCashTotal(p.getId())), stats, props.mail().from());
    }

    private TaskResponse toTask(DeliveryAssignment a) {
        Order o = a.getOrder();
        Store s = o.getStore();
        StoreContact store = s == null ? null
                : new StoreContact(s.getId(), s.getName(), s.getAddress() + ", " + s.getCity() + " - " + s.getPincode(),
                s.getPhone(), s.getLatitude(), s.getLongitude());
        boolean revealCustomer = a.getStatus() != AssignmentStatus.OFFERED;
        String address = String.join(", ", nonBlank(o.getShipLine1(), o.getShipLine2(), o.getShipCity(),
                o.getShipDistrict())) + " - " + o.getShipPincode();
        return new TaskResponse(a.getId(), a.getStatus(), o.getOrderNumber(), o.getStatus(), a.getOfferedAt(), store,
                revealCustomer ? o.getShipName() : o.getShipName().split(" ")[0],
                revealCustomer ? o.getShipPhone() : null,
                revealCustomer ? address : o.getShipCity() + " - " + o.getShipPincode(),
                o.getShipPincode(), revealCustomer ? o.getShipLandmark() : null, revealCustomer ? o.getNotes() : null,
                o.getItems().stream().mapToInt(OrderItem::getQuantity).sum(), o.getPaymentMethod(),
                o.getPaymentMethod() == PaymentMethod.COD ? o.getTotal() : BigDecimal.ZERO,
                props.partner().basePay(), o.getDeliveryDate(), o.getSlotLabel());
    }

    private HistoryItem toHistory(DeliveryAssignment a) {
        Order o = a.getOrder();
        return new HistoryItem(a.getId(), o.getOrderNumber(), a.getStatus(), a.getOfferedAt(), a.getDeliveredAt(),
                a.getEarning(), a.getCashCollected(), a.isCashSettled(), a.getRating(), a.getRatingComment(),
                o.getShipCity() + " - " + o.getShipPincode());
    }

    static PayoutResponse toPayout(PartnerPayout p) {
        DeliveryPartner dp = p.getPartner();
        return new PayoutResponse(p.getId(), dp.getId(), dp.getUser().getFullName(), p.getAmount(), p.getStatus(),
                p.getReference(), p.getNote(), mask(dp.getBankAccountNumber()), dp.getBankIfsc(), dp.isBankVerified(),
                p.getRequestedAt(), p.getProcessedAt());
    }

    static String mask(String account) {
        if (account == null || account.length() < 4) {
            return account;
        }
        return "XXXX" + account.substring(account.length() - 4);
    }

    private static boolean constantTimeEquals(String expected, String actual) {
        if (expected == null || actual == null) {
            return false;
        }
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), actual.trim().getBytes(StandardCharsets.UTF_8));
    }

    private static List<String> nonBlank(String... parts) {
        return Arrays.stream(parts).filter(s -> s != null && !s.isBlank()).toList();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String upper(String s) {
        return s == null || s.isBlank() ? null : s.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", "");
    }

    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }
}
