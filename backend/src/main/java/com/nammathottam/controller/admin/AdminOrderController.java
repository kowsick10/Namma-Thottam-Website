package com.nammathottam.controller.admin;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.OrderDtos.*;
import com.nammathottam.dto.PaymentDtos.PaymentResponse;
import com.nammathottam.entity.OrderStatus;
import com.nammathottam.entity.PaymentStatus;
import com.nammathottam.service.OrderService;
import com.nammathottam.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminOrderController {

    private final OrderService orderService;
    private final PaymentService paymentService;

    public AdminOrderController(OrderService orderService, PaymentService paymentService) {
        this.orderService = orderService;
        this.paymentService = paymentService;
    }

    @GetMapping("/orders")
    public PageResponse<OrderSummaryResponse> orders(@RequestParam(required = false) OrderStatus status,
                                                     @RequestParam(required = false) String q,
                                                     @RequestParam(required = false)
                                                     @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate deliveryDate,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return orderService.adminSearch(status, q, deliveryDate, page, size);
    }

    @GetMapping("/orders/{id}")
    public OrderResponse order(@PathVariable Long id) {
        return orderService.adminGet(id);
    }

    @PutMapping("/orders/{id}/status")
    public OrderResponse updateStatus(@PathVariable Long id, @Valid @RequestBody UpdateOrderStatusRequest req) {
        return orderService.adminUpdateStatus(id, req);
    }

    @PutMapping("/orders/{id}/refund")
    public OrderResponse markRefunded(@PathVariable Long id) {
        return orderService.adminMarkRefunded(id);
    }

    @GetMapping("/payments")
    public PageResponse<PaymentResponse> payments(@RequestParam(required = false) PaymentStatus status,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "25") int size) {
        return paymentService.adminSearch(status, page, size);
    }
}
