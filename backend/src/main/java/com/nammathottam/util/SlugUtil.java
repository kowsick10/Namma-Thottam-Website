package com.nammathottam.util;

import java.text.Normalizer;
import java.util.Locale;
import java.util.function.Predicate;

public final class SlugUtil {

    private SlugUtil() {
    }

    public static String toSlug(String input) {
        String normalized = Normalizer.normalize(input == null ? "" : input, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String slug = normalized.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-+|-+$)", "");
        return slug.isEmpty() ? "item" : slug;
    }

    /** Returns a slug that does not exist yet, appending -2, -3 ... when needed. */
    public static String uniqueSlug(String input, Predicate<String> exists) {
        String base = toSlug(input);
        String candidate = base;
        int i = 2;
        while (exists.test(candidate)) {
            candidate = base + "-" + i++;
        }
        return candidate;
    }
}
