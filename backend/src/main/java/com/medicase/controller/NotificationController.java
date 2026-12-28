package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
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
@RequestMapping("/api/notifications")
public class NotificationController {

    private final JdbcTemplate jdbcTemplate;

    public NotificationController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<Map<String, Object>> getNotifications(@AuthenticationPrincipal UserPrincipal principal) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC",
                principal.userId()
        );
        return rows.stream().map(RowFormatter::formatNotification).toList();
    }

    @PatchMapping("/{id}/read")
    public Map<String, Object> markRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ? RETURNING *",
                id, principal.userId()
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Notification not found");
        }
        return RowFormatter.formatNotification(rows.get(0));
    }

    @PatchMapping("/read-all")
    public Map<String, String> markAllReadPatch(@AuthenticationPrincipal UserPrincipal principal) {
        jdbcTemplate.update("UPDATE notifications SET is_read = TRUE WHERE user_id = ?", principal.userId());
        return Map.of("message", "All notifications marked as read");
    }

    @PostMapping("/read-all")
    public Map<String, String> markAllReadPost(@AuthenticationPrincipal UserPrincipal principal) {
        jdbcTemplate.update("UPDATE notifications SET is_read = TRUE WHERE user_id = ?", principal.userId());
        return Map.of("message", "All notifications marked as read");
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> addNotification(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long targetUserId = RowFormatter.toLong(body.get("userId"));
        if (targetUserId == null) targetUserId = principal.userId();

        String type = RowFormatter.str(body, "type");
        String title = RowFormatter.str(body, "title");
        String message = RowFormatter.str(body, "message");
        Long relatedId = RowFormatter.toLong(body.get("relatedId"));

        Map<String, Object> row = jdbcTemplate.queryForMap(
                "INSERT INTO notifications (user_id, type, title, message, related_id) VALUES (?, ?, ?, ?, ?) RETURNING *",
                targetUserId,
                type != null ? type : "INFO",
                title != null ? title : "Notification",
                message != null ? message : "",
                relatedId
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(RowFormatter.formatNotification(row));
    }
}
