package com.nammathottam.controller;

import com.nammathottam.dto.AuthDtos.*;
import com.nammathottam.dto.CommonDtos.ApiMessage;
import com.nammathottam.dto.UserDtos.UserResponse;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        return authService.register(req);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @PostMapping("/admin/login")
    public AuthResponse adminLogin(@Valid @RequestBody LoginRequest req) {
        return authService.adminLogin(req);
    }

    @GetMapping("/me")
    public UserResponse me() {
        return authService.me(CurrentUser.id());
    }

    @PostMapping("/forgot-password")
    public ApiMessage forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        authService.forgotPassword(req);
        return new ApiMessage("If an account exists for this email, a password reset link has been sent.");
    }

    @PostMapping("/reset-password")
    public ApiMessage resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        authService.resetPassword(req);
        return new ApiMessage("Your password has been reset. Please login with your new password.");
    }

    /** JWTs are stateless; logout is handled by the client discarding the token. Provided for API symmetry. */
    @PostMapping("/logout")
    public ApiMessage logout() {
        return new ApiMessage("Logged out");
    }
}
