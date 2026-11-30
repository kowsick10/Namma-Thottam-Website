package com.nammathottam.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * Business time (same-day cutoffs, delivery slots) is always evaluated in Indian Standard Time.
 * A Clock bean also makes time-based logic unit-testable.
 */
@Configuration
public class ClockConfig {

    @Bean
    public Clock clock(AppProperties props) {
        return Clock.system(ZoneId.of(props.timezone() == null ? "Asia/Kolkata" : props.timezone()));
    }
}
