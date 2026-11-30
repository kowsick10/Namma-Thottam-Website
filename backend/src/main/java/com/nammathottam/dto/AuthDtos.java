package com.nammathottam.dto;

import com.nammathottam.util.ValidationPatterns;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Full name is required") @Size(max = 120) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") @Size(max = 160) String email,
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = ValidationPatterns.PHONE, message = "Enter a valid 10 digit Indian mobile number") String phone,
            @NotBlank(message = "Password is required")
            @Pattern(regexp = ValidationPatterns.PASSWORD,
                    message = "Password must be 8-64 characters and contain a letter and a number") String password) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email,
            @NotBlank(message = "Password is required") String password) {
    }

    public record AuthResponse(String token, String tokenType, long expiresInSeconds, UserDtos.UserResponse user) {
    }

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "Reset token is required") String token,
            @NotBlank(message = "New password is required")
            @Pattern(regexp = ValidationPatterns.PASSWORD,
                    message = "Password must be 8-64 characters and contain a letter and a number") String newPassword) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Current password is required") String currentPassword,
            @NotBlank(message = "New password is required")
            @Pattern(regexp = ValidationPatterns.PASSWORD,
                    message = "Password must be 8-64 characters and contain a letter and a number") String newPassword) {
    }
}
