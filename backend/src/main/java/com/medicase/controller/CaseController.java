package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.service.EmbeddingService;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/cases")
public class CaseController {

    private final JdbcTemplate jdbcTemplate;
    private final EmbeddingService embeddingService;

    public CaseController(JdbcTemplate jdbcTemplate, EmbeddingService embeddingService) {
        this.jdbcTemplate = jdbcTemplate;
        this.embeddingService = embeddingService;
    }

    @PostMapping
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<Map<String, Object>> createCase(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long doctorId = principal.userId();
        String title = RowFormatter.str(body, "title");
        String specialty = RowFormatter.str(body, "specialty");
        String presentation = defaultStr(RowFormatter.str(body, "patientPresentation", "patient_presentation"));
        String history = defaultStr(RowFormatter.str(body, "relevantHistory", "relevant_history"));
        String diagnosis = RowFormatter.str(body, "diagnosis");
        Object findings = body.get("keyFindings") != null ? body.get("keyFindings") : body.get("key_findings");
        Object decisions = body.get("decisionPoints") != null ? body.get("decisionPoints") : body.get("decision_points");
        String treatment = defaultStr(RowFormatter.str(body, "procedureTreatment", "procedure_treatment"));
        String complications = defaultStr(RowFormatter.str(body, "complications"));
        String outcome = defaultStr(RowFormatter.str(body, "outcome"));
        Object learnings = body.get("learningPoints") != null ? body.get("learningPoints") : body.get("learning_points");
        String status = RowFormatter.str(body, "status");
        if (status == null || status.isBlank()) status = "DRAFT";

        Timestamp publishedAt = "PUBLISHED".equals(status) ? Timestamp.from(Instant.now()) : null;

        Map<String, Object> created = jdbcTemplate.queryForMap(
                "INSERT INTO cases (doctor_id, title, specialty, patient_presentation, relevant_history, diagnosis, " +
                "key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, status, published_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *",
                doctorId, title, specialty, presentation, history, diagnosis,
                RowFormatter.toJsonString(findings != null ? findings : List.of()),
                RowFormatter.toJsonString(decisions != null ? decisions : List.of()),
                treatment, complications, outcome,
                RowFormatter.toJsonString(learnings != null ? learnings : List.of()),
                status, publishedAt
        );

        Long caseId = ((Number) created.get("id")).longValue();
        if ("PUBLISHED".equals(status)) {
            embeddingService.embedAndStoreCaseAsync(caseId);
        }

        List<Map<String, Object>> docInfo = jdbcTemplate.queryForList(
                "SELECT u.name as doctor_name, u.profile_photo as doctor_photo, dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status " +
                "FROM users u LEFT JOIN doctor_profiles dp ON dp.user_id = u.id WHERE u.id = ?",
                doctorId
        );

        Map<String, Object> merged = new LinkedHashMap<>(created);
        if (!docInfo.isEmpty()) merged.putAll(docInfo.get(0));

        return ResponseEntity.status(HttpStatus.CREATED).body(RowFormatter.formatCaseRow(merged));
    }

    @GetMapping
    public List<Map<String, Object>> getCases(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String specialty,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long doctorId,
            @RequestParam(required = false) String mine
    ) {
        String userRole = principal != null ? principal.role() : "STUDENT";
        Long userId = principal != null ? principal.userId() : null;

        StringBuilder sql = new StringBuilder(
                "SELECT c.*, u.name as doctor_name, u.profile_photo as doctor_photo, " +
                "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status " +
                "FROM cases c " +
                "LEFT JOIN users u ON c.doctor_id = u.id " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id"
        );

        List<String> conditions = new ArrayList<>();
        List<Object> params = new ArrayList<>();

        if (specialty != null && !specialty.isBlank() && !"All".equals(specialty)) {
            conditions.add("c.specialty = ?");
            params.add(specialty);
        }

        if ("STUDENT".equals(userRole)) {
            conditions.add("c.status = 'PUBLISHED'");
        } else if ("DOCTOR".equals(userRole)) {
            if ("true".equals(mine) || doctorId != null) {
                Long targetDocId = doctorId != null ? doctorId : userId;
                conditions.add("c.doctor_id = ?");
                params.add(targetDocId);
                if (status != null && !status.isBlank()) {
                    conditions.add("c.status = ?");
                    params.add(status);
                }
            } else if (status != null && !status.isBlank()) {
                conditions.add("c.status = ?");
                params.add(status);
            } else {
                conditions.add("(c.status = 'PUBLISHED' OR c.doctor_id = ?)");
                params.add(userId);
            }
        } else if ("ADMIN".equals(userRole)) {
            if (status != null && !status.isBlank()) {
                conditions.add("c.status = ?");
                params.add(status);
            }
        } else {
            conditions.add("c.status = 'PUBLISHED'");
        }

        if (!conditions.isEmpty()) {
            sql.append(" WHERE ").append(String.join(" AND ", conditions));
        }
        sql.append(" ORDER BY c.created_at DESC");

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql.toString(), params.toArray());
        return rows.stream().map(RowFormatter::formatCaseRow).toList();
    }

    @GetMapping("/{id}")
    public Map<String, Object> getCase(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT c.*, u.name as doctor_name, u.profile_photo as doctor_photo, " +
                "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status " +
                "FROM cases c " +
                "LEFT JOIN users u ON c.doctor_id = u.id " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "WHERE c.id = ?",
                id
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }

        Map<String, Object> caseRow = rows.get(0);
        String caseStatus = caseRow.get("status") != null ? caseRow.get("status").toString() : "";
        Long ownerId = caseRow.get("doctor_id") != null ? ((Number) caseRow.get("doctor_id")).longValue() : null;

        if (!"PUBLISHED".equals(caseStatus)) {
            if ("STUDENT".equals(principal.role()) || ("DOCTOR".equals(principal.role()) && !principal.userId().equals(ownerId))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Access denied to unpublished case");
            }
        }

        return RowFormatter.formatCaseRow(caseRow);
    }

    @PatchMapping("/{id}")
    public Map<String, Object> updateCase(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        List<Map<String, Object>> ownerRows = jdbcTemplate.queryForList("SELECT doctor_id FROM cases WHERE id = ?", id);
        if (ownerRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }
        Long ownerId = ((Number) ownerRows.get(0).get("doctor_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden");
        }

        String title = RowFormatter.str(body, "title");
        String specialty = RowFormatter.str(body, "specialty");
        String presentation = RowFormatter.str(body, "patientPresentation", "patient_presentation");
        String history = RowFormatter.str(body, "relevantHistory", "relevant_history");
        String diagnosis = RowFormatter.str(body, "diagnosis");
        Object findings = body.get("keyFindings") != null ? body.get("keyFindings") : body.get("key_findings");
        Object decisions = body.get("decisionPoints") != null ? body.get("decisionPoints") : body.get("decision_points");
        String treatment = RowFormatter.str(body, "procedureTreatment", "procedure_treatment");
        String complications = RowFormatter.str(body, "complications");
        String outcome = RowFormatter.str(body, "outcome");
        Object learnings = body.get("learningPoints") != null ? body.get("learningPoints") : body.get("learning_points");
        String status = RowFormatter.str(body, "status");

        Map<String, Object> updated = jdbcTemplate.queryForMap(
                "UPDATE cases SET " +
                "title = COALESCE(?, title), specialty = COALESCE(?, specialty), " +
                "patient_presentation = COALESCE(?, patient_presentation), relevant_history = COALESCE(?, relevant_history), " +
                "diagnosis = COALESCE(?, diagnosis), key_findings = COALESCE(?, key_findings), " +
                "decision_points = COALESCE(?, decision_points), procedure_treatment = COALESCE(?, procedure_treatment), " +
                "complications = COALESCE(?, complications), outcome = COALESCE(?, outcome), " +
                "learning_points = COALESCE(?, learning_points), status = COALESCE(?, status), updated_at = NOW() " +
                "WHERE id = ? RETURNING *",
                title, specialty, presentation, history, diagnosis,
                findings != null ? RowFormatter.toJsonString(findings) : null,
                decisions != null ? RowFormatter.toJsonString(decisions) : null,
                treatment, complications, outcome,
                learnings != null ? RowFormatter.toJsonString(learnings) : null,
                status, id
        );

        return RowFormatter.formatCaseRow(updated);
    }

    @PatchMapping("/{id}/status")
    public Map<String, Object> updateCaseStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        List<Map<String, Object>> ownerRows = jdbcTemplate.queryForList("SELECT doctor_id FROM cases WHERE id = ?", id);
        if (ownerRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }
        Long ownerId = ((Number) ownerRows.get(0).get("doctor_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden");
        }

        String status = RowFormatter.str(body, "status");
        Map<String, Object> updated = jdbcTemplate.queryForMap(
                "UPDATE cases SET status = ?, updated_at = NOW() WHERE id = ? RETURNING *",
                status, id
        );
        return RowFormatter.formatCaseRow(updated);
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasRole('DOCTOR')")
    public Map<String, Object> approveAndPublish(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<Map<String, Object>> caseRows = jdbcTemplate.queryForList("SELECT doctor_id, status FROM cases WHERE id = ?", id);
        if (caseRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }
        Long ownerId = ((Number) caseRows.get(0).get("doctor_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your case");
        }

        List<String> verList = jdbcTemplate.queryForList(
                "SELECT verification_status FROM doctor_profiles WHERE user_id = ?",
                String.class,
                ownerId
        );
        String verification = verList.isEmpty() ? null : verList.get(0);
        if (!"VERIFIED".equals(verification)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Doctor not verified");
        }

        Map<String, Object> updated = jdbcTemplate.queryForMap(
                "UPDATE cases SET status = 'PUBLISHED', published_at = NOW(), updated_at = NOW() WHERE id = ? RETURNING *",
                id
        );

        embeddingService.embedAndStoreCaseAsync(id);
        return Map.of("message", "Case published", "case", RowFormatter.formatCaseRow(updated));
    }

    @DeleteMapping("/{id}")
    public Map<String, String> deleteCase(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<Map<String, Object>> caseRows = jdbcTemplate.queryForList("SELECT doctor_id FROM cases WHERE id = ?", id);
        if (caseRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }
        Long ownerId = ((Number) caseRows.get(0).get("doctor_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden");
        }

        safeUpdate("DELETE FROM case_chunks WHERE case_id = ?", id);
        safeUpdate("DELETE FROM report_chunks WHERE report_id IN (SELECT id FROM patient_reports WHERE case_id = ?)", id);
        safeUpdate("DELETE FROM patient_reports WHERE case_id = ?", id);
        safeUpdate("DELETE FROM comment_replies WHERE comment_id IN (SELECT id FROM comments WHERE case_id = ?)", id);
        safeUpdate("DELETE FROM comments WHERE case_id = ?", id);
        safeUpdate("DELETE FROM saved_cases WHERE case_id = ?", id);
        safeUpdate("DELETE FROM doctor_answers WHERE question_id IN (SELECT id FROM questions WHERE case_id = ?)", id);
        safeUpdate("DELETE FROM questions WHERE case_id = ?", id);
        jdbcTemplate.update("DELETE FROM cases WHERE id = ?", id);

        return Map.of("message", "Case deleted successfully");
    }

    private void safeUpdate(String sql, Object... args) {
        try {
            jdbcTemplate.update(sql, args);
        } catch (Exception ignored) {
        }
    }

    private String defaultStr(String s) {
        return s != null ? s : "";
    }
}
