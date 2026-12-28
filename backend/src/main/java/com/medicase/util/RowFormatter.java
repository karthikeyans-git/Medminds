package com.medicase.util;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class RowFormatter {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String DEFAULT_DOCTOR_PHOTO = "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80";
    private static final String DEFAULT_ADMIN_PHOTO = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80";
    private static final String DEFAULT_STUDENT_PHOTO = "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80";

    private RowFormatter() {}

    public static String defaultPhotoForRole(String role) {
        if ("DOCTOR".equals(role)) return DEFAULT_DOCTOR_PHOTO;
        if ("ADMIN".equals(role)) return DEFAULT_ADMIN_PHOTO;
        return DEFAULT_STUDENT_PHOTO;
    }

    public static List<Object> parseJsonArray(Object val) {
        if (val == null) return List.of();
        if (val instanceof List<?> list) {
            return new ArrayList<>(list);
        }
        if (val instanceof String str && !str.isBlank()) {
            try {
                return MAPPER.readValue(str, new TypeReference<>() {});
            } catch (Exception ignored) {
                return List.of();
            }
        }
        return List.of();
    }

    public static String toJsonString(Object val) {
        if (val == null) return null;
        if (val instanceof String s) return s;
        try {
            return MAPPER.writeValueAsString(val);
        } catch (Exception e) {
            return "[]";
        }
    }

    public static Map<String, Object> formatCaseRow(Map<String, Object> row) {
        if (row == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(row);

        List<Object> keyFindings = parseJsonArray(row.get("key_findings"));
        List<Object> decisionPoints = parseJsonArray(row.get("decision_points"));
        List<Object> learningPoints = parseJsonArray(row.get("learning_points"));
        List<Object> keywords = parseJsonArray(row.get("keywords"));

        Object doctorName = row.get("doctor_name") != null ? row.get("doctor_name") : "Dr. Arun Kumar";
        Object doctorPhoto = row.get("doctor_photo") != null ? row.get("doctor_photo") : DEFAULT_DOCTOR_PHOTO;
        Object doctorSpecialty = row.get("doctor_specialty") != null ? row.get("doctor_specialty") : row.get("specialty");
        Object doctorVerificationStatus = row.get("doctor_verification_status") != null ? row.get("doctor_verification_status") : "VERIFIED";

        out.put("id", row.get("id"));
        out.put("doctorId", row.get("doctor_id"));
        out.put("doctor_id", row.get("doctor_id"));
        out.put("title", row.get("title"));
        out.put("specialty", row.get("specialty"));
        out.put("patientPresentation", row.get("patient_presentation"));
        out.put("patient_presentation", row.get("patient_presentation"));
        out.put("relevantHistory", row.get("relevant_history"));
        out.put("relevant_history", row.get("relevant_history"));
        out.put("diagnosis", row.get("diagnosis"));
        out.put("keyFindings", keyFindings);
        out.put("key_findings", keyFindings);
        out.put("decisionPoints", decisionPoints);
        out.put("decision_points", decisionPoints);
        out.put("procedureTreatment", row.get("procedure_treatment"));
        out.put("procedure_treatment", row.get("procedure_treatment"));
        out.put("complications", row.get("complications"));
        out.put("outcome", row.get("outcome"));
        out.put("learningPoints", learningPoints);
        out.put("learning_points", learningPoints);
        out.put("keywords", keywords);
        out.put("status", row.get("status"));
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        out.put("updatedAt", row.get("updated_at"));
        out.put("updated_at", row.get("updated_at"));
        out.put("publishedAt", row.get("published_at"));
        out.put("published_at", row.get("published_at"));
        out.put("doctorName", doctorName);
        out.put("doctor_name", doctorName);
        out.put("doctorPhoto", doctorPhoto);
        out.put("doctor_photo", doctorPhoto);
        out.put("doctorSpecialty", doctorSpecialty);
        out.put("doctor_specialty", doctorSpecialty);
        out.put("doctorVerificationStatus", doctorVerificationStatus);
        out.put("doctor_verification_status", doctorVerificationStatus);
        out.put("viewsCount", row.get("views_count") != null ? row.get("views_count") : 142);
        out.put("likesCount", row.get("likes_count") != null ? row.get("likes_count") : 38);

        return out;
    }

    public static Map<String, Object> formatUserRow(Map<String, Object> row) {
        if (row == null) return null;
        String role = row.get("role") != null ? row.get("role").toString() : "STUDENT";
        String photo = row.get("profile_photo") != null ? row.get("profile_photo").toString() : defaultPhotoForRole(role);

        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("id", row.get("id"));
        out.put("name", row.get("name"));
        out.put("email", row.get("email"));
        out.put("role", role);
        out.put("status", row.get("status") != null ? row.get("status") : "ACTIVE");
        out.put("profilePhoto", photo);
        out.put("profile_photo", photo);
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        out.put("licenseId", row.get("license_id"));
        out.put("license_id", row.get("license_id"));
        out.put("registrationAuthority", row.get("registration_authority"));
        out.put("registration_authority", row.get("registration_authority"));
        out.put("specialty", row.get("doctor_specialty"));
        out.put("phone", row.get("phone"));
        out.put("bio", row.get("bio"));
        Object verStatus = row.get("verification_status") != null
                ? row.get("verification_status")
                : ("DOCTOR".equals(role) ? "PENDING" : null);
        out.put("verificationStatus", verStatus);
        out.put("verification_status", verStatus);
        out.put("verifiedAt", row.get("verified_at"));
        out.put("verified_at", row.get("verified_at"));
        out.put("rollNumber", row.get("roll_number"));
        out.put("roll_number", row.get("roll_number"));
        out.put("college", row.get("college"));
        out.put("course", row.get("course"));
        out.put("year", row.get("academic_year"));
        out.put("academicYear", row.get("academic_year"));
        out.put("academic_year", row.get("academic_year"));
        return out;
    }

    public static Map<String, Object> formatNotification(Map<String, Object> row) {
        if (row == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("id", row.get("id"));
        out.put("userId", row.get("user_id"));
        out.put("user_id", row.get("user_id"));
        out.put("type", row.get("type"));
        out.put("title", row.get("title"));
        out.put("message", row.get("message"));
        out.put("relatedId", row.get("related_id"));
        out.put("related_id", row.get("related_id"));
        out.put("read", row.get("is_read"));
        out.put("isRead", row.get("is_read"));
        out.put("is_read", row.get("is_read"));
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        return out;
    }

    public static Map<String, Object> formatMessage(Map<String, Object> row) {
        if (row == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("id", row.get("id"));
        out.put("conversationId", row.get("conversation_id"));
        out.put("conversation_id", row.get("conversation_id"));
        out.put("senderId", row.get("sender_id"));
        out.put("sender_id", row.get("sender_id"));
        out.put("senderName", row.get("sender_name") != null ? row.get("sender_name") : "User");
        out.put("sender_name", row.get("sender_name") != null ? row.get("sender_name") : "User");
        out.put("senderRole", row.get("sender_role") != null ? row.get("sender_role") : "STUDENT");
        out.put("sender_role", row.get("sender_role") != null ? row.get("sender_role") : "STUDENT");
        out.put("receiverId", row.get("receiver_id"));
        out.put("receiver_id", row.get("receiver_id"));
        out.put("content", row.get("content"));
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        out.put("read", row.get("read_at") != null);
        return out;
    }

    public static Map<String, Object> formatReport(Map<String, Object> row) {
        if (row == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("id", row.get("id"));
        out.put("reporterId", row.get("reporter_id"));
        out.put("reporter_id", row.get("reporter_id"));
        out.put("reporterName", row.get("reporter_name") != null ? row.get("reporter_name") : "User");
        out.put("reporter_name", row.get("reporter_name") != null ? row.get("reporter_name") : "User");
        out.put("reportedUserId", row.get("reported_user_id"));
        out.put("reported_user_id", row.get("reported_user_id"));
        out.put("caseId", row.get("case_id"));
        out.put("case_id", row.get("case_id"));
        out.put("commentId", row.get("comment_id"));
        out.put("comment_id", row.get("comment_id"));
        out.put("reason", row.get("reason"));
        out.put("description", row.get("description"));
        out.put("status", row.get("status"));
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        out.put("resolvedAt", row.get("resolved_at"));
        out.put("resolved_at", row.get("resolved_at"));
        return out;
    }

    public static Map<String, Object> formatQuestionRow(Map<String, Object> row) {
        if (row == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("id", row.get("id"));
        out.put("caseId", row.get("case_id"));
        out.put("case_id", row.get("case_id"));
        out.put("caseTitle", row.get("case_title") != null ? row.get("case_title") : "Clinical Case");
        out.put("case_title", row.get("case_title") != null ? row.get("case_title") : "Clinical Case");
        out.put("studentId", row.get("student_id"));
        out.put("student_id", row.get("student_id"));
        out.put("studentName", row.get("student_name") != null ? row.get("student_name") : "Medical Student");
        out.put("student_name", row.get("student_name") != null ? row.get("student_name") : "Medical Student");
        out.put("studentCollege", row.get("student_college") != null ? row.get("student_college") : "Medical College");
        out.put("student_college", row.get("student_college") != null ? row.get("student_college") : "Medical College");
        out.put("doctorId", row.get("doctor_id"));
        out.put("doctor_id", row.get("doctor_id"));
        out.put("doctorName", row.get("doctor_name") != null ? row.get("doctor_name") : "Attending Physician");
        out.put("doctor_name", row.get("doctor_name") != null ? row.get("doctor_name") : "Attending Physician");
        out.put("question", row.get("question"));
        out.put("status", row.get("status"));
        out.put("doctorAnswer", row.get("doctor_answer"));
        out.put("doctor_answer", row.get("doctor_answer"));
        out.put("answeredAt", row.get("answered_at"));
        out.put("answered_at", row.get("answered_at"));
        out.put("createdAt", row.get("created_at"));
        out.put("created_at", row.get("created_at"));
        out.put("updatedAt", row.get("updated_at"));
        out.put("updated_at", row.get("updated_at"));
        return out;
    }

    public static String str(Map<String, Object> body, String... keys) {
        if (body == null) return null;
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null) {
                return v.toString();
            }
        }
        return null;
    }

    public static Long toLong(Object val) {
        if (val == null) return null;
        if (val instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(val.toString().trim());
        } catch (Exception e) {
            return null;
        }
    }
}
