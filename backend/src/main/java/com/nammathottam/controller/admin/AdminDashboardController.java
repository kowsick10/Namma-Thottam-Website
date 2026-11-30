package com.nammathottam.controller.admin;

import com.nammathottam.dto.AdminDtos.DashboardResponse;
import com.nammathottam.dto.AdminDtos.SalesReportResponse;
import com.nammathottam.service.AdminService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Clock;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminDashboardController {

    private final AdminService adminService;
    private final Clock clock;

    public AdminDashboardController(AdminService adminService, Clock clock) {
        this.adminService = adminService;
        this.clock = clock;
    }

    @GetMapping("/dashboard")
    public DashboardResponse dashboard() {
        return adminService.dashboard();
    }

    /** Sales report for a date range (defaults to the last 30 days). */
    @GetMapping("/reports/sales")
    public SalesReportResponse sales(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = to == null ? LocalDate.now(clock) : to;
        LocalDate start = from == null ? end.minusDays(29) : from;
        return adminService.salesReport(start, end);
    }
}
