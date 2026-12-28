package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping("/api/replies")
public class ReplyController {

    private final JdbcTemplate jdbcTemplate;

    public ReplyController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/comment/{commentId}")
    public List<Map<String, Object>> getReplies(@PathVariable Long commentId) {
        return jdbcTemplate.queryForList(
                "SELECT r.*, u.name as user_name, u.role as user_role, u.profile_photo as user_photo, " +
                "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status, " +
                "sp.college as student_college " +
                "FROM comment_replies r " +
                "JOIN users u ON r.user_id = u.id " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id " +
                "WHERE r.comment_id = ? ORDER BY r.created_at ASC",
                commentId
        );
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> addReply(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long userId = principal.userId();
        Long commentId = RowFormatter.toLong(body.get("commentId") != null ? body.get("commentId") : body.get("comment_id"));
        String content = RowFormatter.str(body, "content", "text");

        if (commentId == null || content == null || content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Comment ID and content required");
        }

        Map<String, Object> replyRow = jdbcTemplate.queryForMap(
                "INSERT INTO comment_replies (comment_id, user_id, content) VALUES (?, ?, ?) RETURNING *",
                commentId, userId, content
        );

        List<Map<String, Object>> cRows = jdbcTemplate.queryForList("SELECT user_id, case_id FROM comments WHERE id = ?", commentId);
        if (!cRows.isEmpty()) {
            Long commentOwnerId = ((Number) cRows.get(0).get("user_id")).longValue();
            Long caseId = ((Number) cRows.get(0).get("case_id")).longValue();
            if (!commentOwnerId.equals(userId)) {
                String replierName = jdbcTemplate.queryForObject("SELECT name FROM users WHERE id = ?", String.class, userId);
                String snippet = content.length() > 30 ? content.substring(0, 30) : content;
                jdbcTemplate.update(
                        "INSERT INTO notifications (user_id, type, title, message, related_id) " +
                        "VALUES (?, 'REPLY', 'Someone Replied to Your Comment', ?, ?)",
                        commentOwnerId, (replierName != null ? replierName : "Someone") + " replied: \"" + snippet + "...\"", caseId
                );
            }
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(replyRow);
    }

    @PatchMapping("/{id}")
    public Map<String, Object> editReply(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        List<Map<String, Object>> ownerRows = jdbcTemplate.queryForList("SELECT user_id FROM comment_replies WHERE id = ?", id);
        if (ownerRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Reply not found");
        }
        Long ownerId = ((Number) ownerRows.get(0).get("user_id")).longValue();
        if (!ownerId.equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your reply");
        }
        String content = RowFormatter.str(body, "content", "text");
        return jdbcTemplate.queryForMap(
                "UPDATE comment_replies SET content = ?, updated_at = NOW() WHERE id = ? RETURNING *",
                content, id
        );
    }

    @DeleteMapping("/{id}")
    public Map<String, String> deleteReply(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<Map<String, Object>> ownerRows = jdbcTemplate.queryForList("SELECT user_id FROM comment_replies WHERE id = ?", id);
        if (ownerRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Reply not found");
        }
        Long ownerId = ((Number) ownerRows.get(0).get("user_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden");
        }
        jdbcTemplate.update("DELETE FROM comment_replies WHERE id = ?", id);
        return Map.of("message", "Reply deleted");
    }
}
