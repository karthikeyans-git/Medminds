package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/doctors")
public class DoctorController {

    private final JdbcTemplate jdbcTemplate;

    public DoctorController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('DOCTOR')")
    public Map<String, Object> getDoctorProfile(@AuthenticationPrincipal UserPrincipal principal) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM doctor_profiles WHERE user_id = ?",
                principal.userId()
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Doctor profile not found");
        }
        return rows.get(0);
    }
}
