package com.medicase.controller;

import com.medicase.security.UserPrincipal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final JdbcTemplate jdbcTemplate;

    public ConversationController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<Map<String, Object>> getConversations(@AuthenticationPrincipal UserPrincipal principal) {
        return jdbcTemplate.queryForList(
                "SELECT c.id, c.created_at, c.updated_at FROM conversations c " +
                "JOIN conversation_participants cp ON c.id = cp.conversation_id " +
                "WHERE cp.user_id = ? ORDER BY c.updated_at DESC",
                principal.userId()
        );
    }
}
