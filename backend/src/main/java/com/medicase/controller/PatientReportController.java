package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.UserPrincipal;
import com.medicase.service.EmbeddingService;
import com.medicase.service.PdfService;
import com.medicase.service.ReportRagService;
import com.medicase.util.RowFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/patient-reports")
public class PatientReportController {

    private final JdbcTemplate jdbcTemplate;
    private final PdfService pdfService;
    private final EmbeddingService embeddingService;
    private final ReportRagService reportRagService;

    public PatientReportController(
            JdbcTemplate jdbcTemplate,
            PdfService pdfService,
            EmbeddingService embeddingService,
            ReportRagService reportRagService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.pdfService = pdfService;
        this.embeddingService = embeddingService;
        this.reportRagService = reportRagService;
    }

    @PostMapping("/upload")
    @Transactional
    public ResponseEntity<Map<String, Object>> uploadReport(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(value = "report", required = false) MultipartFile reportFile,
            @RequestParam(value = "caseId", required = false) Long caseId,
            @RequestParam(value = "patientLabel", required = false) String patientLabel
    ) {
        if (!"DOCTOR".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only doctors can upload patient reports");
        }
        if (reportFile == null || reportFile.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PDF file is required (field name: report)");
        }
        if (reportFile.getSize() > 20L * 1024 * 1024) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "PDF file exceeds the 20 MB size limit");
        }
        String contentType = reportFile.getContentType();
        if (contentType != null && !"application/pdf".equalsIgnoreCase(contentType)) {
            throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Only PDF files are allowed");
        }
        if (caseId == null || caseId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid numeric caseId is required");
        }

        List<Map<String, Object>> caseRows = jdbcTemplate.queryForList(
                "SELECT id, doctor_id, title FROM cases WHERE id = ?", caseId
        );
        if (caseRows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Case not found");
        }
        Long caseOwner = ((Number) caseRows.get(0).get("doctor_id")).longValue();
        if (!principal.userId().equals(caseOwner)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only upload reports for your own cases");
        }

        List<String> dpRows = jdbcTemplate.queryForList(
                "SELECT verification_status FROM doctor_profiles WHERE user_id = ?",
                String.class,
                principal.userId()
        );
        if (dpRows.isEmpty() || !"VERIFIED".equals(dpRows.get(0))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only verified doctors can upload patient reports");
        }

        String label = (patientLabel != null && !patientLabel.isBlank()) ? patientLabel.trim() : "Patient";
        List<Long> existingPatients = jdbcTemplate.queryForList(
                "SELECT id FROM patients WHERE case_id = ? LIMIT 1", Long.class, caseId
        );
        Long patientId = !existingPatients.isEmpty()
                ? existingPatients.get(0)
                : jdbcTemplate.queryForObject(
                        "INSERT INTO patients (case_id, patient_label) VALUES (?, ?) RETURNING id",
                        Long.class, caseId, label
                );

        byte[] pdfBytes;
        try {
            pdfBytes = reportFile.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "PDF processing failed: " + ex.getMessage());
        }

        PdfService.ProcessedPdf processed = pdfService.processPdf(pdfBytes);
        String fileName = reportFile.getOriginalFilename() != null ? reportFile.getOriginalFilename() : "report.pdf";
        int fileSize = (int) reportFile.getSize();

        Long reportId = jdbcTemplate.queryForObject(
                "INSERT INTO patient_reports (patient_id, case_id, doctor_id, file_name, file_size_bytes, page_count, total_chunks, embedding_status) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, 'PROCESSING') RETURNING id",
                Long.class,
                patientId, caseId, principal.userId(), fileName, fileSize, processed.numPages(), processed.chunks().size()
        );

        int storedChunkCount = 0;
        int vectorEmbeddingCount = 0;

        for (PdfService.PdfChunk chunk : processed.chunks()) {
            String vecStr = null;
            try {
                vecStr = embeddingService.toVectorLiteral(
                        embeddingService.generateEmbedding(chunk.chunkText(), "gemini-embedding-2", 768, 3)
                );
                if (vecStr != null) vectorEmbeddingCount++;
            } catch (Exception ex) {
                System.err.println("[PatientReportController] Vector embedding note for chunk " + chunk.chunkIndex() + ": " + ex.getMessage());
            }

            jdbcTemplate.update(
                    "INSERT INTO report_chunks (report_id, patient_id, case_id, chunk_index, chunk_text, page_number, section_name, embedding) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?::vector)",
                    reportId, patientId, caseId, chunk.chunkIndex(), chunk.chunkText(), chunk.pageNumber(), chunk.sectionName(), vecStr
            );
            storedChunkCount++;
        }

        String finalStatus = storedChunkCount > 0 ? "COMPLETE" : "FAILED";
        jdbcTemplate.update(
                "UPDATE patient_reports SET embedding_status = ?, total_chunks = ? WHERE id = ?",
                finalStatus, storedChunkCount, reportId
        );

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", "Report uploaded and processed successfully");
        res.put("reportId", reportId);
        res.put("patientId", patientId);
        res.put("caseId", caseId);
        res.put("fileName", fileName);
        res.put("numPages", processed.numPages());
        res.put("totalChunks", processed.chunks().size());
        res.put("embeddedChunks", storedChunkCount);
        res.put("vectorChunks", vectorEmbeddingCount);
        res.put("embeddingStatus", finalStatus);
        return ResponseEntity.status(HttpStatus.CREATED).body(res);
    }

    @GetMapping("/case/{caseId}")
    public Map<String, Object> getReportsByCase(@PathVariable Long caseId) {
        if (caseId == null || caseId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid numeric caseId is required");
        }
        List<Map<String, Object>> reports = jdbcTemplate.queryForList(
                "SELECT pr.id, pr.patient_id, pr.case_id, pr.file_name, pr.file_size_bytes, pr.page_count, " +
                "pr.total_chunks, pr.embedding_status, pr.created_at, p.patient_label " +
                "FROM patient_reports pr JOIN patients p ON p.id = pr.patient_id " +
                "WHERE pr.case_id = ? ORDER BY pr.created_at DESC",
                caseId
        );
        return Map.of("reports", reports);
    }

    @PostMapping("/{reportId}/ask")
    public Map<String, Object> askReportQuestion(
            @PathVariable Long reportId,
            @RequestBody Map<String, Object> body
    ) {
        String question = RowFormatter.str(body, "question");
        if (question == null || question.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "question is required and must be a non-empty string");
        }

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, patient_id, case_id, embedding_status FROM patient_reports WHERE id = ?",
                reportId
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Report not found");
        }
        Map<String, Object> report = rows.get(0);
        if ("PENDING".equals(report.get("embedding_status"))) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Report embeddings are still being processed. Please try again shortly.");
        }

        Long patientId = ((Number) report.get("patient_id")).longValue();
        return reportRagService.answerReportQuestion(reportId, patientId, question.trim());
    }

    @DeleteMapping("/{reportId}")
    public Map<String, Object> deleteReport(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long reportId
    ) {
        if (!"DOCTOR".equals(principal.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only doctors can delete reports");
        }
        int deleted = jdbcTemplate.update(
                "DELETE FROM patient_reports WHERE id = ? AND doctor_id = ?",
                reportId, principal.userId()
        );
        if (deleted == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Report not found or you do not have permission to delete it");
        }
        return Map.of("message", "Report deleted successfully", "reportId", reportId);
    }
}
