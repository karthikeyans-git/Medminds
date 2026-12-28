package com.medicase.controller;

import com.medicase.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final JdbcTemplate jdbcTemplate;

    public AdminController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/stats")
    public Map<String, Object> getStats() {
        Integer totalUsers = jdbcTemplate.queryForObject("SELECT count(*)::int FROM users", Integer.class);
        Integer totalCases = jdbcTemplate.queryForObject("SELECT count(*)::int FROM cases", Integer.class);
        Integer openReports = jdbcTemplate.queryForObject("SELECT count(*)::int FROM reports WHERE status = 'OPEN'", Integer.class);
        Integer pendingDocs = jdbcTemplate.queryForObject("SELECT count(*)::int FROM doctor_profiles WHERE verification_status = 'PENDING'", Integer.class);
        Integer verifiedDocs = jdbcTemplate.queryForObject("SELECT count(*)::int FROM doctor_profiles WHERE verification_status = 'VERIFIED'", Integer.class);
        Integer totalComments = jdbcTemplate.queryForObject("SELECT count(*)::int FROM comments", Integer.class);
        Integer totalQuestions = jdbcTemplate.queryForObject("SELECT count(*)::int FROM questions", Integer.class);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalUsers", totalUsers != null ? totalUsers : 0);
        stats.put("totalCases", totalCases != null ? totalCases : 0);
        stats.put("openReports", openReports != null ? openReports : 0);
        stats.put("pendingVerifications", pendingDocs != null ? pendingDocs : 0);
        stats.put("verifiedDoctors", verifiedDocs != null ? verifiedDocs : 0);
        stats.put("totalComments", totalComments != null ? totalComments : 0);
        stats.put("totalQuestions", totalQuestions != null ? totalQuestions : 0);
        return stats;
    }

    @PostMapping("/doctors/{id}/verify")
    public Map<String, Object> verifyDoctor(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String newStatus = body != null && body.get("status") != null ? body.get("status").toString() : "VERIFIED";
        String reason = body != null && body.get("reason") != null ? body.get("reason").toString() : null;

        List<Map<String, Object>> updated = jdbcTemplate.queryForList(
                "UPDATE doctor_profiles " +
                "SET verification_status = ?, verification_source = 'ADMIN_REVIEW', verified_at = NOW(), updated_at = NOW() " +
                "WHERE id = ? OR user_id = ? RETURNING *",
                newStatus, id, id
        );

        if (updated.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Doctor profile not found");
        }

        Map<String, Object> docProfile = updated.get(0);
        Long docUserId = ((Number) docProfile.get("user_id")).longValue();
        Long docProfileId = ((Number) docProfile.get("id")).longValue();

        String notifMsg = "VERIFIED".equals(newStatus)
                ? "Congratulations! Your Medical Registration Credentials have been verified by Admin. You are now authorized to publish clinical cases."
                : "Your medical verification request was rejected: " + (reason != null ? reason : "License details could not be authenticated");

        jdbcTemplate.update(
                "INSERT INTO notifications (user_id, type, title, message, related_id) VALUES (?, 'VERIFICATION_RESULT', 'Admin Verification Result', ?, ?)",
                docUserId, notifMsg, docProfileId
        );

        return Map.of(
                "message", "Doctor status updated to " + newStatus,
                "profile", docProfile
        );
    }
}
