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

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/comments")
public class CommentController {

    private final JdbcTemplate jdbcTemplate;

    public CommentController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/case/{caseId}")
    public List<Map<String, Object>> getComments(@PathVariable Long caseId) {
        List<Map<String, Object>> comments = jdbcTemplate.queryForList(
                "SELECT c.*, u.name as user_name, u.role as user_role, u.profile_photo as user_photo, " +
                "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status, " +
                "sp.college as student_college, sp.academic_year " +
                "FROM comments c " +
                "JOIN users u ON c.user_id = u.id " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id " +
                "WHERE c.case_id = ? ORDER BY c.created_at ASC",
                caseId
        );

        Map<Long, List<Map<String, Object>>> repliesByComment = new HashMap<>();
        if (!comments.isEmpty()) {
            List<Long> commentIds = comments.stream()
                    .map(c -> ((Number) c.get("id")).longValue())
                    .toList();
            String placeholders = String.join(",", Collections.nCopies(commentIds.size(), "?"));
            List<Map<String, Object>> replies = jdbcTemplate.queryForList(
                    "SELECT r.*, u.name as user_name, u.role as user_role, u.profile_photo as user_photo, " +
                    "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status, " +
                    "sp.college as student_college " +
                    "FROM comment_replies r " +
                    "JOIN users u ON r.user_id = u.id " +
                    "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                    "LEFT JOIN student_profiles sp ON sp.user_id = u.id " +
                    "WHERE r.comment_id IN (" + placeholders + ") ORDER BY r.created_at ASC",
                    commentIds.toArray()
            );

            for (Map<String, Object> r : replies) {
                Long cid = ((Number) r.get("comment_id")).longValue();
                repliesByComment.computeIfAbsent(cid, k -> new ArrayList<>()).add(r);
            }
        }

        return comments.stream()
                .map(c -> formatCommentRow(c, repliesByComment.getOrDefault(((Number) c.get("id")).longValue(), List.of())))
                .toList();
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> addComment(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long userId = principal.userId();
        Long caseId = RowFormatter.toLong(body.get("caseId") != null ? body.get("caseId") : body.get("case_id"));
        String content = RowFormatter.str(body, "content", "text");

        if (caseId == null || content == null || content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Case ID and content required");
        }

        Map<String, Object> created = jdbcTemplate.queryForMap(
                "INSERT INTO comments (case_id, user_id, content) VALUES (?, ?, ?) RETURNING *",
                caseId, userId, content
        );
        Long createdId = ((Number) created.get("id")).longValue();

        List<Map<String, Object>> caseRows = jdbcTemplate.queryForList("SELECT doctor_id, title FROM cases WHERE id = ?", caseId);
        if (!caseRows.isEmpty()) {
            Long doctorId = caseRows.get(0).get("doctor_id") != null ? ((Number) caseRows.get(0).get("doctor_id")).longValue() : null;
            if (doctorId != null && !doctorId.equals(userId)) {
                String commenterName = jdbcTemplate.queryForObject("SELECT name FROM users WHERE id = ?", String.class, userId);
                String title = caseRows.get(0).get("title") != null ? caseRows.get(0).get("title").toString() : "";
                String snippet = title.length() > 30 ? title.substring(0, 30) : title;
                jdbcTemplate.update(
                        "INSERT INTO notifications (user_id, type, title, message, related_id) VALUES (?, 'COMMENT', 'Comment on Your Case', ?, ?)",
                        doctorId, (commenterName != null ? commenterName : "A user") + " commented on '" + snippet + "...'", caseId
                );
            }
        }

        List<Map<String, Object>> fullRows = jdbcTemplate.queryForList(
                "SELECT c.*, u.name as user_name, u.role as user_role, u.profile_photo as user_photo, " +
                "dp.specialty as doctor_specialty, dp.verification_status as doctor_verification_status, " +
                "sp.college as student_college, sp.academic_year " +
                "FROM comments c " +
                "JOIN users u ON c.user_id = u.id " +
                "LEFT JOIN doctor_profiles dp ON dp.user_id = u.id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id " +
                "WHERE c.id = ?",
                createdId
        );

        Map<String, Object> formatted = formatCommentRow(fullRows.isEmpty() ? created : fullRows.get(0), List.of());
        return ResponseEntity.status(HttpStatus.CREATED).body(formatted);
    }

    @PatchMapping("/{id}")
    public Map<String, Object> editComment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        List<Map<String, Object>> ownerRows = jdbcTemplate.queryForList("SELECT user_id FROM comments WHERE id = ?", id);
        if (ownerRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Comment not found");
        }
        Long ownerId = ((Number) ownerRows.get(0).get("user_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your comment");
        }

        String content = RowFormatter.str(body, "content", "text");
        return jdbcTemplate.queryForMap(
                "UPDATE comments SET content = ?, updated_at = NOW() WHERE id = ? RETURNING *",
                content, id
        );
    }

    @DeleteMapping("/{id}")
    public Map<String, String> deleteComment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<Map<String, Object>> ownerRows = jdbcTemplate.queryForList("SELECT user_id FROM comments WHERE id = ?", id);
        if (ownerRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Comment not found");
        }
        Long ownerId = ((Number) ownerRows.get(0).get("user_id")).longValue();
        if (!ownerId.equals(principal.userId()) && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden");
        }
        jdbcTemplate.update("DELETE FROM comments WHERE id = ?", id);
        return Map.of("message", "Comment deleted successfully");
    }

    private Map<String, Object> formatCommentRow(Map<String, Object> row, List<Map<String, Object>> replies) {
        String role = row.get("user_role") != null ? row.get("user_role").toString() : "STUDENT";
        String defaultPhoto = RowFormatter.defaultPhotoForRole(role);
        String photo = row.get("user_photo") != null ? row.get("user_photo").toString() : defaultPhoto;
        String subtitle = "DOCTOR".equals(role)
                ? (row.get("doctor_specialty") != null ? row.get("doctor_specialty").toString() : "Physician")
                : (row.get("student_college") != null ? row.get("student_college").toString().split(",")[0] : "Medical College")
                  + " • " + (row.get("academic_year") != null ? row.get("academic_year").toString() : "MBBS");

        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("id", row.get("id"));
        out.put("caseId", row.get("case_id"));
        out.put("case_id", row.get("case_id"));
        out.put("userId", row.get("user_id"));
        out.put("user_id", row.get("user_id"));
        out.put("userName", row.get("user_name") != null ? row.get("user_name") : "User");
        out.put("user_name", row.get("user_name") != null ? row.get("user_name") : "User");
        out.put("userRole", role);
        out.put("user_role", role);
        out.put("userPhoto", photo);
        out.put("user_photo", photo);
        out.put("userSubtitle", subtitle);
        out.put("isVerifiedDoctor", "DOCTOR".equals(role) && "VERIFIED".equals(row.get("doctor_verification_status")));
        out.put("content", row.get("content"));
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        out.put("updatedAt", row.get("updated_at"));
        out.put("updated_at", row.get("updated_at"));

        List<Map<String, Object>> formattedReplies = replies.stream().map(r -> {
            String repRole = r.get("user_role") != null ? r.get("user_role").toString() : "STUDENT";
            String repPhoto = r.get("user_photo") != null ? r.get("user_photo").toString() : RowFormatter.defaultPhotoForRole(repRole);
            String repSub = "DOCTOR".equals(repRole)
                    ? (r.get("doctor_specialty") != null ? r.get("doctor_specialty").toString() : "Physician")
                    : (r.get("student_college") != null ? r.get("student_college").toString().split(",")[0] : "Medical College");

            Map<String, Object> repOut = new LinkedHashMap<>(r);
            repOut.put("id", r.get("id"));
            repOut.put("commentId", r.get("comment_id"));
            repOut.put("comment_id", r.get("comment_id"));
            repOut.put("userId", r.get("user_id"));
            repOut.put("user_id", r.get("user_id"));
            repOut.put("userName", r.get("user_name") != null ? r.get("user_name") : "User");
            repOut.put("user_name", r.get("user_name") != null ? r.get("user_name") : "User");
            repOut.put("userRole", repRole);
            repOut.put("user_role", repRole);
            repOut.put("userPhoto", repPhoto);
            repOut.put("user_photo", repPhoto);
            repOut.put("userSubtitle", repSub);
            repOut.put("isVerifiedDoctor", "DOCTOR".equals(repRole) && "VERIFIED".equals(r.get("doctor_verification_status")));
            repOut.put("content", r.get("content"));
            repOut.put("createdAt", r.get("created_at"));
            repOut.put("created_at", r.get("created_at"));
            repOut.put("updatedAt", r.get("updated_at"));
            repOut.put("updated_at", r.get("updated_at"));
            return repOut;
        }).toList();

        out.put("replies", formattedReplies);
        return out;
    }
}
