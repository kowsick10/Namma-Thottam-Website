package com.nammathottam.security;

import java.util.List;

/** Exposes the package-private origin normaliser to tests in other packages. */
public final class SecurityConfigTestAccess {

    private SecurityConfigTestAccess() {
    }

    public static List<String> normalize(List<String> origins) {
        return SecurityConfig.normalizeOrigins(origins);
    }
}
