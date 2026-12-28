package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.util.RowFormatter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/student-posts")
public class StudentPostController {

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "application/pdf", "image/png", "image/jpeg", "image/jpg", "image/webp"
    );

    private final JdbcTemplate jdbcTemplate;
    private final String uploadsDir;

    public StudentPostController(
            JdbcTemplate jdbcTemplate,
            @Value("${app.uploads.dir:uploads}") String uploadsDir
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.uploadsDir = uploadsDir;
    }

    @GetMapping
    public Map<String, Object> getPosts() {
        List<Map<String, Object>> posts = jdbcTemplate.queryForList(
                "SELECT p.id, p.student_id, p.title, p.content, p.image_url, p.category, p.post_type, p.topic_tag, " +
                "p.pdf_url, p.attachment_name, p.attachment_size, p.created_at, p.updated_at, " +
                "u.name AS author_name, u.profile_photo AS author_photo, u.role AS author_role, " +
                "sp.college AS author_college, sp.course AS author_course " +
                "FROM student_posts p JOIN users u ON u.id = p.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id ORDER BY p.created_at DESC"
        );
        return Map.of("posts", attachCommentsAndReplies(posts));
    }

    @GetMapping("/{id}")
    public Map<String, Object> getPostById(@PathVariable Long id) {
        List<Map<String, Object>> posts = jdbcTemplate.queryForList(
                "SELECT p.id, p.student_id, p.title, p.content, p.image_url, p.category, p.post_type, p.topic_tag, " +
                "p.pdf_url, p.attachment_name, p.attachment_size, p.created_at, p.updated_at, " +
                "u.name AS author_name, u.profile_photo AS author_photo, u.role AS author_role, " +
                "sp.college AS author_college, sp.course AS author_course " +
                "FROM student_posts p JOIN users u ON u.id = p.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id WHERE p.id = ?",
                id
        );
        if (posts.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Student post not found");
        }
        return Map.of("post", attachCommentsAndReplies(posts).get(0));
    }

    @PostMapping("/upload")
    public Map<String, Object> uploadMaterial(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "File is required");
        }
        if (file.getSize() > 15L * 1024 * 1024) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "File size exceeds 15 MB limit");
        }
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "material";
        String mime = file.getContentType() != null ? file.getContentType() : "";
        if (!ALLOWED_TYPES.contains(mime) && !originalName.toLowerCase().endsWith(".pdf")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file type. Only PDF and image files are allowed.");
        }

        try {
            Path dir = Paths.get(uploadsDir, "student_materials").toAbsolutePath().normalize();
            Files.createDirectories(dir);

            int dot = originalName.lastIndexOf('.');
            String ext = dot >= 0 ? originalName.substring(dot) : ("application/pdf".equals(mime) ? ".pdf" : ".png");
            String safeName = System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 6) + ext;
            Files.write(dir.resolve(safeName), file.getBytes());

            long size = file.getSize();
            String sizeStr = size < 1024 * 1024
                    ? Math.round(size / 1024.0) + " KB"
                    : String.format("%.1f MB", size / (1024.0 * 1024.0));

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("url", "/uploads/student_materials/" + safeName);
            res.put("fileName", originalName);
            res.put("fileSize", sizeStr);
            res.put("fileType", mime);
            return res;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save uploaded study material");
        }
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createPost(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        if (!"STUDENT".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only students can create student posts");
        }

        String title = RowFormatter.str(body, "title");
        String content = RowFormatter.str(body, "content");
        if (title == null || title.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Post title is required");
        }
        if (content == null || content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Post description/content is required");
        }

        String imageUrl = RowFormatter.str(body, "imageUrl", "image_url");
        String category = RowFormatter.str(body, "category");
        String postType = RowFormatter.str(body, "postType", "post_type");
        String topicTag = RowFormatter.str(body, "topicTag", "topic_tag");
        String pdfUrl = RowFormatter.str(body, "pdfUrl", "pdf_url");
        String attachmentName = RowFormatter.str(body, "attachmentName", "attachment_name");
        String attachmentSize = RowFormatter.str(body, "attachmentSize", "attachment_size");

        Long postId = jdbcTemplate.queryForObject(
                "INSERT INTO student_posts (student_id, title, content, image_url, category, post_type, topic_tag, pdf_url, attachment_name, attachment_size) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
                Long.class,
                principal.userId(),
                title.trim(),
                content.trim(),
                imageUrl,
                category != null && !category.isBlank() ? category.trim() : "Cardiology",
                postType != null && !postType.isBlank() ? postType : "STUDY_NOTES",
                topicTag != null && !topicTag.isBlank() ? topicTag : "General",
                pdfUrl,
                attachmentName,
                attachmentSize
        );

        List<Map<String, Object>> posts = jdbcTemplate.queryForList(
                "SELECT p.id, p.student_id, p.title, p.content, p.image_url, p.category, p.post_type, p.topic_tag, " +
                "p.pdf_url, p.attachment_name, p.attachment_size, p.created_at, p.updated_at, " +
                "u.name AS author_name, u.profile_photo AS author_photo, u.role AS author_role, " +
                "sp.college AS author_college, sp.course AS author_course " +
                "FROM student_posts p JOIN users u ON u.id = p.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id WHERE p.id = ?",
                postId
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Student study post created successfully",
                "post", attachCommentsAndReplies(posts).get(0)
        ));
    }

    @PutMapping("/{id}")
    public Map<String, Object> updatePostPut(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        return updatePostInternal(principal, id, body);
    }

    @PatchMapping("/{id}")
    public Map<String, Object> updatePostPatch(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        return updatePostInternal(principal, id, body);
    }

    private Map<String, Object> updatePostInternal(UserPrincipal principal, Long id, Map<String, Object> body) {
        if (!"STUDENT".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only students can edit student posts");
        }
        List<Map<String, Object>> check = jdbcTemplate.queryForList("SELECT id, student_id FROM student_posts WHERE id = ?", id);
        if (check.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Post not found");
        }
        if (!principal.userId().equals(((Number) check.get(0).get("student_id")).longValue())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only edit your own student posts");
        }

        String title = RowFormatter.str(body, "title");
        String content = RowFormatter.str(body, "content");
        String imageUrl = RowFormatter.str(body, "imageUrl", "image_url");
        String category = RowFormatter.str(body, "category");
        String postType = RowFormatter.str(body, "postType", "post_type");
        String topicTag = RowFormatter.str(body, "topicTag", "topic_tag");
        String pdfUrl = RowFormatter.str(body, "pdfUrl", "pdf_url");
        String attachmentName = RowFormatter.str(body, "attachmentName", "attachment_name");
        String attachmentSize = RowFormatter.str(body, "attachmentSize", "attachment_size");

        jdbcTemplate.update(
                "UPDATE student_posts SET " +
                "title = COALESCE(?, title), content = COALESCE(?, content), image_url = COALESCE(?, image_url), " +
                "category = COALESCE(?, category), post_type = COALESCE(?, post_type), topic_tag = COALESCE(?, topic_tag), " +
                "pdf_url = COALESCE(?, pdf_url), attachment_name = COALESCE(?, attachment_name), " +
                "attachment_size = COALESCE(?, attachment_size), updated_at = CURRENT_TIMESTAMP " +
                "WHERE id = ? AND student_id = ?",
                title != null && !title.isBlank() ? title.trim() : null,
                content != null && !content.isBlank() ? content.trim() : null,
                imageUrl, category != null && !category.isBlank() ? category.trim() : null,
                postType, topicTag, pdfUrl, attachmentName, attachmentSize,
                id, principal.userId()
        );

        List<Map<String, Object>> posts = jdbcTemplate.queryForList(
                "SELECT p.id, p.student_id, p.title, p.content, p.image_url, p.category, p.post_type, p.topic_tag, " +
                "p.pdf_url, p.attachment_name, p.attachment_size, p.created_at, p.updated_at, " +
                "u.name AS author_name, u.profile_photo AS author_photo, u.role AS author_role, " +
                "sp.college AS author_college, sp.course AS author_course " +
                "FROM student_posts p JOIN users u ON u.id = p.student_id " +
                "LEFT JOIN student_profiles sp ON sp.user_id = u.id WHERE p.id = ?",
                id
        );

        return Map.of("message", "Post updated successfully", "post", attachCommentsAndReplies(posts).get(0));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> deletePost(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        if (!"STUDENT".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only students can delete student posts");
        }
        int deleted = jdbcTemplate.update("DELETE FROM student_posts WHERE id = ? AND student_id = ?", id, principal.userId());
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Post not found or you do not have permission to delete it");
        }
        return Map.of("message", "Post deleted successfully", "postId", id);
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<Map<String, Object>> addComment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        String content = RowFormatter.str(body, "content");
        if (content == null || content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Comment content is required");
        }
        List<Map<String, Object>> postCheck = jdbcTemplate.queryForList("SELECT id FROM student_posts WHERE id = ?", id);
        if (postCheck.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Student post not found");
        }

        Map<String, Object> inserted = jdbcTemplate.queryForMap(
                "INSERT INTO student_post_comments (post_id, user_id, content) VALUES (?, ?, ?) RETURNING id, post_id, user_id, content, created_at",
                id, principal.userId(), content.trim()
        );
        Map<String, Object> userRow = jdbcTemplate.queryForMap("SELECT name, profile_photo, role FROM users WHERE id = ?", principal.userId());

        Map<String, Object> comment = new LinkedHashMap<>();
        comment.put("id", inserted.get("id"));
        comment.put("postId", id);
        comment.put("userId", principal.userId());
        comment.put("userName", userRow.get("name"));
        comment.put("userPhoto", userRow.get("profile_photo"));
        comment.put("userRole", userRow.get("role"));
        comment.put("content", content.trim());
        comment.put("createdAt", inserted.get("created_at"));
        comment.put("replies", List.of());

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Comment added successfully",
                "comment", comment
        ));
    }

    @DeleteMapping("/comments/{commentId}")
    public Map<String, Object> deleteComment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long commentId
    ) {
        int deleted = jdbcTemplate.update(
                "DELETE FROM student_post_comments WHERE id = ? AND user_id = ?",
                commentId, principal.userId()
        );
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Comment not found or unauthorized");
        }
        return Map.of("message", "Comment deleted successfully", "commentId", commentId);
    }

    @PostMapping({"/comments/{commentId}/replies", "/{id}/comments/{commentId}/replies"})
    public ResponseEntity<Map<String, Object>> addReply(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long commentId,
            @RequestBody Map<String, Object> body
    ) {
        String content = RowFormatter.str(body, "content");
        if (content == null || content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Reply content is required");
        }
        List<Map<String, Object>> commentCheck = jdbcTemplate.queryForList("SELECT id FROM student_post_comments WHERE id = ?", commentId);
        if (commentCheck.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Comment not found");
        }

        Map<String, Object> inserted = jdbcTemplate.queryForMap(
                "INSERT INTO student_post_replies (comment_id, user_id, content) VALUES (?, ?, ?) RETURNING id, comment_id, user_id, content, created_at",
                commentId, principal.userId(), content.trim()
        );
        Map<String, Object> userRow = jdbcTemplate.queryForMap("SELECT name, profile_photo, role FROM users WHERE id = ?", principal.userId());

        Map<String, Object> reply = new LinkedHashMap<>();
        reply.put("id", inserted.get("id"));
        reply.put("commentId", commentId);
        reply.put("userId", principal.userId());
        reply.put("userName", userRow.get("name"));
        reply.put("userPhoto", userRow.get("profile_photo"));
        reply.put("userRole", userRow.get("role"));
        reply.put("content", content.trim());
        reply.put("createdAt", inserted.get("created_at"));

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Reply added successfully",
                "reply", reply
        ));
    }

    @DeleteMapping("/replies/{replyId}")
    public Map<String, Object> deleteReply(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long replyId
    ) {
        int deleted = jdbcTemplate.update(
                "DELETE FROM student_post_replies WHERE id = ? AND user_id = ?",
                replyId, principal.userId()
        );
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Reply not found or unauthorized");
        }
        return Map.of("message", "Reply deleted successfully", "replyId", replyId);
    }

    private List<Map<String, Object>> attachCommentsAndReplies(List<Map<String, Object>> posts) {
        if (posts.isEmpty()) return List.of();
        List<Long> postIds = posts.stream().map(p -> ((Number) p.get("id")).longValue()).toList();
        String postPlaceholders = String.join(",", Collections.nCopies(postIds.size(), "?"));

        List<Map<String, Object>> comments = jdbcTemplate.queryForList(
                "SELECT c.id, c.post_id, c.user_id, c.content, c.created_at, " +
                "u.name AS user_name, u.profile_photo AS user_photo, u.role AS user_role " +
                "FROM student_post_comments c JOIN users u ON u.id = c.user_id " +
                "WHERE c.post_id IN (" + postPlaceholders + ") ORDER BY c.created_at ASC",
                postIds.toArray()
        );

        Map<Long, List<Map<String, Object>>> replyMap = new HashMap<>();
        if (!comments.isEmpty()) {
            List<Long> commentIds = comments.stream().map(c -> ((Number) c.get("id")).longValue()).toList();
            String cPlaceholders = String.join(",", Collections.nCopies(commentIds.size(), "?"));
            List<Map<String, Object>> replies = jdbcTemplate.queryForList(
                    "SELECT r.id, r.comment_id, r.user_id, r.content, r.created_at, " +
                    "u.name AS user_name, u.profile_photo AS user_photo, u.role AS user_role " +
                    "FROM student_post_replies r JOIN users u ON u.id = r.user_id " +
                    "WHERE r.comment_id IN (" + cPlaceholders + ") ORDER BY r.created_at ASC",
                    commentIds.toArray()
            );
            for (Map<String, Object> r : replies) {
                Long cid = ((Number) r.get("comment_id")).longValue();
                Map<String, Object> repOut = new LinkedHashMap<>();
                repOut.put("id", r.get("id"));
                repOut.put("commentId", cid);
                repOut.put("userId", r.get("user_id"));
                repOut.put("userName", r.get("user_name"));
                repOut.put("userPhoto", r.get("user_photo"));
                repOut.put("userRole", r.get("user_role"));
                repOut.put("content", r.get("content"));
                repOut.put("createdAt", r.get("created_at"));
                replyMap.computeIfAbsent(cid, k -> new ArrayList<>()).add(repOut);
            }
        }

        Map<Long, List<Map<String, Object>>> commentMap = new HashMap<>();
        for (Map<String, Object> c : comments) {
            Long pid = ((Number) c.get("post_id")).longValue();
            Long cid = ((Number) c.get("id")).longValue();
            Map<String, Object> cOut = new LinkedHashMap<>();
            cOut.put("id", cid);
            cOut.put("postId", pid);
            cOut.put("userId", c.get("user_id"));
            cOut.put("userName", c.get("user_name"));
            cOut.put("userPhoto", c.get("user_photo"));
            cOut.put("userRole", c.get("user_role"));
            cOut.put("content", c.get("content"));
            cOut.put("createdAt", c.get("created_at"));
            cOut.put("replies", replyMap.getOrDefault(cid, List.of()));
            commentMap.computeIfAbsent(pid, k -> new ArrayList<>()).add(cOut);
        }

        return posts.stream().map(p -> {
            Long pid = ((Number) p.get("id")).longValue();
            List<Map<String, Object>> postComments = commentMap.getOrDefault(pid, List.of());
            Map<String, Object> out = new LinkedHashMap<>(p);
            out.put("id", pid);
            out.put("studentId", p.get("student_id"));
            out.put("authorName", p.get("author_name"));
            out.put("authorPhoto", p.get("author_photo"));
            out.put("authorRole", p.get("author_role"));
            out.put("authorCollege", p.get("author_college"));
            out.put("authorCourse", p.get("author_course"));
            out.put("title", p.get("title"));
            out.put("content", p.get("content"));
            out.put("imageUrl", p.get("image_url"));
            out.put("category", p.get("category") != null ? p.get("category") : "General");
            Object pt = p.get("post_type") != null ? p.get("post_type") : "STUDY_NOTES";
            out.put("postType", pt);
            out.put("post_type", pt);
            Object tt = p.get("topic_tag") != null ? p.get("topic_tag") : "General";
            out.put("topicTag", tt);
            out.put("topic_tag", tt);
            out.put("pdfUrl", p.get("pdf_url"));
            out.put("pdf_url", p.get("pdf_url"));
            out.put("attachmentName", p.get("attachment_name"));
            out.put("attachment_name", p.get("attachment_name"));
            out.put("attachmentSize", p.get("attachment_size"));
            out.put("attachment_size", p.get("attachment_size"));
            out.put("createdAt", p.get("created_at"));
            out.put("updatedAt", p.get("updated_at"));
            out.put("commentsCount", postComments.size());
            out.put("comments", postComments);
            return out;
        }).toList();
    }
}
