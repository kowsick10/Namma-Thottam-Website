package com.nammathottam.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Hosted PostgreSQL providers (Render, Neon, Supabase, Railway) hand out connection strings like
 * {@code postgres://user:password@host:5432/dbname?sslmode=require}, but JDBC needs
 * {@code jdbc:postgresql://host:5432/dbname?sslmode=require} plus separate username/password.
 * <p>
 * If NT_DB_URL is in the postgres:// form, this converts it before the DataSource is created,
 * so the value can be pasted from the provider's dashboard unchanged. jdbc: URLs are left untouched.
 */
public class DatabaseUrlEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String url = environment.getProperty("NT_DB_URL");
        if (url == null || url.isBlank()) {
            return;
        }
        Map<String, Object> props = convert(url.trim());
        if (!props.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("ntDatabaseUrl", props));
        }
    }

    /** Returns spring.datasource.* overrides for a postgres:// URL, or an empty map for anything else. */
    static Map<String, Object> convert(String url) {
        Map<String, Object> props = new HashMap<>();
        if (!(url.startsWith("postgres://") || url.startsWith("postgresql://"))) {
            return props;
        }
        URI uri = URI.create(url);
        int port = uri.getPort() == -1 ? 5432 : uri.getPort();
        String jdbc = "jdbc:postgresql://" + uri.getHost() + ":" + port + uri.getRawPath();
        if (uri.getRawQuery() != null && !uri.getRawQuery().isBlank()) {
            jdbc += "?" + uri.getRawQuery();
        }
        props.put("spring.datasource.url", jdbc);
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null && !userInfo.isBlank()) {
            String[] parts = userInfo.split(":", 2);
            props.put("spring.datasource.username", decode(parts[0]));
            if (parts.length > 1) {
                props.put("spring.datasource.password", decode(parts[1]));
            }
        }
        return props;
    }

    private static String decode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE; // after .env / environment variables are available
    }
}
