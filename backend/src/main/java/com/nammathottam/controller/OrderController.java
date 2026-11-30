package com.nammathottam.controller;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.OrderDtos.*;
import com.nammathottam.security.CurrentUser;
import com.nammathottam.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse place(@Valid @RequestBody PlaceOrderRequest req) {
        return orderService.placeOrder(CurrentUser.id(), req);
    }

    @GetMapping
    public PageResponse<OrderSummaryResponse> myOrders(@RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "10") int size) {
        return orderService.myOrders(CurrentUser.id(), page, size);
    }

    /** Full order details including the status timeline used by the tracking page. */
    @GetMapping("/{orderNumber}")
    public OrderResponse get(@PathVariable String orderNumber) {
        return orderService.getMyOrder(CurrentUser.id(), orderNumber);
    }

    @PostMapping("/{orderNumber}/cancel")
    public OrderResponse cancel(@PathVariable String orderNumber, @Valid @RequestBody(required = false) CancelOrderRequest req) {
        return orderService.cancelMyOrder(CurrentUser.id(), orderNumber, req == null ? null : req.reason());
    }
}
