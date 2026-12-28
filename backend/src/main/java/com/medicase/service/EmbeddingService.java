package com.medicase.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.medicase.util.RowFormatter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class EmbeddingService {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String geminiApiKey;

    public EmbeddingService(
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper,
            @Value("${app.gemini.api-key:}") String geminiApiKey
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
        this.geminiApiKey = geminiApiKey != null ? geminiApiKey.trim() : "";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    public String getGeminiApiKey() {
        return geminiApiKey;
    }

    public HttpClient getHttpClient() {
        return httpClient;
    }

    public double[] generateEmbedding(String text) {
        return generateEmbedding(text, "gemini-embedding-2", 768, 3);
    }

    public double[] generateEmbedding(String text, String model, int outputDimensionality, int maxRetries) {
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Input text must be a non-empty string");
        }
        if (geminiApiKey.isEmpty()) {
            throw new IllegalStateException("GEMINI_API_KEY is not defined in environment variables");
        }

        String targetModel = (model != null && !model.isBlank()) ? model : "gemini-embedding-2";
        int dims = outputDimensionality > 0 ? outputDimensionality : 768;

        int attempt = 0;
        Exception lastErr = null;

        while (attempt <= maxRetries) {
            try {
                String url = "https://generativelanguage.googleapis.com/v1beta/models/" + targetModel + ":embedContent?key=" + geminiApiKey;
                Map<String, Object> payload = Map.of(
                        "model", "models/" + targetModel,
                        "content", Map.of("parts", List.of(Map.of("text", text.trim()))),
                        "outputDimensionality", dims
                );
                String body = objectMapper.writeValueAsString(payload);

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(30))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();

                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                int status = response.statusCode();

                if (status >= 200 && status < 300) {
                    JsonNode root = objectMapper.readTree(response.body());
                    JsonNode valuesNode = root.path("embedding").path("values");
                    if (valuesNode.isArray() && valuesNode.size() == dims) {
                        double[] vec = new double[dims];
                        for (int i = 0; i < dims; i++) {
                            vec[i] = valuesNode.get(i).asDouble();
                        }
                        return vec;
                    }
                    throw new RuntimeException("Invalid embedding vector dimension returned from API (expected " + dims + ")");
                }

                if (status >= 500 && attempt < maxRetries) {
                    attempt++;
                    Thread.sleep(Math.min(1000L * (1L << attempt), 4000L));
                    continue;
                }
                throw new RuntimeException("Gemini embedContent HTTP " + status + ": " + response.body());
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                throw new RuntimeException("Embedding interrupted", ie);
            } catch (Exception ex) {
                lastErr = ex;
                if (attempt >= maxRetries) {
                    break;
                }
                attempt++;
                try {
                    Thread.sleep(Math.min(1000L * (1L << attempt), 4000L));
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }

        throw new RuntimeException("Embedding generation failed: " + (lastErr != null ? lastErr.getMessage() : "unknown"));
    }

    public String toVectorLiteral(double[] embedding) {
        if (embedding == null || embedding.length == 0) return null;
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < embedding.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(embedding[i]);
        }
        sb.append(']');
        return sb.toString();
    }

    public List<Map<String, Object>> buildCaseSectionChunks(Map<String, Object> caseData) {
        List<Map<String, Object>> sections = new ArrayList<>();
        int[] idx = {0};
        String specialty = caseData.get("specialty") != null ? caseData.get("specialty").toString() : "General";

        pushSection(sections, idx, specialty, "Title", formatSection(caseData.get("title")));
        pushSection(sections, idx, specialty, "Specialty", formatSection(caseData.get("specialty")));
        pushSection(sections, idx, specialty, "Patient Presentation", formatSection(caseData.get("patient_presentation")));
        pushSection(sections, idx, specialty, "Relevant History", formatSection(caseData.get("relevant_history")));
        pushSection(sections, idx, specialty, "Diagnosis", formatSection(caseData.get("diagnosis")));
        pushSection(sections, idx, specialty, "Key Findings", formatSection(caseData.get("key_findings")));
        pushSection(sections, idx, specialty, "Decision Points", formatSection(caseData.get("decision_points")));
        pushSection(sections, idx, specialty, "Procedure/Treatment", formatSection(caseData.get("procedure_treatment")));
        pushSection(sections, idx, specialty, "Complications", formatSection(caseData.get("complications")));
        pushSection(sections, idx, specialty, "Outcome", formatSection(caseData.get("outcome")));
        pushSection(sections, idx, specialty, "Learning Points", formatSection(caseData.get("learning_points")));
        pushSection(sections, idx, specialty, "Keywords", formatSection(caseData.get("keywords")));

        return sections;
    }

    private void pushSection(List<Map<String, Object>> sections, int[] idx, String specialty, String name, String text) {
        if (text != null && !text.isBlank()) {
            Map<String, Object> sec = new LinkedHashMap<>();
            sec.put("sectionName", name);
            sec.put("chunkIndex", idx[0]++);
            sec.put("chunkText", name.toUpperCase() + ": " + text.trim());
            sec.put("specialty", specialty);
            sections.add(sec);
        }
    }

    @SuppressWarnings("unchecked")
    public String formatSection(Object val) {
        if (val == null) return "";
        if (val instanceof List<?> list) {
            return list.stream().map(item -> {
                if (item instanceof String s) return s;
                if (item instanceof Map<?, ?> m) {
                    if (m.get("question") != null) {
                        Object extra = m.get("explanation") != null ? m.get("explanation") : m.get("clinicalRationale");
                        return m.get("question") + (extra != null ? " (Rationale: " + extra + ")" : "");
                    }
                    return RowFormatter.toJsonString(m);
                }
                return String.valueOf(item);
            }).filter(s -> !s.isBlank()).collect(Collectors.joining("; "));
        }
        if (val instanceof String s) {
            List<Object> parsed = RowFormatter.parseJsonArray(s);
            if (!parsed.isEmpty()) {
                return formatSection(parsed);
            }
            return s.trim();
        }
        return String.valueOf(val);
    }

    @Async
    public void embedAndStoreCaseAsync(Long caseId) {
        try {
            embedAndStoreCaseSections(caseId);
        } catch (Exception ex) {
            System.err.println("Case embedding generation warning: " + ex.getMessage());
        }
    }

    public void embedAndStoreCaseSections(Long caseId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM cases WHERE id = ?", caseId);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("Case with id " + caseId + " does not exist");
        }
        Map<String, Object> caseData = rows.get(0);
        List<Map<String, Object>> sectionChunks = buildCaseSectionChunks(caseData);

        jdbcTemplate.update("DELETE FROM case_chunks WHERE case_id = ?", caseId);

        for (Map<String, Object> sec : sectionChunks) {
            String chunkText = sec.get("chunkText").toString();
            String vecStr = null;
            try {
                vecStr = toVectorLiteral(generateEmbedding(chunkText));
            } catch (Exception ex) {
                System.err.println("[EmbeddingService] Section embedding note: " + ex.getMessage());
            }

            jdbcTemplate.update(
                    "INSERT INTO case_chunks (case_id, section_name, chunk_index, chunk_text, embedding, specialty, embedding_model, embedding_version) " +
                    "VALUES (?, ?, ?, ?, ?::vector, ?, 'gemini-embedding-2', 'v1')",
                    caseId, sec.get("sectionName"), sec.get("chunkIndex"), chunkText, vecStr, sec.get("specialty")
            );
        }

        try {
            String fullText = sectionChunks.stream()
                    .map(s -> s.get("chunkText").toString())
                    .collect(Collectors.joining("\n\n"));
            if (!fullText.isBlank()) {
                String parentVec = toVectorLiteral(generateEmbedding(fullText));
                jdbcTemplate.update(
                        "UPDATE cases SET embedding = ?::vector, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                        parentVec, caseId
                );
            }
        } catch (Exception ex) {
            System.err.println("[EmbeddingService] Parent case embedding note: " + ex.getMessage());
        }
    }

    @Async
    public void storeQuestionEmbeddingAsync(Long questionId, String questionText) {
        if (questionText == null || questionText.isBlank()) return;
        try {
            String vecStr = toVectorLiteral(generateEmbedding(questionText.trim()));
            jdbcTemplate.update(
                    "UPDATE questions SET embedding = ?::vector, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    vecStr, questionId
            );
        } catch (Exception ex) {
            System.err.println("Non-blocking question embedding error: " + ex.getMessage());
        }
    }
}
