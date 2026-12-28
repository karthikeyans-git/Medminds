package com.medicase.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class MedicalQueryNormalizer {

    private static final Map<String, List<String>> MEDICAL_SYNONYMS = Map.ofEntries(
            Map.entry("bp", List.of("blood pressure", "systolic blood pressure", "diastolic blood pressure", "sbp", "dbp", "vital signs", "mmhg")),
            Map.entry("bp rate", List.of("blood pressure", "systolic blood pressure", "diastolic blood pressure", "sbp", "dbp", "vital signs", "mmhg")),
            Map.entry("blood pressure", List.of("bp", "systolic", "diastolic", "sbp", "dbp", "vital signs", "mmhg")),
            Map.entry("hr", List.of("heart rate", "pulse", "bpm", "rhythm", "vital signs")),
            Map.entry("heart rate", List.of("hr", "pulse", "bpm", "rhythm", "vital signs")),
            Map.entry("spo2", List.of("oxygen saturation", "o2 saturation", "saO2", "pulse oximetry", "vital signs")),
            Map.entry("oxygen saturation", List.of("spo2", "o2 sat", "saO2", "pulse oximetry")),
            Map.entry("ecg", List.of("ekg", "electrocardiogram", "rhythm", "sinus rhythm", "st segment", "qt interval")),
            Map.entry("ekg", List.of("ecg", "electrocardiogram", "rhythm", "sinus rhythm", "st segment")),
            Map.entry("hb", List.of("hgb", "hemoglobin", "cbc", "anemia", "g/dl")),
            Map.entry("hemoglobin", List.of("hb", "hgb", "cbc", "g/dl")),
            Map.entry("wbc", List.of("white blood cell", "leukocyte", "cbc")),
            Map.entry("ct", List.of("computed tomography", "ct scan", "imaging", "scan")),
            Map.entry("mri", List.of("magnetic resonance imaging", "imaging", "scan")),
            Map.entry("x-ray", List.of("xray", "radiograph", "chest x-ray", "cxr")),
            Map.entry("cxr", List.of("chest x-ray", "radiograph", "x-ray")),
            Map.entry("aaa", List.of("abdominal aortic aneurysm", "aneurysm", "infrarenal")),
            Map.entry("mi", List.of("myocardial infarction", "heart attack", "st elevation", "stemi", "nstemi")),
            Map.entry("tpa", List.of("alteplase", "thrombolytic", "tissue plasminogen activator")),
            Map.entry("pci", List.of("percutaneous coronary intervention", "angioplasty", "stent"))
    );

    public List<String> classifyQuery(String question) {
        String q = question.toLowerCase();
        List<String> categories = new ArrayList<>();

        if (Pattern.compile("\\b(bp|blood pressure|sbp|dbp|hr|heart rate|temp|temperature|spo2|hb|hemoglobin|wbc|bmi|height|weight|dosage|dose|mg|mmhg|cm|g/dl|bpm)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("numerical");
            categories.add("exact_fact");
        }
        if (Pattern.compile("\\b(medication|medications|drug|drugs|prescribed|dose|dosage|pill|tablet|statin|aspirin|tpa|antibiotic)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("medication");
        }
        if (Pattern.compile("\\b(lab|labs|laboratory|test|tests|cbc|electrolyte|troponin|d-dimer|hemoglobin|wbc|blood)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("laboratory");
        }
        if (Pattern.compile("\\b(ecg|ekg|ct|mri|x-ray|xray|ultrasound|imaging|scan|radiograph)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("imaging");
        }
        if (Pattern.compile("\\b(diagnosis|diagnose|diagnosed|impression|condition)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("diagnosis");
        }
        if (Pattern.compile("\\b(treatment|procedure|surgery|managed|management|operation|intervention|repaired)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("treatment");
        }
        if (Pattern.compile("\\b(previous|prior|history|changed|change|comparison|compare|longitudinal|trend|over time|last report|earlier)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("longitudinal");
            categories.add("comparison");
        }
        if (Pattern.compile("\\b(summarize|summary|overview|all findings|complete report|explain report|details)\\b", Pattern.CASE_INSENSITIVE).matcher(q).find()) {
            categories.add("summary");
        }
        if (categories.isEmpty()) {
            categories.add("general_clinical");
        }
        return categories;
    }

    public Map<String, Object> normalizeMedicalQuery(String question) {
        if (question == null || question.isBlank()) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("originalQuery", "");
            empty.put("expandedQuery", "");
            empty.put("intent", "general_clinical");
            empty.put("synonyms", List.of());
            empty.put("isNumerical", false);
            return empty;
        }

        String originalQuery = question.trim();
        String qLower = originalQuery.toLowerCase();
        List<String> categories = classifyQuery(qLower);
        boolean isNumerical = categories.contains("numerical");

        Set<String> termsSet = new LinkedHashSet<>();
        termsSet.add(qLower);

        for (Map.Entry<String, List<String>> entry : MEDICAL_SYNONYMS.entrySet()) {
            Pattern p = Pattern.compile("\\b" + Pattern.quote(entry.getKey()) + "\\b", Pattern.CASE_INSENSITIVE);
            if (p.matcher(qLower).find()) {
                termsSet.addAll(entry.getValue());
            }
        }

        List<String> expandedTerms = new ArrayList<>(termsSet);
        String normalizedQuery = String.join(" ", expandedTerms);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("originalQuery", originalQuery);
        res.put("expandedQuery", normalizedQuery);
        res.put("intent", categories.get(0));
        res.put("synonyms", expandedTerms);
        res.put("isNumerical", isNumerical);
        return res;
    }
}
