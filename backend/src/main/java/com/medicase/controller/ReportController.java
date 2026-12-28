package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final JdbcTemplate jdbcTemplate;

    public ReportController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createReport(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long reportedUserId = RowFormatter.toLong(body.get("reportedUserId") != null ? body.get("reportedUserId") : body.get("reported_user_id"));
        Long caseId = RowFormatter.toLong(body.get("caseId") != null ? body.get("caseId") : body.get("case_id"));
        Long commentId = RowFormatter.toLong(body.get("commentId") != null ? body.get("commentId") : body.get("comment_id"));
        String reason = RowFormatter.str(body, "reason");
        if (reason == null || reason.isBlank()) reason = "Unspecified concern";
        String description = RowFormatter.str(body, "description");
        if (description == null) description = "";

        Map<String, Object> created = jdbcTemplate.queryForMap(
                "INSERT INTO reports (reporter_id, reported_user_id, case_id, comment_id, reason, description, status) " +
                "VALUES (?, ?, ?, ?, ?, ?, 'OPEN') RETURNING *",
                principal.userId(), reportedUserId, caseId, commentId, reason, description
        );

        Long reportId = ((Number) created.get("id")).longValue();
        List<Long> adminIds = jdbcTemplate.queryForList("SELECT id FROM users WHERE role = 'ADMIN'", Long.class);
        for (Long adminId : adminIds) {
            jdbcTemplate.update(
                    "INSERT INTO notifications (user_id, type, title, message, related_id) VALUES (?, 'REPORT', 'New Content Report', ?, ?)",
                    adminId, "A report was submitted: " + reason, reportId
            );
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(RowFormatter.formatReport(created));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<Map<String, Object>> getReports() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT r.*, u.name as reporter_name FROM reports r LEFT JOIN users u ON r.reporter_id = u.id ORDER BY r.created_at DESC"
        );
        return rows.stream().map(RowFormatter::formatReport).toList();
    }

    @PatchMapping("/{id}/resolve")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> resolveReport(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String status = body != null && body.get("status") != null ? body.get("status").toString() : "RESOLVED";
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "UPDATE reports SET status = ?, resolved_at = NOW() WHERE id = ? RETURNING *",
                status, id
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Report not found");
        }
        return RowFormatter.formatReport(rows.get(0));
    }
}
