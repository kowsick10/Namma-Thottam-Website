package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import com.nammathottam.dto.AuthDtos.*;
import com.nammathottam.dto.UserDtos.UserResponse;
import com.nammathottam.entity.PasswordResetToken;
import com.nammathottam.entity.Role;
import com.nammathottam.entity.RoleName;
import com.nammathottam.entity.User;
import com.nammathottam.exception.ApiException;
import com.nammathottam.exception.BadRequestException;
import com.nammathottam.exception.ConflictException;
import com.nammathottam.repository.PasswordResetTokenRepository;
import com.nammathottam.repository.RoleRepository;
import com.nammathottam.repository.UserRepository;
import com.nammathottam.security.JwtService;
import com.nammathottam.security.UserPrincipal;
import com.nammathottam.util.DtoMapper;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

@Service
public class AuthService {

    private static final int RESET_TOKEN_MINUTES = 30;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final NotificationService notificationService;
    private final AppProperties props;

    public AuthService(UserRepository userRepository, RoleRepository roleRepository,
                       PasswordResetTokenRepository resetTokenRepository, PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager, JwtService jwtService,
                       NotificationService notificationService, AppProperties props) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.notificationService = notificationService;
        this.props = props;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = normalizeEmail(req.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists");
        }
        Role customerRole = roleRepository.findByName(RoleName.ROLE_CUSTOMER)
                .orElseThrow(() -> new IllegalStateException("ROLE_CUSTOMER missing - run database migrations"));
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPhone(req.phone());
        user.setPassword(passwordEncoder.encode(req.password()));
        user.setEnabled(true);
        user.setRoles(new HashSet<>(Set.of(customerRole)));
        userRepository.save(user);
        return tokenFor(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizeEmail(req.email()), req.password()));
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));
        return tokenFor(user);
    }

    /** Admin login is the same credential check but rejects non-admin accounts. */
    @Transactional(readOnly = true)
    public AuthResponse adminLogin(LoginRequest req) {
        AuthResponse response = login(req);
        if (!response.user().roles().contains(RoleName.ROLE_ADMIN.name())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account does not have admin access");
        }
        return response;
    }

    @Transactional(readOnly = true)
    public UserResponse me(Long userId) {
        return userRepository.findById(userId).map(DtoMapper::toUser)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please login to continue"));
    }

    /**
     * Always succeeds from the caller's point of view so the endpoint cannot be used to discover
     * which e-mail addresses are registered.
     */
    @Transactional
    public void forgotPassword(ForgotPasswordRequest req) {
        userRepository.findByEmailIgnoreCase(normalizeEmail(req.email()))
                .filter(User::isEnabled)
                .ifPresent(user -> {
                    resetTokenRepository.invalidateAllForUser(user);
                    PasswordResetToken token = new PasswordResetToken();
                    token.setUser(user);
                    token.setToken(newToken());
                    token.setExpiresAt(LocalDateTime.now().plusMinutes(RESET_TOKEN_MINUTES));
                    resetTokenRepository.save(token);
                    String link = props.frontendUrl() + "/reset-password?token=" + token.getToken();
                    notificationService.sendPasswordReset(user.getEmail(), user.getFullName(), link);
                });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        PasswordResetToken token = resetTokenRepository.findByToken(req.token())
                .orElseThrow(() -> new BadRequestException("This reset link is invalid"));
        if (token.isUsed() || token.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("This reset link has expired. Please request a new one.");
        }
        User user = token.getUser();
        user.setPassword(passwordEncoder.encode(req.newPassword()));
        token.setUsed(true);
    }

    private AuthResponse tokenFor(User user) {
        String token = jwtService.generateToken(UserPrincipal.from(user));
        return new AuthResponse(token, "Bearer", jwtService.getExpirationSeconds(), DtoMapper.toUser(user));
    }

    private static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
