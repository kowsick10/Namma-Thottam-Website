package com.nammathottam;

import com.nammathottam.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
@EnableConfigurationProperties(AppProperties.class)
public class NammaThottamApplication {

    public static void main(String[] args) {
        // All business timestamps (order times, same-day cutoffs) are in Indian Standard Time.
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
        SpringApplication.run(NammaThottamApplication.class, args);
    }
}
