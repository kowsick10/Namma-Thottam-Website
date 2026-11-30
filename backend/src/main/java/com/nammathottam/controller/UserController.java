package com.nammathottam.controller;

import com.nammathottam.dto.AuthDtos.ChangePasswordRequest;
import com.nammathottam.dto.CommonDtos.ApiMessage;
import com.nammathottam.dto.PaymentDtos.PaymentResponse;
import com.nammathottam.dto.UserDtos.*;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.AuthService;
import com.nammathottam.service.PaymentService;
import com.nammathottam.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users/me")
public class UserController {

    private final UserService userService;
    private final AuthService authService;
    private final PaymentService paymentService;

    public UserController(UserService userService, AuthService authService, PaymentService paymentService) {
        this.userService = userService;
        this.authService = authService;
        this.paymentService = paymentService;
    }

    @GetMapping
    public UserResponse profile() {
        return authService.me(CurrentUser.id());
    }

    @PutMapping
    public UserResponse updateProfile(@Valid @RequestBody UpdateProfileRequest req) {
        return userService.updateProfile(CurrentUser.id(), req);
    }

    @PutMapping("/password")
    public ApiMessage changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        userService.changePassword(CurrentUser.id(), req);
        return new ApiMessage("Password updated successfully");
    }

    @GetMapping("/addresses")
    public List<AddressResponse> addresses() {
        return userService.listAddresses(CurrentUser.id());
    }

    @PostMapping("/addresses")
    @ResponseStatus(HttpStatus.CREATED)
    public AddressResponse addAddress(@Valid @RequestBody AddressRequest req) {
        return userService.addAddress(CurrentUser.id(), req);
    }

    @PutMapping("/addresses/{id}")
    public AddressResponse updateAddress(@PathVariable Long id, @Valid @RequestBody AddressRequest req) {
        return userService.updateAddress(CurrentUser.id(), id, req);
    }

    @PutMapping("/addresses/{id}/default")
    public AddressResponse setDefault(@PathVariable Long id) {
        return userService.setDefault(CurrentUser.id(), id);
    }

    @DeleteMapping("/addresses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAddress(@PathVariable Long id) {
        userService.deleteAddress(CurrentUser.id(), id);
    }

    @GetMapping("/payments")
    public List<PaymentResponse> payments() {
        return paymentService.myPayments(CurrentUser.id());
    }
}
