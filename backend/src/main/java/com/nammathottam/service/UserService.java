package com.nammathottam.service;

import com.nammathottam.dto.AuthDtos.ChangePasswordRequest;
import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.UserDtos.*;
import com.nammathottam.entity.Address;
import com.nammathottam.entity.RoleName;
import com.nammathottam.entity.User;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ResourceNotFoundException;
import com.nammathottam.repository.AddressRepository;
import com.nammathottam.repository.UserRepository;
import com.nammathottam.util.DtoMapper;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserService {

    private static final int MAX_ADDRESSES = 10;

    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, AddressRepository addressRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.addressRepository = addressRepository;
        this.passwordEncoder = passwordEncoder;
    }

    User requireUser(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> ResourceNotFoundException.of("User", userId));
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest req) {
        User user = requireUser(userId);
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone());
        return DtoMapper.toUser(user);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        User user = requireUser(userId);
        if (!passwordEncoder.matches(req.currentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (passwordEncoder.matches(req.newPassword(), user.getPassword())) {
            throw new BadRequestException("New password must be different from the current password");
        }
        user.setPassword(passwordEncoder.encode(req.newPassword()));
    }

    // ---------------------------------------------------------------- addresses

    @Transactional(readOnly = true)
    public List<AddressResponse> listAddresses(Long userId) {
        return addressRepository.findByUserIdOrderByDefaultAddressDescIdDesc(userId).stream()
                .map(DtoMapper::toAddress).toList();
    }

    @Transactional
    public AddressResponse addAddress(Long userId, AddressRequest req) {
        if (addressRepository.countByUserId(userId) >= MAX_ADDRESSES) {
            throw new BadRequestException("You can save up to " + MAX_ADDRESSES + " addresses");
        }
        Address address = new Address();
        address.setUser(requireUser(userId));
        apply(address, req);
        boolean first = addressRepository.countByUserId(userId) == 0;
        address.setDefaultAddress(first || req.defaultAddress());
        if (address.isDefaultAddress()) {
            clearDefault(userId);
        }
        return DtoMapper.toAddress(addressRepository.save(address));
    }

    @Transactional
    public AddressResponse updateAddress(Long userId, Long addressId, AddressRequest req) {
        Address address = requireAddress(userId, addressId);
        apply(address, req);
        if (req.defaultAddress() && !address.isDefaultAddress()) {
            clearDefault(userId);
            address.setDefaultAddress(true);
        }
        return DtoMapper.toAddress(address);
    }

    @Transactional
    public AddressResponse setDefault(Long userId, Long addressId) {
        Address address = requireAddress(userId, addressId);
        clearDefault(userId);
        address.setDefaultAddress(true);
        return DtoMapper.toAddress(address);
    }

    @Transactional
    public void deleteAddress(Long userId, Long addressId) {
        Address address = requireAddress(userId, addressId);
        boolean wasDefault = address.isDefaultAddress();
        addressRepository.delete(address);
        addressRepository.flush();
        if (wasDefault) {
            addressRepository.findByUserIdOrderByDefaultAddressDescIdDesc(userId).stream().findFirst()
                    .ifPresent(a -> a.setDefaultAddress(true));
        }
    }

    public Address requireAddress(Long userId, Long addressId) {
        return addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> ResourceNotFoundException.of("Address", addressId));
    }

    private void clearDefault(Long userId) {
        addressRepository.findByUserIdOrderByDefaultAddressDescIdDesc(userId)
                .forEach(a -> a.setDefaultAddress(false));
    }

    private static void apply(Address a, AddressRequest req) {
        a.setLabel(req.label() == null || req.label().isBlank() ? "Home" : req.label().trim());
        a.setFullName(req.fullName().trim());
        a.setPhone(req.phone());
        a.setLine1(req.line1().trim());
        a.setLine2(blankToNull(req.line2()));
        a.setLandmark(blankToNull(req.landmark()));
        a.setCity(req.city().trim());
        a.setDistrict(req.district().trim());
        a.setState("Tamil Nadu");
        a.setPincode(req.pincode());
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    // ---------------------------------------------------------------- admin: customers

    @Transactional(readOnly = true)
    public PageResponse<CustomerResponse> searchCustomers(String q, int page, int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        var result = userRepository.searchByRole(RoleName.ROLE_CUSTOMER, q == null ? "" : q.trim(), pageable);
        return PageResponse.of(result, u -> new CustomerResponse(u.getId(), u.getFullName(), u.getEmail(),
                u.getPhone(), u.isEnabled(), u.getCreatedAt(), addressRepository.countByUserId(u.getId())));
    }

    @Transactional
    public UserResponse setCustomerEnabled(Long customerId, boolean enabled) {
        User user = requireUser(customerId);
        if (user.hasRole(RoleName.ROLE_ADMIN)) {
            throw new BadRequestException("Admin accounts cannot be disabled from here");
        }
        user.setEnabled(enabled);
        return DtoMapper.toUser(user);
    }
}
