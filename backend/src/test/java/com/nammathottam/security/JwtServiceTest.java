package com.nammathottam.security;



import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private final JwtService jwtService = new JwtService(com.nammathottam.service.TestFixtures.props("s", "w"));

    private static UserPrincipal principal() {
        return new UserPrincipal(42L, "meena@example.com", "hash", true,
                List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER")));
    }

    @Test
    void issuedTokenValidatesToUserId() {
        String token = jwtService.generateToken(principal());
        assertThat(jwtService.validateAndGetUserId(token)).contains(42L);
    }

    @Test
    void tamperedTokenIsRejected() {
        String token = jwtService.generateToken(principal());
        String tampered = token.substring(0, token.length() - 4) + "abcd";
        assertThat(jwtService.validateAndGetUserId(tampered)).isEmpty();
    }

    @Test
    void secretAcceptsBase64UrlSafeBase64AndPlainStrings() {
        // standard Base64 (48 random bytes)
        assertThat(JwtService.secretBytes("q83vEjRWeJq83vEjRWeJq83vEjRWeJq83vEjRWeJq83vEjRWeJq83vEjRWeJq8+/")).hasSizeGreaterThanOrEqualTo(32);
        // URL-safe Base64 with '-' and '_' (this used to crash start-up)
        assertThat(JwtService.secretBytes("q83vEjRWeJq83vEjRWeJq83vEjRWeJq83vEjRWeJq83vEjRWeJq83vEjRWeJq8-_")).hasSizeGreaterThanOrEqualTo(32);
        // plain long random string containing '-'
        assertThat(JwtService.secretBytes("my-very-long-random-secret-for-namma-thottam-2026-abcdefghijklmno")).hasSize(65);
    }

    @Test
    void shortOrPlaceholderSecretsAreRejected() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> JwtService.secretBytes("too-short"))
                .isInstanceOf(IllegalStateException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> JwtService.secretBytes("REPLACE_WITH_BASE64_SECRET_GENERATED_BY_OPENSSL"))
                .isInstanceOf(IllegalStateException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> JwtService.secretBytes(""))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void garbageIsRejected() {
        assertThat(jwtService.validateAndGetUserId("not-a-jwt")).isEmpty();
    }
}
