package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private final JdbcTemplate jdbcTemplate;

    public MessageController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<Map<String, Object>> getAllMessages(@AuthenticationPrincipal UserPrincipal principal) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT m.*, s.name as sender_name, s.role as sender_role, " +
                "(SELECT user_id FROM conversation_participants WHERE conversation_id = m.conversation_id AND user_id != m.sender_id LIMIT 1) as receiver_id " +
                "FROM messages m " +
                "JOIN conversation_participants cp ON m.conversation_id = cp.conversation_id " +
                "JOIN users s ON m.sender_id = s.id " +
                "WHERE cp.user_id = ? ORDER BY m.created_at ASC",
                principal.userId()
        );
        return rows.stream().map(RowFormatter::formatMessage).toList();
    }

    @GetMapping("/conversation/{conversationId}")
    public List<Map<String, Object>> getConversationMessages(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long conversationId
    ) {
        List<Map<String, Object>> partCheck = jdbcTemplate.queryForList(
                "SELECT user_id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?",
                conversationId, principal.userId()
        );
        if (partCheck.isEmpty() && !"ADMIN".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden: not a participant");
        }

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT m.*, s.name as sender_name, s.role as sender_role, " +
                "(SELECT user_id FROM conversation_participants WHERE conversation_id = m.conversation_id AND user_id != m.sender_id LIMIT 1) as receiver_id " +
                "FROM messages m " +
                "JOIN users s ON m.sender_id = s.id " +
                "WHERE m.conversation_id = ? ORDER BY m.created_at ASC",
                conversationId
        );
        return rows.stream().map(RowFormatter::formatMessage).toList();
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> sendMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Long senderId = principal.userId();
        Long conversationId = RowFormatter.toLong(body.get("conversationId"));
        Long receiverId = RowFormatter.toLong(body.get("receiverId"));
        String content = RowFormatter.str(body, "content", "text");

        if (content == null || content.isBlank() || (conversationId == null && receiverId == null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content and either conversationId or receiverId are required");
        }

        Long convId = conversationId;
        if (convId == null && receiverId != null) {
            List<Map<String, Object>> convCheck = jdbcTemplate.queryForList(
                    "SELECT c.id FROM conversations c " +
                    "JOIN conversation_participants p1 ON c.id = p1.conversation_id AND p1.user_id = ? " +
                    "JOIN conversation_participants p2 ON c.id = p2.conversation_id AND p2.user_id = ?",
                    senderId, receiverId
            );
            if (!convCheck.isEmpty()) {
                convId = ((Number) convCheck.get(0).get("id")).longValue();
            } else {
                convId = jdbcTemplate.queryForObject("INSERT INTO conversations DEFAULT VALUES RETURNING id", Long.class);
                jdbcTemplate.update(
                        "INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?), (?, ?)",
                        convId, senderId, convId, receiverId
                );
            }
        }

        Map<String, Object> inserted = jdbcTemplate.queryForMap(
                "INSERT INTO messages (conversation_id, sender_id, content) VALUES (?, ?, ?) RETURNING *",
                convId, senderId, content
        );

        String senderName = jdbcTemplate.queryForObject("SELECT name FROM users WHERE id = ?", String.class, senderId);
        if (senderName == null) senderName = "Someone";

        List<Long> otherParts = jdbcTemplate.queryForList(
                "SELECT user_id FROM conversation_participants WHERE conversation_id = ? AND user_id != ?",
                Long.class,
                convId, senderId
        );
        String snippet = content.length() > 30 ? content.substring(0, 30) : content;
        for (Long otherId : otherParts) {
            jdbcTemplate.update(
                    "INSERT INTO notifications (user_id, type, title, message, related_id) VALUES (?, 'MESSAGE', 'New Message', ?, ?)",
                    otherId, senderName + " sent you a message: \"" + snippet + "...\"", convId
            );
        }

        Map<String, Object> msgRow = new LinkedHashMap<>(inserted);
        msgRow.put("sender_name", senderName);
        msgRow.put("sender_role", principal.role());
        msgRow.put("receiver_id", receiverId);

        return ResponseEntity.status(HttpStatus.CREATED).body(RowFormatter.formatMessage(msgRow));
    }
}
