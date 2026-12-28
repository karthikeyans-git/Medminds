package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final JdbcTemplate jdbcTemplate;

    public UserController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<Map<String, Object>> getAllUsers() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT u.id, u.name, u.email, u.role, u.profile_photo, u.status, u.created_at, u.updated_at, " +
                "dp.license_id, dp.registration_authority, dp.specialty as doctor_specialty, dp.phone, dp.bio, dp.verification_status, dp.verified_at, " +
                "sp.roll_number, sp.college, sp.course, sp.academic_year " +
                "FROM users u " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id " +
                "ORDER BY u.id ASC"
        );
        return rows.stream().map(RowFormatter::formatUserRow).toList();
    }

    @GetMapping("/{id}")
    public Map<String, Object> getUser(@PathVariable Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT u.id, u.name, u.email, u.role, u.profile_photo, u.status, u.created_at, u.updated_at, " +
                "dp.license_id, dp.registration_authority, dp.specialty as doctor_specialty, dp.phone, dp.bio, dp.verification_status, dp.verified_at, " +
                "sp.roll_number, sp.college, sp.course, sp.academic_year " +
                "FROM users u " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id " +
                "WHERE u.id = ?",
                id
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "User not found");
        }
        return RowFormatter.formatUserRow(rows.get(0));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> updateUserStatus(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String status = body != null && body.get("status") != null ? body.get("status").toString() : "ACTIVE";
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "UPDATE users SET status = ?, updated_at = NOW() WHERE id = ? RETURNING *",
                status, id
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "User not found");
        }
        return RowFormatter.formatUserRow(rows.get(0));
    }
}
