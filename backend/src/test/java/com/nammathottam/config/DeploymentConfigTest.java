package com.nammathottam.config;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DeploymentConfigTest {

    @Test
    void convertsProviderPostgresUrlToJdbc() {
        Map<String, Object> p = DatabaseUrlEnvironmentPostProcessor.convert(
                "postgres://nt_user:p%40ss%3Aword@ep-cool-name.ap-southeast-1.aws.neon.tech/namma_thottam?sslmode=require");
        assertThat(p.get("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://ep-cool-name.ap-southeast-1.aws.neon.tech:5432/namma_thottam?sslmode=require");
        assertThat(p.get("spring.datasource.username")).isEqualTo("nt_user");
        assertThat(p.get("spring.datasource.password")).isEqualTo("p@ss:word");
    }

    @Test
    void convertsRenderInternalUrlWithExplicitPort() {
        Map<String, Object> p = DatabaseUrlEnvironmentPostProcessor.convert(
                "postgresql://namma_thottam:secret@dpg-abc123-a:6543/namma_thottam");
        assertThat(p.get("spring.datasource.url")).isEqualTo("jdbc:postgresql://dpg-abc123-a:6543/namma_thottam");
        assertThat(p.get("spring.datasource.password")).isEqualTo("secret");
    }

    @Test
    void leavesJdbcUrlsAlone() {
        assertThat(DatabaseUrlEnvironmentPostProcessor.convert("jdbc:postgresql://localhost:5432/namma_thottam")).isEmpty();
    }

    @Test
    void corsOriginsAreTrimmedAndTrailingSlashesRemoved() {
        assertThat(com.nammathottam.security.SecurityConfigTestAccess.normalize(
                List.of(" https://namma-thottam.vercel.app/ ", "https://namma-thottam-*.vercel.app", "")))
                .containsExactly("https://namma-thottam.vercel.app", "https://namma-thottam-*.vercel.app");
    }
}
