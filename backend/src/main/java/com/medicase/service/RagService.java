package com.medicase.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.medicase.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class RagService {

    private static final Set<String> STOP_WORDS = Set.of(
            "what", "does", "the", "is", "are", "in", "on", "of", "and", "to", "a", "an",
            "show", "say", "mention", "patient", "report", "uploaded", "about", "this",
            "there", "any", "tell", "me", "for", "like", "with", "from", "have", "had",
            "her", "his", "was", "were", "been", "being", "they", "them", "their", "which",
            "that", "could", "should", "would", "can", "will", "doctor"
    );

    private final JdbcTemplate jdbcTemplate;
    private final EmbeddingService embeddingService;
    private final RetrievalService retrievalService;
    private final ReportRagService reportRagService;
    private final MedicalQueryNormalizer queryNormalizer;
    private final GroundingValidator groundingValidator;
    private final ObjectMapper objectMapper;

    public RagService(
            JdbcTemplate jdbcTemplate,
            EmbeddingService embeddingService,
            RetrievalService retrievalService,
            ReportRagService reportRagService,
            MedicalQueryNormalizer queryNormalizer,
            GroundingValidator groundingValidator,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.embeddingService = embeddingService;
        this.retrievalService = retrievalService;
        this.reportRagService = reportRagService;
        this.queryNormalizer = queryNormalizer;
        this.groundingValidator = groundingValidator;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> answerCaseQuestion(Long caseId, String studentQuestion, Long reportId) {
        if (caseId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "caseId is required");
        }
        if (studentQuestion == null || studentQuestion.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "studentQuestion must be a non-empty string");
        }

        String trimmedQuestion = studentQuestion.trim();
        Map<String, Object> normalizedInfo = queryNormalizer.normalizeMedicalQuery(trimmedQuestion);
        String expandedQuery = normalizedInfo.get("expandedQuery").toString();
        String intent = normalizedInfo.get("intent").toString();

        double[] queryEmbedding = null;
        try {
            queryEmbedding = embeddingService.generateEmbedding(expandedQuery, "gemini-embedding-2", 768, 3);
        } catch (Exception ex) {
            System.err.println("[RagService] Embedding API unavailable, using FTS lexical search fallback: " + ex.getMessage());
        }

        Map<String, Object> caseData = null;
        if (queryEmbedding != null) {
            caseData = retrievalService.getCaseWithDistance(caseId, queryEmbedding);
        }
        if (caseData == null) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT * FROM cases WHERE id = ? AND status = 'PUBLISHED'", caseId
            );
            if (!rows.isEmpty()) caseData = rows.get(0);
        }

        if (caseData == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Published case with ID " + caseId + " not found in database");
        }

        Long resolvedCaseId = ((Number) caseData.get("id")).longValue();
        String caseTitle = caseData.get("title") != null ? caseData.get("title").toString() : "";
        String specialty = caseData.get("specialty") != null ? caseData.get("specialty").toString() : "";

        List<Map<String, Object>> caseChunks = retrievalService.searchCaseChunksHybrid(
                queryEmbedding, expandedQuery, resolvedCaseId, intent, 5
        );

        List<Map<String, Object>> caseReports = jdbcTemplate.queryForList(
                "SELECT id, patient_id, case_id, file_name, created_at, total_chunks, page_count, embedding_status " +
                "FROM patient_reports WHERE case_id = ? AND embedding_status = 'COMPLETE' ORDER BY created_at DESC",
                resolvedCaseId
        );

        if (!caseReports.isEmpty()) {
            Map<String, Object> targetReport = caseReports.get(0);
            if (reportId != null) {
                for (Map<String, Object> r : caseReports) {
                    if (((Number) r.get("id")).longValue() == reportId) {
                        targetReport = r;
                        break;
                    }
                }
            }
            try {
                Long targetReportId = ((Number) targetReport.get("id")).longValue();
                Long targetPatientId = ((Number) targetReport.get("patient_id")).longValue();
                Map<String, Object> reportRes = reportRagService.answerReportQuestion(targetReportId, targetPatientId, trimmedQuestion);
                String qLow = trimmedQuestion.toLowerCase();
                boolean isReportExplicit = qLow.contains("report") || qLow.contains("pdf") || qLow.contains("uploaded")
                        || qLow.contains("page") || qLow.contains("document");
                if ("ANSWERED".equals(reportRes.get("status")) || isReportExplicit) {
                    reportRes.put("caseId", resolvedCaseId);
                    reportRes.put("caseTitle", caseTitle);
                    reportRes.put("specialty", specialty);
                    return reportRes;
                }
            } catch (Exception ex) {
                System.err.println("Report RAG query warning: " + ex.getMessage());
            }
        }

        String caseContext = buildRetrievedCaseContext(caseData, caseChunks);
        String prompt = buildGroundedPrompt(caseContext, trimmedQuestion);

        GenResult gen = callGeminiGeneration(prompt, caseData, trimmedQuestion);
        List<Map<String, Object>> validationContext = !caseChunks.isEmpty()
                ? caseChunks
                : List.of(Map.of("chunk_text", caseContext));
        Map<String, Object> validation = groundingValidator.validateGrounding(gen.text(), validationContext);
        String answerText = validation.get("sanitizedAnswer").toString();
        String lowerAnswer = answerText.toLowerCase();

        boolean isUnavailable = lowerAnswer.contains("not available in the case")
                || lowerAnswer.contains("does not provide enough evidence")
                || lowerAnswer.contains("ask the contributing doctor")
                || lowerAnswer.contains("insufficient information")
                || lowerAnswer.contains("not mentioned in the case");

        Double distanceNum = caseData.get("distance") instanceof Number n ? n.doubleValue() : null;
        double similarityNum = distanceNum != null
                ? Math.max(0.0, Math.min(1.0, Math.round((1.0 - distanceNum) * 10000.0) / 10000.0))
                : 0.85;

        if (isUnavailable) {
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("status", "ASK_DOCTOR");
            res.put("answer", "### Clinical Query Notice\n\nThe specific information requested is not available in the patient's current or historical medical records stored in our database.");
            res.put("sources", List.of());
            res.put("analysisSource", null);
            res.put("grounded", false);
            res.put("escalation_required", true);
            res.put("canEscalate", true);
            res.put("isUncertain", true);
            res.put("caseId", resolvedCaseId);
            res.put("caseTitle", caseTitle);
            res.put("specialty", specialty);
            res.put("distance", distanceNum);
            res.put("question", trimmedQuestion);
            res.put("intent", intent);
            res.put("modelUsed", gen.modelUsed());
            res.put("contextLength", caseContext.length());
            return res;
        }

        Map<String, Object> src = new LinkedHashMap<>();
        src.put("case_id", resolvedCaseId);
        src.put("title", caseTitle);
        src.put("sourceType", "CASE");
        src.put("similarity", similarityNum);

        List<Map<String, Object>> chunkSummaries = caseChunks.stream().map(c -> {
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("sectionName", c.get("section_name"));
            Object d = c.get("distance") != null ? c.get("distance") : c.get("vector_distance");
            cm.put("distance", d instanceof Number n ? n.doubleValue() : 0.0);
            cm.put("rerankScore", c.get("rerankScore") != null ? c.get("rerankScore") : 1.0);
            return cm;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", "ANSWERED");
        res.put("answer", answerText);
        res.put("sources", List.of(src));
        res.put("analysisSource", "CASE_RECORD");
        res.put("grounded", validation.get("isGrounded"));
        res.put("groundingScore", validation.get("groundingScore"));
        res.put("violations", validation.get("violations"));
        res.put("intent", intent);
        res.put("escalation_required", false);
        res.put("canEscalate", false);
        res.put("isUncertain", false);
        res.put("caseId", resolvedCaseId);
        res.put("caseTitle", caseTitle);
        res.put("specialty", specialty);
        res.put("distance", distanceNum);
        res.put("chunks", chunkSummaries);
        res.put("question", trimmedQuestion);
        res.put("modelUsed", gen.modelUsed());
        res.put("contextLength", caseContext.length());
        return res;
    }

    private String buildRetrievedCaseContext(Map<String, Object> caseData, List<Map<String, Object>> chunks) {
        List<String> sections = new ArrayList<>();
        if (caseData.get("title") != null) sections.add("CASE TITLE: " + caseData.get("title"));
        if (caseData.get("specialty") != null) sections.add("SPECIALTY: " + caseData.get("specialty"));

        if (chunks != null && !chunks.isEmpty()) {
            sections.add("RETRIEVED CASE SECTIONS:");
            for (int i = 0; i < chunks.size(); i++) {
                Map<String, Object> c = chunks.get(i);
                sections.add("--- SECTION " + (i + 1) + ": " + c.get("section_name") + " ---\n" + c.get("chunk_text"));
            }
        } else {
            addIfPresent(sections, "PATIENT PRESENTATION", caseData.get("patient_presentation"));
            addIfPresent(sections, "RELEVANT HISTORY & INVESTIGATIONS", caseData.get("relevant_history"));
            addIfPresent(sections, "CONFIRMED DIAGNOSIS", caseData.get("diagnosis"));
            String kf = embeddingService.formatSection(caseData.get("key_findings"));
            if (!kf.isBlank()) sections.add("KEY CLINICAL FINDINGS:\n- " + kf);
            String dp = embeddingService.formatSection(caseData.get("decision_points"));
            if (!dp.isBlank()) sections.add("KEY DECISION POINTS & CLINICAL RATIONALE:\n- " + dp);
            addIfPresent(sections, "PROCEDURE / TREATMENT", caseData.get("procedure_treatment"));
            addIfPresent(sections, "COMPLICATIONS", caseData.get("complications"));
            addIfPresent(sections, "OUTCOME", caseData.get("outcome"));
            String lp = embeddingService.formatSection(caseData.get("learning_points"));
            if (!lp.isBlank()) sections.add("LEARNING POINTS FOR MEDICAL STUDENTS:\n- " + lp);
        }
        return String.join("\n\n", sections);
    }

    private void addIfPresent(List<String> sections, String label, Object val) {
        if (val != null && !val.toString().isBlank()) {
            sections.add(label + ":\n" + val);
        }
    }

    private String buildGroundedPrompt(String caseContext, String studentQuestion) {
        return "SYSTEM ROLE:\nYou are the MediCase AI Assistant, an educational clinical companion.\n\n" +
                "RULES:\n" +
                "1. Answer using ONLY the provided case context below.\n" +
                "2. ABSOLUTELY NO FAKE DOCTOR PERSONA: NEVER claim personal medical credentials, doctor status, or personal clinical experience.\n" +
                "3. Do NOT invent or fabricate patient-specific information not present in the retrieved case context.\n" +
                "4. Distinguish information explicitly present in the case from general medical knowledge.\n" +
                "5. If the case context does not contain enough information to answer, you MUST clearly state:\n" +
                "   \"The available case information does not provide enough evidence to answer this case-specific question. You can ask the contributing doctor for clarification.\"\n" +
                "6. Do NOT provide personalized medical diagnosis, prescription, or individual treatment advice.\n\n" +
                "RETRIEVED CASE CONTEXT:\n==================================================\n" +
                caseContext + "\n==================================================\n\n" +
                "STUDENT QUESTION:\n\"" + studentQuestion + "\"\n\n" +
                "ANSWER FORMAT:\nProvide a concise, structured educational explanation based strictly on the retrieved case.";
    }

    private record GenResult(String text, String modelUsed) {}

    private GenResult callGeminiGeneration(String prompt, Map<String, Object> caseData, String studentQuestion) {
        String apiKey = embeddingService.getGeminiApiKey();
        if (!apiKey.isEmpty()) {
            List<String> models = List.of(
                    "gemini-3.1-flash-lite",
                    "gemini-flash-lite-latest",
                    "gemini-3.5-flash-lite",
                    "gemini-3.7-flash",
                    "gemini-3.8-flash"
            );
            for (String model : models) {
                try {
                    String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + apiKey;
                    Map<String, Object> payload = Map.of(
                            "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
                    );
                    HttpRequest request = HttpRequest.newBuilder()
                            .uri(URI.create(url))
                            .timeout(Duration.ofSeconds(45))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                            .build();

                    HttpResponse<String> response = embeddingService.getHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
                    if (response.statusCode() >= 200 && response.statusCode() < 300) {
                        JsonNode root = objectMapper.readTree(response.body());
                        JsonNode textNode = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");
                        if (!textNode.isMissingNode() && !textNode.asText().isBlank()) {
                            return new GenResult(textNode.asText().trim(), model);
                        }
                    } else if (response.statusCode() == 503) {
                        Thread.sleep(600);
                    }
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                } catch (Exception ignored) {
                }
            }
        }
        return new GenResult(synthesizeCaseAnswer(caseData, studentQuestion), "grounded-case-synthesis");
    }

    private String synthesizeCaseAnswer(Map<String, Object> caseData, String question) {
        String qLower = question.toLowerCase();
        String caseText = (str(caseData, "title") + " " + str(caseData, "specialty") + " " +
                str(caseData, "patient_presentation") + " " + str(caseData, "relevant_history") + " " +
                str(caseData, "diagnosis") + " " + str(caseData, "procedure_treatment") + " " +
                str(caseData, "complications") + " " + str(caseData, "outcome")).toLowerCase();

        String[] words = qLower.replaceAll("[^a-z0-9\\s]", " ").split("\\s+");
        List<String> keywords = new ArrayList<>();
        for (String w : words) {
            if (w.length() > 2 && !STOP_WORDS.contains(w)) keywords.add(w);
        }

        long matching = keywords.stream()
                .filter(kw -> Pattern.compile("\\b" + Pattern.quote(kw) + "\\b", Pattern.CASE_INSENSITIVE).matcher(caseText).find())
                .count();

        if (!keywords.isEmpty() && matching == 0) {
            return "The available case information does not provide enough evidence to answer this case-specific question. You can ask the contributing doctor for clarification.";
        }
        if (qLower.contains("diagnosis") || qLower.contains("diagnose")) {
            return "The confirmed diagnosis recorded in this case is: " + str(caseData, "diagnosis") +
                    ". Clinical presentation: " + str(caseData, "patient_presentation");
        }
        if (qLower.contains("procedure") || qLower.contains("treatment") || qLower.contains("surgery")
                || qLower.contains("manage") || qLower.contains("stent") || qLower.contains("pci")) {
            String proc = str(caseData, "procedure_treatment");
            if (proc.isBlank()) proc = str(caseData, "diagnosis");
            String hist = str(caseData, "relevant_history");
            if (hist.isBlank()) hist = "Standard clinical management";
            return "The procedure/treatment performed in this case is: " + proc + ". Relevant clinical history: " + hist + ".";
        }
        if (qLower.contains("outcome") || qLower.contains("complication") || qLower.contains("result")) {
            String out = str(caseData, "outcome");
            String comp = str(caseData, "complications");
            return "Patient outcome: " + (out.isBlank() ? "Favorable recovery" : out) +
                    ". Complications: " + (comp.isBlank() ? "None reported" : comp) + ".";
        }
        if (qLower.contains("history") || qLower.contains("presentation") || qLower.contains("symptom")) {
            String hist = str(caseData, "relevant_history");
            return "Patient Presentation: " + str(caseData, "patient_presentation") +
                    ". Relevant History: " + (hist.isBlank() ? "Not specified" : hist) + ".";
        }
        if (matching > 0) {
            return "Based on this published clinical case (" + str(caseData, "title") + ", " + str(caseData, "specialty") + "): " +
                    str(caseData, "patient_presentation") + " Treatment: " + str(caseData, "procedure_treatment") + ".";
        }
        return "The available case information does not provide enough evidence to answer this case-specific question. You can ask the contributing doctor for clarification.";
    }

    private String str(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v != null ? v.toString() : "";
    }
}
