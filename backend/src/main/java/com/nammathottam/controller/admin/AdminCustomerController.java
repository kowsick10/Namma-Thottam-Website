package com.nammathottam.controller.admin;

import com.nammathottam.dto.CommonDtos.PageResponse;
import com.nammathottam.dto.UserDtos.CustomerResponse;
import com.nammathottam.dto.UserDtos.CustomerStatusRequest;
import com.nammathottam.dto.UserDtos.UserResponse;
import com.nammathottam.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/customers")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminCustomerController {

    private final UserService userService;

    public AdminCustomerController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public PageResponse<CustomerResponse> customers(@RequestParam(required = false) String q,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size) {
        return userService.searchCustomers(q, page, size);
    }

    @PutMapping("/{id}/status")
    public UserResponse setStatus(@PathVariable Long id, @Valid @RequestBody CustomerStatusRequest req) {
        return userService.setCustomerEnabled(id, req.enabled());
    }
}
