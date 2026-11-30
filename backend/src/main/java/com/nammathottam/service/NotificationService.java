package com.nammathottam.service;

import com.nammathottam.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends transactional e-mails. When no SMTP server is configured (NT_MAIL_HOST empty, typical for local
 * development) the message is written to the application log instead so flows like password reset
 * can still be tested end to end.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final AppProperties props;
    private final String mailHost;

    public NotificationService(ObjectProvider<JavaMailSender> mailSender, AppProperties props,
                               @Value("${spring.mail.host:}") String mailHost) {
        this.mailSender = mailSender;
        this.props = props;
        this.mailHost = mailHost;
    }

    public void sendPasswordReset(String to, String name, String resetLink) {
        String body = """
                Vanakkam %s,

                We received a request to reset your Namma Thottam password.
                Open the link below within 30 minutes to choose a new password:

                %s

                If you did not request this, you can safely ignore this e-mail.

                Go Natural... Live Healthy...
                Team Namma Thottam
                """.formatted(name, resetLink);
        send(to, "Reset your Namma Thottam password", body);
    }

    public void sendOrderPlaced(String to, String name, String orderNumber, String total) {
        String body = """
                Vanakkam %s,

                Thank you for shopping with Namma Thottam! Your order %s for Rs. %s has been placed.
                You can track it any time from My Orders.

                Team Namma Thottam
                """.formatted(name, orderNumber, total);
        send(to, "Order " + orderNumber + " placed", body);
    }

    private void send(String to, String subject, String body) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (mailHost == null || mailHost.isBlank() || sender == null) {
            log.info("[MAIL - SMTP not configured] To: {} | Subject: {}\n{}", to, subject, body);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(props.mail().from());
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            sender.send(message);
        } catch (Exception e) {
            log.error("Failed to send e-mail '{}' to {}: {}", subject, to, e.getMessage());
        }
    }
}
