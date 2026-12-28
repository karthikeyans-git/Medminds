package com.medicase.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class RetrievalService {

    private static final Pattern NUM_UNIT_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?(?:/\\d+)?)\\s*([a-zA-Z%]+)?");

    private final JdbcTemplate jdbcTemplate;
    private final EmbeddingService embeddingService;

    public RetrievalService(JdbcTemplate jdbcTemplate, EmbeddingService embeddingService) {
        this.jdbcTemplate = jdbcTemplate;
        this.embeddingService = embeddingService;
    }

    public List<String> extractNumberValues(String text) {
        if (text == null || text.isBlank()) return List.of();
        List<String> values = new ArrayList<>();
        Matcher m = NUM_UNIT_PATTERN.matcher(text);
        while (m.find()) {
            values.add(m.group(1));
        }
        return values;
    }

    public List<Map<String, Object>> rerankChunks(List<Map<String, Object>> chunks, String queryText, String intent) {
        if (chunks == null || chunks.isEmpty()) return List.of();

        List<String> queryNums = extractNumberValues(queryText);
        String targetIntent = intent != null ? intent : "general";

        List<Map<String, Object>> scored = new ArrayList<>();
        for (Map<String, Object> chunk : chunks) {
            String textLower = chunk.get("chunk_text") != null ? chunk.get("chunk_text").toString().toLowerCase() : "";
            String secLower = chunk.get("section_name") != null ? chunk.get("section_name").toString().toLowerCase() : "";

            double distance = 0.5;
            Object distObj = chunk.get("vector_distance") != null ? chunk.get("vector_distance") : chunk.get("distance");
            if (distObj instanceof Number n) {
                distance = n.doubleValue();
            }
            double vectorSim = Math.max(0.0, Math.min(1.0, 1.0 - distance));

            double ftsRank = 0.0;
            Object ftsObj = chunk.get("fts_rank");
            if (ftsObj instanceof Number n) {
                ftsRank = n.doubleValue();
            }

            double score = (0.65 * vectorSim) + (0.35 * Math.min(1.0, ftsRank * 2.0));

            for (String qn : queryNums) {
                if (textLower.contains(qn)) {
                    score += 0.15;
                    break;
                }
            }

            if ("diagnosis".equals(targetIntent) && (secLower.contains("diagnosis") || secLower.contains("impression"))) {
                score += 0.10;
            } else if ("laboratory".equals(targetIntent) && (secLower.contains("lab") || secLower.contains("investigation") || secLower.contains("blood"))) {
                score += 0.10;
            } else if ("imaging".equals(targetIntent) && (secLower.contains("ct") || secLower.contains("x-ray") || secLower.contains("ultrasound") || secLower.contains("imaging"))) {
                score += 0.10;
            } else if ("medication".equals(targetIntent) && (secLower.contains("treatment") || secLower.contains("medication") || secLower.contains("rx"))) {
                score += 0.10;
            }

            Map<String, Object> out = new LinkedHashMap<>(chunk);
            out.put("distance", distance);
            out.put("vectorSim", Math.round(vectorSim * 10000.0) / 10000.0);
            out.put("ftsRank", Math.round(ftsRank * 10000.0) / 10000.0);
            out.put("rerankScore", Math.round(score * 10000.0) / 10000.0);
            scored.add(out);
        }

        scored.sort((a, b) -> Double.compare(
                ((Number) b.get("rerankScore")).doubleValue(),
                ((Number) a.get("rerankScore")).doubleValue()
        ));
        return scored;
    }

    public List<Map<String, Object>> searchReportChunksHybrid(
            double[] queryEmbedding,
            String queryText,
            Long reportId,
            Long patientId,
            boolean isHistorical,
            String intent,
            int limit
    ) {
        if (patientId == null) {
            throw new IllegalArgumentException("patientId is required for patient-isolated report chunk retrieval");
        }

        String vectorStr = embeddingService.toVectorLiteral(queryEmbedding);
        List<Object> params = new ArrayList<>();
        List<String> whereClauses = new ArrayList<>();
        whereClauses.add("rc.patient_id = ?");
        params.add(patientId);

        if (isHistorical) {
            if (reportId != null) {
                whereClauses.add("rc.report_id != ?");
                params.add(reportId);
            }
        } else if (reportId != null) {
            whereClauses.add("rc.report_id = ?");
            params.add(reportId);
        }

        String vectorSelect = "0.5 AS vector_distance";
        String vectorOrderBy = "";
        if (vectorStr != null) {
            vectorSelect = "(rc.embedding <=> ?::vector) AS vector_distance";
            vectorOrderBy = "rc.embedding <=> ?::vector ASC, ";
        }

        String ftsSelect = "0.0 AS fts_rank";
        String cleanQuery = queryText != null ? queryText.replaceAll("[^a-zA-Z0-9\\s]", " ").trim() : "";

        // Build final params in SQL placeholder order:
        // SELECT (vectorSelect, ftsSelect) -> WHERE -> ORDER BY (vectorOrderBy) -> LIMIT
        List<Object> orderedParams = new ArrayList<>();
        if (vectorStr != null) orderedParams.add(vectorStr);
        if (!cleanQuery.isEmpty()) {
            ftsSelect = "ts_rank_cd(rc.fts_tokens, websearch_to_tsquery('english', ?)) AS fts_rank";
            orderedParams.add(cleanQuery);
        }
        orderedParams.addAll(params);
        if (vectorStr != null) orderedParams.add(vectorStr);
        orderedParams.add(limit * 2);

        String sql = "SELECT rc.id, rc.chunk_text, rc.page_number, rc.section_name, rc.chunk_index, rc.report_id, " +
                "pr.file_name AS report_file_name, pr.created_at AS report_date, " +
                vectorSelect + ", " + ftsSelect + " " +
                "FROM report_chunks rc " +
                "JOIN patient_reports pr ON pr.id = rc.report_id " +
                "WHERE " + String.join(" AND ", whereClauses) + " " +
                "ORDER BY " + vectorOrderBy + "rc.page_number ASC, rc.chunk_index ASC " +
                "LIMIT ?";

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, orderedParams.toArray());
        List<Map<String, Object>> reranked = rerankChunks(rows, queryText, intent);
        return reranked.subList(0, Math.min(limit, reranked.size()));
    }

    public List<Map<String, Object>> searchCaseChunksHybrid(
            double[] queryEmbedding,
            String queryText,
            Long caseId,
            String intent,
            int limit
    ) {
        String vectorStr = embeddingService.toVectorLiteral(queryEmbedding);
        List<Object> whereParams = new ArrayList<>();
        List<String> whereClauses = new ArrayList<>();
        whereClauses.add("c.status = 'PUBLISHED'");

        if (caseId != null) {
            whereClauses.add("cc.case_id = ?");
            whereParams.add(caseId);
        }

        String vectorSelect = "0.5 AS vector_distance";
        String vectorOrderBy = "";
        if (vectorStr != null) {
            vectorSelect = "(cc.embedding <=> ?::vector) AS vector_distance";
            vectorOrderBy = "cc.embedding <=> ?::vector ASC, ";
        }

        String ftsSelect = "0.0 AS fts_rank";
        String cleanQuery = queryText != null ? queryText.replaceAll("[^a-zA-Z0-9\\s]", " ").trim() : "";

        List<Object> orderedParams = new ArrayList<>();
        if (vectorStr != null) orderedParams.add(vectorStr);
        if (!cleanQuery.isEmpty()) {
            ftsSelect = "ts_rank_cd(cc.fts_tokens, websearch_to_tsquery('english', ?)) AS fts_rank";
            orderedParams.add(cleanQuery);
        }
        orderedParams.addAll(whereParams);
        if (vectorStr != null) orderedParams.add(vectorStr);
        orderedParams.add(limit * 2);

        String sql = "SELECT cc.id, cc.case_id, cc.section_name, cc.chunk_index, cc.chunk_text, cc.specialty, " +
                "c.title AS case_title, " + vectorSelect + ", " + ftsSelect + " " +
                "FROM case_chunks cc " +
                "JOIN cases c ON c.id = cc.case_id " +
                "WHERE " + String.join(" AND ", whereClauses) + " " +
                "ORDER BY " + vectorOrderBy + "cc.chunk_index ASC " +
                "LIMIT ?";

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(sql, orderedParams.toArray());
        List<Map<String, Object>> reranked = rerankChunks(rows, queryText, intent);
        return reranked.subList(0, Math.min(limit, reranked.size()));
    }

    public List<Map<String, Object>> searchSimilarCases(
            double[] queryEmbedding,
            Long caseId,
            String specialty,
            int limit,
            boolean strictCaseOnly
    ) {
        String vectorStr = embeddingService.toVectorLiteral(queryEmbedding);
        if (vectorStr == null) {
            throw new IllegalArgumentException("queryEmbedding must be a non-empty array of numbers");
        }

        List<String> whereClauses = new ArrayList<>();
        whereClauses.add("status = 'PUBLISHED'");
        whereClauses.add("embedding IS NOT NULL");

        List<Object> params = new ArrayList<>();
        params.add(vectorStr);

        if (caseId != null && strictCaseOnly) {
            whereClauses.add("id = ?");
            params.add(caseId);
        }
        if (specialty != null && !specialty.isBlank() && !"All".equals(specialty)) {
            whereClauses.add("specialty = ?");
            params.add(specialty);
        }

        String orderBy = "embedding <=> ?::vector ASC";
        if (caseId != null && !strictCaseOnly) {
            orderBy = "(CASE WHEN id = ? THEN 0 ELSE 1 END), embedding <=> ?::vector ASC";
            params.add(caseId);
            params.add(vectorStr);
        } else {
            params.add(vectorStr);
        }

        params.add(limit);

        String sql = "SELECT id, title, specialty, patient_presentation, relevant_history, diagnosis, " +
                "key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, " +
                "ROUND((embedding <=> ?::vector)::numeric, 6) AS distance " +
                "FROM cases WHERE " + String.join(" AND ", whereClauses) + " " +
                "ORDER BY " + orderBy + " LIMIT ?";

        return jdbcTemplate.queryForList(sql, params.toArray());
    }

    public Map<String, Object> getCaseWithDistance(Long caseId, double[] queryEmbedding) {
        String vectorStr = embeddingService.toVectorLiteral(queryEmbedding);
        if (caseId == null || vectorStr == null) return null;

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, title, specialty, patient_presentation, relevant_history, diagnosis, " +
                "key_findings, decision_points, procedure_treatment, complications, outcome, learning_points, " +
                "ROUND((embedding <=> ?::vector)::numeric, 6) AS distance " +
                "FROM cases WHERE id = ? AND status = 'PUBLISHED'",
                vectorStr, caseId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }
}
