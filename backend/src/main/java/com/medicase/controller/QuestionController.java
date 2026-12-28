package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.service.EmbeddingService;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/questions")
public class QuestionController {

    private final JdbcTemplate jdbcTemplate;
    private final EmbeddingService embeddingService;

    public QuestionController(JdbcTemplate jdbcTemplate, EmbeddingService embeddingService) {
        this.jdbcTemplate = jdbcTemplate;
        this.embeddingService = embeddingService;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long studentId = principal.userId();
        Long caseId = RowFormatter.toLong(body.get("caseId") != null ? body.get("caseId") : body.get("case_id"));
        Long doctorId = RowFormatter.toLong(body.get("doctorId") != null ? body.get("doctorId") : body.get("doctor_id"));
        String question = RowFormatter.str(body, "question", "questionText");

        if (question == null || question.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Question content is required");
        }

        if (doctorId == null && caseId != null) {
            List<Long> docIds = jdbcTemplate.queryForList("SELECT doctor_id FROM cases WHERE id = ?", Long.class, caseId);
            if (!docIds.isEmpty()) doctorId = docIds.get(0);
        }

        Map<String, Object> created = jdbcTemplate.queryForMap(
                "INSERT INTO questions (student_id, doctor_id, case_id, question, status) VALUES (?, ?, ?, ?, 'PENDING') RETURNING *",
                studentId, doctorId, caseId, question
        );
        Long questionId = ((Number) created.get("id")).longValue();

        embeddingService.storeQuestionEmbeddingAsync(questionId, question);

        if (doctorId != null) {
            jdbcTemplate.update(
                    "INSERT INTO notifications (user_id, type, title, message, related_id) " +
                    "VALUES (?, 'STUDENT_QUESTION', 'New Student Question', 'A student asked a question on your clinical case.', ?)",
                    doctorId, questionId
            );
        }

        List<Map<String, Object>> fullRows = jdbcTemplate.queryForList(
                "SELECT q.*, da.answer as doctor_answer, da.created_at as answered_at, " +
                "c.title as case_title, s.name as student_name, sp.college as student_college, d.name as doctor_name " +
                "FROM questions q " +
                "LEFT JOIN doctor_answers da ON da.question_id = q.id " +
                "LEFT JOIN cases c ON c.id = q.case_id " +
                "LEFT JOIN users s ON s.id = q.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = s.id " +
                "LEFT JOIN users d ON d.id = q.doctor_id " +
                "WHERE q.id = ?",
                questionId
        );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(RowFormatter.formatQuestionRow(fullRows.isEmpty() ? created : fullRows.get(0)));
    }

    @PostMapping("/{id}/answer")
    public Map<String, Object> answerQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        String finalAnswer = RowFormatter.str(body, "answer", "doctorAnswer");
        if (finalAnswer == null || finalAnswer.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Answer is required");
        }

        List<Map<String, Object>> qRows = jdbcTemplate.queryForList(
                "SELECT doctor_id, student_id, case_id FROM questions WHERE id = ?", id
        );
        if (qRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Question not found");
        }

        Long qDoctorId = qRows.get(0).get("doctor_id") != null ? ((Number) qRows.get(0).get("doctor_id")).longValue() : null;
        if (!principal.userId().equals(qDoctorId) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to answer this question");
        }

        jdbcTemplate.update(
                "INSERT INTO doctor_answers (question_id, doctor_id, answer) VALUES (?, ?, ?)",
                id, principal.userId(), finalAnswer
        );
        jdbcTemplate.update("UPDATE questions SET status = 'ANSWERED', updated_at = NOW() WHERE id = ?", id);

        Long studentId = qRows.get(0).get("student_id") != null ? ((Number) qRows.get(0).get("student_id")).longValue() : null;
        if (studentId != null) {
            jdbcTemplate.update(
                    "INSERT INTO notifications (user_id, type, title, message, related_id) " +
                    "VALUES (?, 'QUESTION_ANSWERED', 'Doctor Answered Your Question', 'Doctor replied to your question.', ?)",
                    studentId, id
            );
        }

        Map<String, Object> updated = jdbcTemplate.queryForMap(
                "SELECT q.*, da.answer as doctor_answer, da.created_at as answered_at, " +
                "c.title as case_title, s.name as student_name, sp.college as student_college, d.name as doctor_name " +
                "FROM questions q " +
                "LEFT JOIN doctor_answers da ON da.question_id = q.id " +
                "LEFT JOIN cases c ON c.id = q.case_id " +
                "LEFT JOIN users s ON s.id = q.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = s.id " +
                "LEFT JOIN users d ON d.id = q.doctor_id " +
                "WHERE q.id = ?",
                id
        );
        return RowFormatter.formatQuestionRow(updated);
    }

    @GetMapping
    public List<Map<String, Object>> listQuestions(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long caseId,
            @RequestParam(required = false) Long doctorId,
            @RequestParam(required = false) Long studentId
    ) {
        StringBuilder sql = new StringBuilder(
                "SELECT q.*, da.answer as doctor_answer, da.created_at as answered_at, " +
                "c.title as case_title, s.name as student_name, sp.college as student_college, d.name as doctor_name " +
                "FROM questions q " +
                "LEFT JOIN doctor_answers da ON da.question_id = q.id " +
                "LEFT JOIN cases c ON c.id = q.case_id " +
                "LEFT JOIN users s ON s.id = q.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = s.id " +
                "LEFT JOIN users d ON d.id = q.doctor_id"
        );

        List<String> conditions = new ArrayList<>();
        List<Object> params = new ArrayList<>();

        if (caseId != null) {
            conditions.add("q.case_id = ?");
            params.add(caseId);
        }
        if (doctorId != null) {
            conditions.add("q.doctor_id = ?");
            params.add(doctorId);
        } else if ("DOCTOR".equals(principal.role()) && studentId == null && caseId == null) {
            conditions.add("q.doctor_id = ?");
            params.add(principal.userId());
        }

        if (studentId != null) {
            conditions.add("q.student_id = ?");
            params.add(studentId);
        } else if ("STUDENT".equals(principal.role()) && doctorId == null && caseId == null) {
            conditions.add("q.student_id = ?");
            params.add(principal.userId());
        }

        if (!conditions.isEmpty()) {
            sql.append(" WHERE ").append(String.join(" AND ", conditions));
        }
        sql.append(" ORDER BY q.created_at DESC");

        return jdbcTemplate.queryForList(sql.toString(), params.toArray())
                .stream().map(RowFormatter::formatQuestionRow).toList();
    }
}
