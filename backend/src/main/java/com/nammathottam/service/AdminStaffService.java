package com.nammathottam.service;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.PartnerDtos.*;
import com.nammathottam.dto.StoreDtos.SosResponse;
import com.nammathottam.dto.StoreDtos.StoreRequest;
import com.nammathottam.dto.StoreDtos.StoreResponse;
import com.nammathottam.entity.*;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Super-admin management of dark stores, store managers, delivery partners (KYC, bank), payouts and SOS alerts. */
@Service
public class AdminStaffService {

    private final StoreRepository storeRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DeliveryPartnerRepository partnerRepository;
    private final DeliveryAssignmentRepository assignmentRepository;
    private final PartnerPayoutRepository payoutRepository;
    private final SosAlertRepository sosRepository;
    private final StoreOpsService storeOpsService;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public AdminStaffService(StoreRepository storeRepository, UserRepository userRepository,
                             RoleRepository roleRepository, DeliveryPartnerRepository partnerRepository,
                             DeliveryAssignmentRepository assignmentRepository, PartnerPayoutRepository payoutRepository,
                             SosAlertRepository sosRepository, StoreOpsService storeOpsService,
                             PasswordEncoder passwordEncoder, Clock clock) {
        this.storeRepository = storeRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.partnerRepository = partnerRepository;
        this.assignmentRepository = assignmentRepository;
        this.payoutRepository = payoutRepository;
        this.sosRepository = sosRepository;
        this.storeOpsService = storeOpsService;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- stores

    @Transactional(readOnly = true)
    public List<StoreResponse> stores() {
        return storeRepository.findAllByOrderByNameAsc().stream().map(storeOpsService::toStore).toList();
    }

    @Transactional
    public StoreResponse createStore(StoreRequest req) {
        if (storeRepository.existsByCodeIgnoreCase(req.code().trim())) {
            throw new ConflictException("Store code " + req.code() + " is already used");
        }
        Store s = new Store();
        apply(s, req);
        return storeOpsService.toStore(storeRepository.save(s));
    }

    @Transactional
    public StoreResponse updateStore(Long id, StoreRequest req) {
        Store s = requireStore(id);
        if (!s.getCode().equalsIgnoreCase(req.code().trim()) && storeRepository.existsByCodeIgnoreCase(req.code().trim())) {
            throw new ConflictException("Store code " + req.code() + " is already used");
        }
        apply(s, req);
        return storeOpsService.toStore(s);
    }

    private static void apply(Store s, StoreRequest req) {
        if (!req.closesAt().isAfter(req.opensAt())) {
            throw new BadRequestException("Closing time must be after opening time");
        }
        if ((req.latitude() == null) != (req.longitude() == null)) {
            throw new BadRequestException("Enter both latitude and longitude, or leave both empty");
        }
        s.setCode(req.code().trim().toUpperCase(Locale.ROOT));
        s.setName(req.name().trim());
        s.setAddress(req.address().trim());
        s.setCity(req.city().trim());
        s.setPincode(req.pincode());
        s.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone());
        s.setLatitude(req.latitude());
        s.setLongitude(req.longitude());
        s.setOpensAt(req.opensAt());
        s.setClosesAt(req.closesAt());
        s.setAcceptingOrders(req.acceptingOrders());
        s.setActive(req.active());
    }

    public Store requireStore(Long id) {
        return storeRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Store", id));
    }

    // ---------------------------------------------------------------- store managers

    @Transactional(readOnly = true)
    public List<ManagerResponse> managers() {
        return userRepository.findByRoleAndStore(RoleName.ROLE_STORE_MANAGER, null).stream()
                .map(AdminStaffService::toManager).toList();
    }

    @Transactional
    public ManagerResponse createManager(CreateManagerRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        Role role = roleRepository.findByName(RoleName.ROLE_STORE_MANAGER)
                .orElseThrow(() -> new IllegalStateException("ROLE_STORE_MANAGER missing - run database migrations"));
        User u = new User();
        u.setFullName(req.fullName().trim());
        u.setEmail(email);
        u.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone());
        u.setPassword(passwordEncoder.encode(req.password()));
        u.setEnabled(true);
        u.setRoles(new HashSet<>(Set.of(role)));
        u.setStore(requireStore(req.storeId()));
        return toManager(userRepository.save(u));
    }

    @Transactional
    public ManagerResponse updateManager(Long id, UpdateManagerRequest req) {
        User u = userRepository.findById(id).filter(x -> x.hasRole(RoleName.ROLE_STORE_MANAGER))
                .orElseThrow(() -> ResourceNotFoundException.of("Store manager", id));
        u.setStore(requireStore(req.storeId()));
        u.setEnabled(req.enabled());
        return toManager(u);
    }

    private static ManagerResponse toManager(User u) {
        return new ManagerResponse(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.isEnabled(),
                u.getStore() == null ? null : u.getStore().getId(), u.getStore() == null ? null : u.getStore().getName());
    }

    // ---------------------------------------------------------------- delivery partners

    @Transactional(readOnly = true)
    public PageResponse<AdminPartnerResponse> partners(KycStatus kyc, String q, int page, int size) {
        var result = partnerRepository.search(kyc, q == null ? "" : q.trim(),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.of(result, AdminStaffService::toPartner);
    }

    @Transactional
    public AdminPartnerResponse decideKyc(Long partnerId, KycDecisionRequest req) {
        DeliveryPartner p = requirePartner(partnerId);
        if (req.status() == KycStatus.APPROVED) {
            Long storeId = req.storeId() != null ? req.storeId() : p.getStore() == null ? null : p.getStore().getId();
            if (storeId == null) {
                throw new BadRequestException("Choose the store this partner will deliver for");
            }
            p.setStore(requireStore(storeId));
        } else if (req.status() == KycStatus.REJECTED) {
            if (req.note() == null || req.note().isBlank()) {
                throw new BadRequestException("Tell the partner why the documents were rejected");
            }
            if (assignmentRepository.countByPartnerIdAndStatusIn(p.getId(),
                    List.of(AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP)) > 0) {
                throw new BadRequestException("This partner is on a delivery right now. Try again after it is finished.");
            }
            p.setOnline(false);
        }
        p.setKycStatus(req.status());
        p.setKycNote(req.note() == null || req.note().isBlank() ? null : req.note().trim());
        return toPartner(p);
    }

    @Transactional
    public AdminPartnerResponse setBankVerified(Long partnerId, boolean verified) {
        DeliveryPartner p = requirePartner(partnerId);
        if (verified && (p.getBankAccountNumber() == null || p.getBankIfsc() == null)) {
            throw new BadRequestException("The partner has not added bank details yet");
        }
        p.setBankVerified(verified);
        return toPartner(p);
    }

    @Transactional
    public AdminPartnerResponse setPartnerEnabled(Long partnerId, boolean enabled) {
        DeliveryPartner p = requirePartner(partnerId);
        if (!enabled && assignmentRepository.countByPartnerIdAndStatusIn(p.getId(),
                List.of(AssignmentStatus.ACCEPTED, AssignmentStatus.PICKED_UP)) > 0) {
            throw new BadRequestException("This partner is on a delivery right now. Try again after it is finished.");
        }
        p.getUser().setEnabled(enabled);
        if (!enabled) {
            p.setOnline(false);
        }
        return toPartner(p);
    }

    private DeliveryPartner requirePartner(Long id) {
        return partnerRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Delivery partner", id));
    }

    static AdminPartnerResponse toPartner(DeliveryPartner p) {
        User u = p.getUser();
        return new AdminPartnerResponse(p.getId(), u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.isEnabled(),
                p.getVehicleType(), p.getVehicleNumber(), p.getLicenceNumber(), p.getKycStatus(), p.getKycNote(),
                p.getBankAccountName(), PartnerService.mask(p.getBankAccountNumber()), p.getBankIfsc(),
                p.isBankVerified(), p.isOnline(), p.getStore() == null ? null : p.getStore().getId(),
                p.getStore() == null ? null : p.getStore().getName(), p.getCreatedAt());
    }

    // ---------------------------------------------------------------- payouts

    @Transactional(readOnly = true)
    public PageResponse<PayoutResponse> payouts(PayoutStatus status, int page, int size) {
        var result = payoutRepository.search(status, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.of(result, PartnerService::toPayout);
    }

    /**
     * Records the outcome of a withdrawal request. The bank transfer itself is made outside the app (or through
     * a payouts provider); PAID requires the transfer reference (UTR) so it can be reconciled.
     */
    @Transactional
    public PayoutResponse decidePayout(Long id, PayoutDecisionRequest req) {
        PartnerPayout payout = payoutRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Payout", id));
        if (payout.getStatus() != PayoutStatus.REQUESTED) {
            throw new BadRequestException("This payout has already been processed");
        }
        if (req.status() == PayoutStatus.PAID && (req.reference() == null || req.reference().isBlank())) {
            throw new BadRequestException("Enter the bank transfer reference (UTR)");
        }
        if (req.status() == PayoutStatus.REJECTED && (req.note() == null || req.note().isBlank())) {
            throw new BadRequestException("Tell the partner why the payout was rejected");
        }
        if (req.status() == PayoutStatus.REQUESTED) {
            throw new BadRequestException("Choose PAID or REJECTED");
        }
        payout.setStatus(req.status());
        payout.setReference(req.reference() == null || req.reference().isBlank() ? null : req.reference().trim());
        payout.setNote(req.note() == null || req.note().isBlank() ? null : req.note().trim());
        payout.setProcessedAt(LocalDateTime.now(clock));
        return PartnerService.toPayout(payout);
    }

    // ---------------------------------------------------------------- SOS

    @Transactional(readOnly = true)
    public List<SosResponse> sos() {
        return sosRepository.findRecent(null, PageRequest.of(0, 100)).stream().map(StoreOpsService::toSos).toList();
    }

    @Transactional
    public SosResponse resolveSos(Long id, Long adminId) {
        SosAlert alert = sosRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("SOS alert", id));
        return storeOpsService.resolve(alert, adminId);
    }
}
