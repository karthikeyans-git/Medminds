package com.medicase.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.text.SimpleDateFormat;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ReportRagService {

    private static final List<String> SUMMARY_KEYWORDS = List.of(
            "summarize", "summary", "complete report", "explain this report",
            "explain the report", "overview", "what does the report say",
            "what does the report contain", "what are the findings", "all findings",
            "full report", "report details", "important details from the pdf",
            "important findings", "give me the report", "tell me about the report",
            "what is in the report"
    );

    private static final Set<String> STOP_WORDS = Set.of(
            "what", "does", "the", "is", "are", "in", "on", "of", "and", "to",
            "a", "an", "show", "say", "mention", "report", "uploaded"
    );

    private final JdbcTemplate jdbcTemplate;
    private final EmbeddingService embeddingService;
    private final RetrievalService retrievalService;
    private final MedicalQueryNormalizer queryNormalizer;
    private final GroundingValidator groundingValidator;
    private final ObjectMapper objectMapper;

    public ReportRagService(
            JdbcTemplate jdbcTemplate,
            EmbeddingService embeddingService,
            RetrievalService retrievalService,
            MedicalQueryNormalizer queryNormalizer,
            GroundingValidator groundingValidator,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.embeddingService = embeddingService;
        this.retrievalService = retrievalService;
        this.queryNormalizer = queryNormalizer;
        this.groundingValidator = groundingValidator;
        this.objectMapper = objectMapper;
    }

    public boolean isBroadReportSummaryQuestion(String questionText) {
        if (questionText == null || questionText.isBlank()) return false;
        String lower = questionText.toLowerCase().trim();
        return SUMMARY_KEYWORDS.stream().anyMatch(lower::contains);
    }

    public List<Map<String, Object>> getBroadReportChunks(Long reportId, Long patientId, int limit) {
        return jdbcTemplate.queryForList(
                "SELECT rc.chunk_text, rc.page_number, rc.section_name, rc.chunk_index, rc.report_id, " +
                "pr.file_name AS report_file_name, pr.created_at AS report_date, " +
                "0.0 AS vector_distance, 1.0 AS vectorSim, 1.0 AS rerankScore " +
                "FROM report_chunks rc " +
                "JOIN patient_reports pr ON pr.id = rc.report_id " +
                "WHERE rc.report_id = ? AND rc.patient_id = ? " +
                "ORDER BY rc.page_number ASC, rc.chunk_index ASC LIMIT ?",
                reportId, patientId, limit
        );
    }

    public Map<String, Object> answerReportQuestion(Long reportId, Long patientId, String question) {
        if (reportId == null || patientId == null || question == null || question.isBlank()) {
            throw new IllegalArgumentException("reportId, patientId, and question are all required");
        }

        Map<String, Object> normalizedInfo = queryNormalizer.normalizeMedicalQuery(question.trim());
        String expandedQuery = normalizedInfo.get("expandedQuery").toString();
        String intent = normalizedInfo.get("intent").toString();
        boolean isBroadSummary = isBroadReportSummaryQuestion(question);

        List<Map<String, Object>> currentChunks;
        if (isBroadSummary) {
            currentChunks = getBroadReportChunks(reportId, patientId, 25);
        } else {
            double[] queryEmbedding = tryEmbed(expandedQuery);
            currentChunks = retrievalService.searchReportChunksHybrid(
                    queryEmbedding, expandedQuery, reportId, patientId, false, intent, 10
            );
        }

        if (!currentChunks.isEmpty()) {
            String prompt = buildReportRagPrompt(question.trim(), currentChunks, "Current Patient Report", isBroadSummary);
            GenResult gen = callGemini(prompt, currentChunks, question.trim(), isBroadSummary);
            if (!gen.text().contains("INSUFFICIENT_CONTEXT")) {
                return buildAnsweredResponse(question.trim(), currentChunks, gen, intent, "CURRENT_REPORT", "CURRENT", reportId);
            }
        }

        double[] queryEmbedding = tryEmbed(expandedQuery);
        List<Map<String, Object>> historicalChunks = retrievalService.searchReportChunksHybrid(
                queryEmbedding, expandedQuery, reportId, patientId, true, intent, 10
        );

        if (!historicalChunks.isEmpty()) {
            String prompt = buildReportRagPrompt(question.trim(), historicalChunks, "Historical Reports (Same Patient Only)", isBroadSummary);
            GenResult gen = callGemini(prompt, historicalChunks, question.trim(), isBroadSummary);
            if (!gen.text().contains("INSUFFICIENT_CONTEXT")) {
                return buildAnsweredResponse(question.trim(), historicalChunks, gen, intent, "HISTORICAL_REPORTS", "HISTORICAL", reportId);
            }
        }

        String fallbackNotice = "### Clinical Query Notice\n\nThe specific information requested is not available in the patient's current or historical medical records stored in our database.";
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", "ASK_DOCTOR");
        res.put("answer", fallbackNotice);
        res.put("analysisSource", null);
        res.put("sources", List.of());
        res.put("chunks", List.of());
        res.put("grounded", false);
        res.put("groundingScore", 0);
        res.put("escalation_required", true);
        res.put("canEscalate", true);
        res.put("isUncertain", true);
        res.put("modelUsed", null);
        res.put("question", question.trim());
        res.put("intent", intent);
        res.put("fallbackMessage", fallbackNotice);
        return res;
    }

    private Map<String, Object> buildAnsweredResponse(
            String question,
            List<Map<String, Object>> chunks,
            GenResult gen,
            String intent,
            String analysisSource,
            String sourceType,
            Long fallbackReportId
    ) {
        Map<String, Object> validation = groundingValidator.validateGrounding(gen.text(), chunks);
        List<Integer> uniquePages = chunks.stream()
                .map(c -> c.get("page_number"))
                .filter(Number.class::isInstance)
                .map(n -> ((Number) n).intValue())
                .distinct()
                .sorted()
                .toList();

        Map<String, Object> topChunk = chunks.get(0);
        String reportName = topChunk.get("report_file_name") != null
                ? topChunk.get("report_file_name").toString()
                : ("HISTORICAL".equals(sourceType) ? "Historical Medical Report" : "Patient Medical Report");
        Object topReportId = topChunk.get("report_id") != null ? topChunk.get("report_id") : fallbackReportId;
        Object topSim = topChunk.get("vectorSim") != null ? topChunk.get("vectorSim") : 1.0;

        List<Map<String, Object>> sources = new ArrayList<>();
        for (Integer page : uniquePages) {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("reportId", topReportId);
            s.put("reportName", reportName);
            s.put("sourceType", sourceType);
            s.put("page", page);
            s.put("section", null);
            s.put("similarity", topSim);
            sources.add(s);
        }

        List<Map<String, Object>> chunkSummaries = chunks.stream().map(c -> {
            Map<String, Object> cm = new LinkedHashMap<>();
            cm.put("pageNumber", c.get("page_number"));
            cm.put("sectionName", c.get("section_name"));
            if ("HISTORICAL".equals(sourceType)) {
                cm.put("reportId", c.get("report_id"));
                cm.put("reportFileName", c.get("report_file_name"));
                cm.put("reportDate", c.get("report_date"));
            }
            Object d = c.get("distance") != null ? c.get("distance") : c.get("vector_distance");
            cm.put("distance", d instanceof Number n ? n.doubleValue() : 0.0);
            cm.put("rerankScore", c.get("rerankScore") != null ? c.get("rerankScore") : 1.0);
            return cm;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", "ANSWERED");
        res.put("answer", validation.get("sanitizedAnswer"));
        res.put("analysisSource", analysisSource);
        res.put("sources", sources);
        res.put("chunks", chunkSummaries);
        res.put("grounded", validation.get("isGrounded"));
        res.put("groundingScore", validation.get("groundingScore"));
        res.put("violations", validation.get("violations"));
        res.put("intent", intent);
        res.put("isUncertain", false);
        res.put("canEscalate", false);
        res.put("escalation_required", false);
        res.put("modelUsed", gen.modelUsed());
        res.put("question", question);
        return res;
    }

    private double[] tryEmbed(String text) {
        try {
            return embeddingService.generateEmbedding(text, "gemini-embedding-2", 768, 3);
        } catch (Exception ex) {
            System.err.println("[ReportRagService] Embedding API unavailable, using FTS lexical search fallback: " + ex.getMessage());
            return null;
        }
    }

    private String buildContextString(List<Map<String, Object>> chunks, String contextLabel) {
        Map<String, List<Map<String, Object>>> fileMap = new LinkedHashMap<>();
        for (Map<String, Object> c : chunks) {
            String fn = c.get("report_file_name") != null ? c.get("report_file_name").toString() : "Uploaded PDF Report";
            fileMap.computeIfAbsent(fn, k -> new ArrayList<>()).add(c);
        }

        List<String> blocks = new ArrayList<>();
        for (Map.Entry<String, List<Map<String, Object>>> entry : fileMap.entrySet()) {
            blocks.add("DOCUMENT: " + entry.getKey());
            int idx = 1;
            for (Map<String, Object> c : entry.getValue()) {
                String pageInfo = c.get("page_number") != null ? " [Page " + c.get("page_number") + "]" : "";
                String secInfo = c.get("section_name") != null ? " [Section: " + c.get("section_name") + "]" : "";
                blocks.add("--- CHUNK " + (idx++) + pageInfo + secInfo + " ---\n" + c.get("chunk_text"));
            }
        }
        return "CONTEXT SOURCE: " + contextLabel + "\n\n" + String.join("\n\n", blocks);
    }

    public String buildReportRagPrompt(String question, List<Map<String, Object>> chunks, String contextLabel, boolean isBroadSummary) {
        String contextStr = buildContextString(chunks, contextLabel);
        Map<String, Object> topChunk = chunks.get(0);
        String reportName = topChunk.get("report_file_name") != null ? topChunk.get("report_file_name").toString() : "Uploaded PDF Report";

        String reportDateStr = "Not specified in the uploaded report";
        if (topChunk.get("report_date") instanceof Date dt) {
            reportDateStr = new SimpleDateFormat("MMM d, yyyy", Locale.US).format(dt);
        }

        List<String> pagesList = chunks.stream()
                .map(c -> c.get("page_number"))
                .filter(Number.class::isInstance)
                .map(n -> String.valueOf(((Number) n).intValue()))
                .distinct()
                .toList();
        String pagesStr = pagesList.isEmpty() ? "1" : "Pages " + String.join(", ", pagesList);

        if (isBroadSummary) {
            return "SYSTEM INSTRUCTIONS:\n" +
                    "You are the MediCase AI Assistant, an educational clinical learning companion.\n\n" +
                    "STRICT GROUNDING AND SAFETY DIRECTIVES:\n" +
                    "1. PRIMARY SOURCE: You MUST answer strictly using ONLY the medical report context provided below.\n" +
                    "2. ABSOLUTELY NO FAKE DOCTOR PERSONA: NEVER claim personal medical credentials, doctor status, or personal clinical experience.\n" +
                    "3. OBJECTIVE THIRD-PERSON VOICE: Always speak as an educational AI assistant.\n" +
                    "4. NO HALLUCINATION: Do NOT invent patient demographics, diagnoses, symptoms, test results, lab values, medications, dates, or clinical decisions not in the report.\n" +
                    "5. DIAGNOSIS GROUNDING: If the report does not explicitly state a diagnosis, state clearly: \"The uploaded report does not explicitly state a diagnosis.\"\n" +
                    "6. MISSING INFORMATION: If information for any section is not present in the context, explicitly write: \"Not specified in the uploaded report.\"\n" +
                    "7. PRESERVE NUMERICAL VALUES: Preserve lab results, ECG findings, units, dates, and measurements EXACTLY as written in the report.\n\n" +
                    contextStr + "\n\n" +
                    "STUDENT QUESTION:\n\"" + question + "\"\n\n" +
                    "REQUIRED RESPONSE FORMAT:\n" +
                    "Generate a detailed, structured summary in Markdown using this EXACT heading structure:\n\n" +
                    "# Patient Report Summary\n\n" +
                    "## 1. Report Information\n- **Report Name:** " + reportName + "\n- **Date:** " + reportDateStr + "\n- **Pages Analyzed:** " + pagesStr + "\n\n" +
                    "## 2. Patient Information\n## 3. Clinical Presentation\n## 4. Investigations\n## 5. Findings\n" +
                    "## 6. Important Measurements / Values\n## 7. Diagnosis / Impression\n## 8. Treatment / Procedure\n" +
                    "## 9. Recommendations / Follow-up\n## 10. Key Takeaways\n## 11. Source References\n- " + reportName + " — " + pagesStr;
        }

        return "SYSTEM INSTRUCTIONS:\n" +
                "You are the MediCase AI Assistant, an educational clinical learning companion.\n\n" +
                "STRICT GROUNDING AND SAFETY DIRECTIVES:\n" +
                "1. PRIMARY SOURCE: You MUST answer strictly using ONLY the medical report context provided below.\n" +
                "2. ABSOLUTELY NO FAKE DOCTOR PERSONA: NEVER claim personal medical credentials, doctor status, or personal clinical experience.\n" +
                "3. OBJECTIVE THIRD-PERSON VOICE: Always speak as an educational AI assistant.\n" +
                "4. NO HALLUCINATION: Do NOT invent patient demographics, diagnoses, symptoms, test results, lab values, medications, dates, or clinical decisions.\n" +
                "5. MISSING INFORMATION: If the requested information is not specified in the uploaded report, state explicitly: \"This information is not specified in the uploaded report.\"\n" +
                "6. PRESERVE NUMERICAL VALUES: Preserve lab results, ECG findings, units, dates, and measurements EXACTLY as written in the report.\n\n" +
                contextStr + "\n\n" +
                "STUDENT QUESTION:\n\"" + question + "\"\n\n" +
                "REQUIRED RESPONSE FORMAT:\n" +
                "Provide a clear, detailed, structured Markdown response with page citations and end with a ## Source References section citing " + reportName + ".";
    }

    private record GenResult(String text, String modelUsed) {}

    private GenResult callGemini(String prompt, List<Map<String, Object>> chunks, String question, boolean isBroadSummary) {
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
        return new GenResult(synthesizeStructuredReportAnswer(question, chunks, isBroadSummary), "grounded-context-synthesis");
    }

    private String synthesizeStructuredReportAnswer(String question, List<Map<String, Object>> chunks, boolean isBroadSummary) {
        if (chunks == null || chunks.isEmpty()) return "INSUFFICIENT_CONTEXT";

        Map<String, Object> topChunk = chunks.get(0);
        String reportName = topChunk.get("report_file_name") != null ? topChunk.get("report_file_name").toString() : "Uploaded PDF Report";
        List<String> pagesList = chunks.stream()
                .map(c -> c.get("page_number"))
                .filter(Number.class::isInstance)
                .map(n -> String.valueOf(((Number) n).intValue()))
                .distinct()
                .toList();
        String pagesStr = pagesList.isEmpty() ? "1" : "Pages " + String.join(", ", pagesList);

        StringBuilder fullTextBuilder = new StringBuilder();
        for (Map<String, Object> c : chunks) {
            fullTextBuilder.append(c.get("chunk_text")).append("\n\n");
        }
        String fullText = fullTextBuilder.toString();
        String qLower = question.toLowerCase();

        if (qLower.contains("who is the patient") || qLower.contains("patient name") || qLower.contains("patient identity")) {
            Matcher m = Pattern.compile("patient(?:'s)?\\s+(?:name|identity)?\\s*[:\\-]\\s*([A-Za-z\\s]+)", Pattern.CASE_INSENSITIVE).matcher(fullText);
            if (!m.find()) {
                return "## Patient Identity\n\nThe uploaded report does not specify the patient's identity or full name.\n\n## Source References\n- " + reportName + " — " + pagesStr;
            }
        }

        if (isBroadSummary) {
            String[] rawSentences = fullText.replaceAll("\\r?\\n+", " ").split("(?<=[.?!])\\s+");
            List<String> findings = new ArrayList<>();
            for (String s : rawSentences) {
                String t = s.trim();
                if (t.length() > 15) findings.add("- " + t);
                if (findings.size() >= 8) break;
            }
            String body = findings.isEmpty() ? "Not specified in the uploaded report." : String.join("\n", findings);
            return "# Patient Report Summary\n\n## 1. Report Information\n- **Report Name:** " + reportName +
                    "\n- **Pages Analyzed:** " + pagesStr + "\n\n## 5. Findings\n" + body +
                    "\n\n## 11. Source References\n- " + reportName + " — " + pagesStr;
        }

        String[] rawSentences = fullText.replaceAll("\\r?\\n+", " ").split("(?<=[.?!])\\s+");
        String[] words = qLower.replaceAll("[^a-z0-9\\s]", " ").split("\\s+");
        List<String> keywords = new ArrayList<>();
        for (String w : words) {
            if (w.length() > 2 && !STOP_WORDS.contains(w)) keywords.add(w);
        }

        Set<String> matches = new LinkedHashSet<>();
        for (String sent : rawSentences) {
            String trimmed = sent.trim();
            if (trimmed.length() <= 15) continue;
            String sLow = trimmed.toLowerCase();
            if (keywords.stream().anyMatch(sLow::contains)) {
                matches.add(trimmed);
            }
        }

        if (matches.isEmpty()) {
            return "This information is not specified in the uploaded report.\n\n## Source References\n- " + reportName + " — " + pagesStr;
        }

        StringBuilder out = new StringBuilder("## Findings\n\n");
        int i = 1;
        for (String m : matches) {
            out.append(i).append(". **Finding ").append(i).append("**\n   - ").append(m).append("\n\n");
            if (++i > 6) break;
        }
        out.append("## Source References\n- ").append(reportName).append(" — ").append(pagesStr);
        return out.toString();
    }
}
