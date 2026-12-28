package com.medicase.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GroundingValidator {

    private static final List<Pattern> FORBIDDEN_PERSONA_PATTERNS = List.of(
            Pattern.compile("in my \\d+ years", Pattern.CASE_INSENSITIVE),
            Pattern.compile("as a (?:cardiovascular|thoracic|general|board-certified|practicing)?\\s*(?:surgeon|doctor|physician|clinician|cardiologist)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("based upon my knowledge and experience as", Pattern.CASE_INSENSITIVE),
            Pattern.compile("in my clinical practice", Pattern.CASE_INSENSITIVE),
            Pattern.compile("i am a doctor", Pattern.CASE_INSENSITIVE),
            Pattern.compile("i am a surgeon", Pattern.CASE_INSENSITIVE),
            Pattern.compile("my patient", Pattern.CASE_INSENSITIVE),
            Pattern.compile("my diagnosis for this patient is", Pattern.CASE_INSENSITIVE)
    );

    private static final Set<String> HARMLESS_NUMBERS = Set.of("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11");
    private static final Pattern NUMBER_PATTERN = Pattern.compile("\\b\\d+(?:\\.\\d+)?(?:\\s*(?:x|by|/|-|–)\\s*\\d+(?:\\.\\d+)?)*\\b", Pattern.CASE_INSENSITIVE);

    public List<String> extractNumbersAndValues(String text) {
        if (text == null || text.isBlank()) return List.of();
        Set<String> set = new LinkedHashSet<>();
        Matcher m = NUMBER_PATTERN.matcher(text);
        while (m.find()) {
            set.add(m.group().trim().toLowerCase());
        }
        return new ArrayList<>(set);
    }

    public String sanitizePersonaClaims(String answerText) {
        String cleaned = answerText;
        for (Pattern p : FORBIDDEN_PERSONA_PATTERNS) {
            cleaned = p.matcher(cleaned).replaceAll("Based on the provided medical context");
        }
        cleaned = cleaned.replaceFirst("^(?i)As an? [^,]+,\\s*", "Based on the uploaded document, ");
        return cleaned;
    }

    public Map<String, Object> validateGrounding(String answerText, List<Map<String, Object>> contextChunks) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (answerText == null || answerText.isBlank()) {
            result.put("isGrounded", false);
            result.put("sanitizedAnswer", "");
            result.put("groundingScore", 0.0);
            result.put("violations", List.of("Empty answer text"));
            result.put("unsupportedNumbers", List.of());
            result.put("attribution", List.of());
            return result;
        }

        List<String> violations = new ArrayList<>();
        String sanitized = sanitizePersonaClaims(answerText);

        if (!sanitized.equals(answerText)) {
            violations.add("Doctor persona claim detected and sanitized");
        }

        StringBuilder ctxBuilder = new StringBuilder();
        if (contextChunks != null) {
            for (Map<String, Object> c : contextChunks) {
                Object ct = c.get("chunk_text") != null ? c.get("chunk_text") : c.get("content");
                if (ct != null) {
                    ctxBuilder.append(ct).append("\n\n");
                }
            }
        }
        String contextText = ctxBuilder.toString().toLowerCase();

        List<String> answerNumbers = extractNumbersAndValues(sanitized);
        List<String> unsupportedNumbers = new ArrayList<>();

        for (String num : answerNumbers) {
            if (HARMLESS_NUMBERS.contains(num)) continue;
            if (!contextText.contains(num)) {
                String[] parts = num.split("[\\s*x/\\-]+");
                boolean allPartsFound = true;
                for (String part : parts) {
                    if (!part.isBlank() && !contextText.contains(part)) {
                        allPartsFound = false;
                        break;
                    }
                }
                if (!allPartsFound) {
                    unsupportedNumbers.add(num);
                }
            }
        }

        if (!unsupportedNumbers.isEmpty()) {
            violations.add("Answer contains numerical values not found in context: " + String.join(", ", unsupportedNumbers));
        }

        double score = 1.0;
        if (!sanitized.equals(answerText)) score -= 0.3;
        if (!unsupportedNumbers.isEmpty()) score -= 0.1 * unsupportedNumbers.size();
        score = Math.max(0.0, Math.min(1.0, score));

        boolean isGrounded = violations.isEmpty() || (score >= 0.7 && unsupportedNumbers.isEmpty());

        result.put("isGrounded", isGrounded);
        result.put("sanitizedAnswer", sanitized);
        result.put("groundingScore", Math.round(score * 100.0) / 100.0);
        result.put("violations", violations);
        result.put("unsupportedNumbers", unsupportedNumbers);
        result.put("attribution", List.of());
        return result;
    }
}
