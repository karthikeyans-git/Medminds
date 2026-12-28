package com.medicase.service;

import com.medicase.exception.ApiException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class PdfService {

    private static final int DEFAULT_CHUNK_SIZE = 400;
    private static final int DEFAULT_CHUNK_OVERLAP = 60;
    private static final Pattern NUMBERED_HEADING = Pattern.compile("^(\\d+\\.\\s+[A-Za-z0-9\\s,&'\\-/]+)");
    private static final List<String> COMMON_SECTIONS = List.of(
            "LABORATORY RESULTS", "INVESTIGATIONS", "VITAL SIGNS", "CLINICAL HISTORY",
            "PATIENT DEMOGRAPHICS", "IMPRESSION", "DIAGNOSIS", "RECOMMENDATIONS",
            "PHYSICAL EXAMINATION", "MEDICATIONS", "SUMMARY", "ECG FINDINGS",
            "IMAGING REPORT", "CHEST X-RAY", "CT SCAN", "LABORATORY", "PLAN"
    );

    public record PageText(int pageNumber, String text) {}
    public record PdfChunk(int chunkIndex, String chunkText, int pageNumber, String sectionName) {}
    public record ProcessedPdf(int numPages, int totalCharacters, List<PdfChunk> chunks) {}

    public String cleanPdfText(String rawText) {
        if (rawText == null || rawText.isBlank()) return "";
        return rawText
                .replace("\r\n", "\n")
                .replace("\r", "\n")
                .replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]", " ")
                .replaceAll("[\\u00A0\\u1680\\u180E\\u2000-\\u200B\\u202F\\u205F\\u3000]", " ")
                .replaceAll("[ \\t]+", " ")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }

    public String detectSection(String line) {
        if (line == null) return null;
        String trimmed = line.trim();
        if (trimmed.isEmpty()) return null;

        Matcher m = NUMBERED_HEADING.matcher(trimmed);
        if (m.find() && m.group(1).length() < 90) {
            return m.group(1).replaceAll(":$", "").trim();
        }

        String upper = trimmed.toUpperCase();
        for (String sec : COMMON_SECTIONS) {
            if (upper.contains(sec)) {
                return sec;
            }
        }

        if (trimmed.length() < 70 && (trimmed.equals(upper) || trimmed.endsWith(":"))) {
            return trimmed.replaceAll(":$", "").trim();
        }
        return null;
    }

    public List<PdfChunk> chunkPages(List<PageText> pages) {
        List<PdfChunk> chunks = new ArrayList<>();
        int chunkIndex = 0;
        String currentSection = null;

        for (PageText page : pages) {
            String cleaned = cleanPdfText(page.text());
            if (cleaned.isEmpty()) continue;

            String[] paragraphs = cleaned.split("\\n\\n+");
            List<String> wordBuffer = new ArrayList<>();

            for (String para : paragraphs) {
                String trimmed = para.trim();
                if (trimmed.isEmpty()) continue;

                String firstLine = trimmed.split("\\n")[0].trim();
                String detected = detectSection(firstLine);
                if (detected != null) {
                    currentSection = detected;
                }

                String[] words = trimmed.split("\\s+");
                for (String word : words) {
                    if (word.isEmpty()) continue;
                    wordBuffer.add(word);
                    if (wordBuffer.size() >= DEFAULT_CHUNK_SIZE) {
                        String text = String.join(" ", wordBuffer).trim();
                        if (text.length() >= 20) {
                            chunks.add(new PdfChunk(chunkIndex++, text, page.pageNumber(), currentSection));
                        }
                        int start = Math.max(0, wordBuffer.size() - DEFAULT_CHUNK_OVERLAP);
                        wordBuffer = new ArrayList<>(wordBuffer.subList(start, wordBuffer.size()));
                    }
                }
            }

            if (!wordBuffer.isEmpty()) {
                String text = String.join(" ", wordBuffer).trim();
                if (text.length() >= 20) {
                    chunks.add(new PdfChunk(chunkIndex++, text, page.pageNumber(), currentSection));
                }
            }
        }

        return chunks;
    }

    public ProcessedPdf processPdf(byte[] pdfBytes) {
        if (pdfBytes == null || pdfBytes.length == 0) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "PDF processing failed: Invalid PDF buffer provided");
        }

        try (PDDocument document = Loader.loadPDF(pdfBytes)) {
            int numPages = document.getNumberOfPages();
            PDFTextStripper stripper = new PDFTextStripper();

            List<PageText> pages = new ArrayList<>();
            StringBuilder fullRaw = new StringBuilder();

            for (int p = 1; p <= numPages; p++) {
                stripper.setStartPage(p);
                stripper.setEndPage(p);
                String pageText = stripper.getText(document);
                pages.add(new PageText(p, pageText));
                fullRaw.append(pageText).append("\n");
            }

            String cleanedAll = cleanPdfText(fullRaw.toString());
            if (cleanedAll.replaceAll("[^a-zA-Z0-9]", "").length() < 40) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "PDF processing failed: Text extraction was insufficient; OCR is required.");
            }

            List<PdfChunk> chunks = chunkPages(pages);
            if (chunks.isEmpty()) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "PDF processing failed: PDF text could not be split into valid chunks");
            }

            return new ProcessedPdf(numPages, cleanedAll.length(), chunks);
        } catch (ApiException ae) {
            throw ae;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "PDF processing failed: " + ex.getMessage());
        }
    }
}
