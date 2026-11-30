package com.nammathottam.security;

import com.nammathottam.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Optional;

@Service
public class JwtService {

    static final int MIN_KEY_BYTES = 32; // 256 bits, required for HS256

    private final SecretKey key;
    private final long expirationSeconds;

    public JwtService(AppProperties props) {
        this.key = Keys.hmacShaKeyFor(secretBytes(props.jwt().secret()));
        this.expirationSeconds = props.jwt().expirationMinutes() * 60;
    }

    /**
     * Accepts the secret as standard Base64, URL-safe Base64 (uses '-' and '_'), or a plain random
     * string. Whatever the format, the resulting key must be at least 256 bits.
     */
    static byte[] secretBytes(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("NT_JWT_SECRET is not configured. Set it in backend/.env "
                    + "(generate one with: openssl rand -base64 48).");
        }
        String s = secret.trim();
        if (s.startsWith("REPLACE") || s.startsWith("change")) {
            throw new IllegalStateException("NT_JWT_SECRET still has the example placeholder value. "
                    + "Generate a real secret with: openssl rand -base64 48");
        }
        byte[] bytes = tryDecode(Base64.getDecoder(), s);
        if (bytes == null) {
            bytes = tryDecode(Base64.getUrlDecoder(), s);
        }
        if (bytes == null || bytes.length < MIN_KEY_BYTES) {
            // Not Base64 (or decodes too short): use the raw characters as the key material.
            bytes = s.getBytes(StandardCharsets.UTF_8);
        }
        if (bytes.length < MIN_KEY_BYTES) {
            throw new IllegalStateException("NT_JWT_SECRET is too short. Use at least 32 random bytes, "
                    + "e.g. the output of: openssl rand -base64 48");
        }
        return bytes;
    }

    private static byte[] tryDecode(Base64.Decoder decoder, String s) {
        try {
            return decoder.decode(s);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    public String generateToken(UserPrincipal principal) {
        Instant now = Instant.now();
        List<String> roles = principal.getAuthorities().stream().map(a -> a.getAuthority()).toList();
        return Jwts.builder()
                .subject(String.valueOf(principal.getId()))
                .claim("email", principal.getUsername())
                .claim("roles", roles)
                .issuer("namma-thottam")
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(expirationSeconds)))
                .signWith(key)
                .compact();
    }

    /** Returns the user id from a valid, unexpired token, or empty if the token is invalid. */
    public Optional<Long> validateAndGetUserId(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .requireIssuer("namma-thottam")
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            return Optional.of(Long.valueOf(claims.getSubject()));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }
}
