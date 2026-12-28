package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping("/api/saved-cases")
public class SavedCaseController {

    private final JdbcTemplate jdbcTemplate;

    public SavedCaseController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<Map<String, Object>> getSavedCases(@AuthenticationPrincipal UserPrincipal principal) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT c.*, u.name as doctor_name, u.profile_photo as doctor_photo, " +
                "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status " +
                "FROM saved_cases sc " +
                "JOIN cases c ON sc.case_id = c.id " +
                "LEFT JOIN users u ON c.doctor_id = u.id " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "WHERE sc.user_id = ? ORDER BY sc.created_at DESC",
                principal.userId()
        );
        return rows.stream().map(RowFormatter::formatCaseRow).toList();
    }

    @GetMapping("/ids")
    public List<Long> getSavedCaseIds(@AuthenticationPrincipal UserPrincipal principal) {
        return jdbcTemplate.queryForList(
                "SELECT case_id FROM saved_cases WHERE user_id = ? ORDER BY created_at DESC",
                Long.class,
                principal.userId()
        );
    }

    @PostMapping("/toggle")
    public Map<String, Object> toggleSaveBody(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long caseId = RowFormatter.toLong(body.get("caseId") != null ? body.get("caseId") : body.get("case_id"));
        return toggleInternal(principal.userId(), caseId);
    }

    @PostMapping("/{caseId}")
    public Map<String, Object> toggleSavePath(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long caseId
    ) {
        return toggleInternal(principal.userId(), caseId);
    }

    private Map<String, Object> toggleInternal(Long userId, Long caseId) {
        if (caseId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "caseId is required");
        }

        List<Map<String, Object>> existing = jdbcTemplate.queryForList(
                "SELECT id FROM saved_cases WHERE user_id = ? AND case_id = ?",
                userId, caseId
        );

        boolean saved;
        if (!existing.isEmpty()) {
            jdbcTemplate.update("DELETE FROM saved_cases WHERE user_id = ? AND case_id = ?", userId, caseId);
            saved = false;
        } else {
            jdbcTemplate.update("INSERT INTO saved_cases (user_id, case_id) VALUES (?, ?)", userId, caseId);
            saved = true;
        }

        List<Long> savedCaseIds = jdbcTemplate.queryForList(
                "SELECT case_id FROM saved_cases WHERE user_id = ?",
                Long.class,
                userId
        );

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("saved", saved);
        res.put("savedCaseIds", savedCaseIds);
        res.put("message", saved ? "Case saved" : "Case unsaved");
        return res;
    }
}
