package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.service.EmbeddingService;
import com.medicase.service.MedicalQueryNormalizer;
import com.medicase.service.RagService;
import com.medicase.service.RetrievalService;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final RagService ragService;
    private final EmbeddingService embeddingService;
    private final RetrievalService retrievalService;
    private final MedicalQueryNormalizer queryNormalizer;

    public AiController(
            RagService ragService,
            EmbeddingService embeddingService,
            RetrievalService retrievalService,
            MedicalQueryNormalizer queryNormalizer
    ) {
        this.ragService = ragService;
        this.embeddingService = embeddingService;
        this.retrievalService = retrievalService;
        this.queryNormalizer = queryNormalizer;
    }

    @PostMapping("/rag")
    public Map<String, Object> rag(@RequestBody Map<String, Object> body) {
        String question = RowFormatter.str(body, "question");
        Long caseId = RowFormatter.toLong(body.get("caseId"));
        Long reportId = RowFormatter.toLong(body.get("reportId"));

        if (question == null || question.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "question is required and must be a non-empty string");
        }
        if (caseId == null || caseId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid numeric caseId is required");
        }

        return ragService.answerCaseQuestion(caseId, question.trim(), reportId);
    }

    @PostMapping("/debug-rag")
    public Map<String, Object> debugRag(@RequestBody Map<String, Object> body) {
        String question = RowFormatter.str(body, "question");
        Long caseId = RowFormatter.toLong(body.get("caseId"));
        Long reportId = RowFormatter.toLong(body.get("reportId"));

        if (question == null || question.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "question is required");
        }
        if (caseId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "caseId is required");
        }

        Map<String, Object> normalizedInfo = queryNormalizer.normalizeMedicalQuery(question.trim());
        Map<String, Object> ragResult = ragService.answerCaseQuestion(caseId, question.trim(), reportId);

        Map<String, Object> queryUnderstanding = new LinkedHashMap<>();
        queryUnderstanding.put("rawQuestion", question.trim());
        queryUnderstanding.put("expandedQuery", normalizedInfo.get("expandedQuery"));
        queryUnderstanding.put("intent", normalizedInfo.get("intent"));
        queryUnderstanding.put("extractedTerms", normalizedInfo.get("synonyms"));

        return Map.of(
                "debug", true,
                "queryUnderstanding", queryUnderstanding,
                "ragResult", ragResult
        );
    }

    @PostMapping("/embed")
    public Map<String, Object> embed(@RequestBody Map<String, Object> body) {
        String text = RowFormatter.str(body, "text");
        if (text == null || text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "text is required");
        }
        Long dimsLong = RowFormatter.toLong(body.get("outputDimensionality"));
        int dims = dimsLong != null ? dimsLong.intValue() : 768;

        double[] vec = embeddingService.generateEmbedding(text.trim(), "gemini-embedding-2", dims, 3);
        List<Double> values = new ArrayList<>(vec.length);
        for (double v : vec) values.add(v);

        return Map.of("dimensions", vec.length, "values", values);
    }

    @PostMapping("/search")
    public Map<String, Object> search(@RequestBody Map<String, Object> body) {
        String query = RowFormatter.str(body, "query");
        if (query == null || query.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "query is required");
        }
        Long caseId = RowFormatter.toLong(body.get("caseId"));
        String specialty = RowFormatter.str(body, "specialty");
        Long limitLong = RowFormatter.toLong(body.get("limit"));
        int limit = limitLong != null ? limitLong.intValue() : 5;

        double[] vec = embeddingService.generateEmbedding(query.trim());
        List<Map<String, Object>> results = retrievalService.searchSimilarCases(vec, caseId, specialty, limit, false);
        return Map.of("results", results);
    }

    @PostMapping("/case-distance/{caseId}")
    public Map<String, Object> caseDistance(
            @PathVariable Long caseId,
            @RequestBody Map<String, Object> body
    ) {
        String query = RowFormatter.str(body, "query");
        if (query == null || query.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "query is required");
        }
        double[] vec = embeddingService.generateEmbedding(query.trim());
        Map<String, Object> caseData = retrievalService.getCaseWithDistance(caseId, vec);
        if (caseData == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }
        return Map.of("case", caseData);
    }
}
