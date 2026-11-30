package com.nammathottam.dto;

import com.nammathottam.util.ValidationPatterns;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public final class UserDtos {

    private UserDtos() {
    }

    public record UserResponse(Long id, String fullName, String email, String phone, List<String> roles,
                               boolean enabled, LocalDateTime createdAt) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Full name is required") @Size(max = 120) String fullName,
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = ValidationPatterns.PHONE, message = "Enter a valid 10 digit Indian mobile number") String phone) {
    }

    public record AddressRequest(
            @Size(max = 30) String label,
            @NotBlank(message = "Name is required") @Size(max = 120) String fullName,
            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = ValidationPatterns.PHONE, message = "Enter a valid 10 digit Indian mobile number") String phone,
            @NotBlank(message = "Address line 1 is required") @Size(max = 200) String line1,
            @Size(max = 200) String line2,
            @Size(max = 120) String landmark,
            @NotBlank(message = "City is required") @Size(max = 80) String city,
            @NotBlank(message = "District is required") @Size(max = 80) String district,
            @NotBlank(message = "PIN code is required")
            @Pattern(regexp = ValidationPatterns.TN_PINCODE, message = "Enter a valid Tamil Nadu PIN code") String pincode,
            boolean defaultAddress) {
    }

    public record AddressResponse(Long id, String label, String fullName, String phone, String line1, String line2,
                                  String landmark, String city, String district, String state, String pincode,
                                  boolean defaultAddress) {
    }

    public record CustomerStatusRequest(@NotNull Boolean enabled) {
    }

    public record CustomerResponse(Long id, String fullName, String email, String phone, boolean enabled,
                                   LocalDateTime createdAt, long addressCount) {
    }
}
