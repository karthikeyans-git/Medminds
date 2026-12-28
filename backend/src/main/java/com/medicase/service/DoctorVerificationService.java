package com.medicase.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class DoctorVerificationService {

    private final JdbcTemplate jdbcTemplate;

    public DoctorVerificationService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public String normalizeDoctorName(String name) {
        if (name == null) return "";
        return name.trim()
                .toLowerCase()
                .replaceAll("^(dr|doctor)\\.?\\s+", "")
                .replaceAll("[^\\w\\s]", "")
                .replaceAll("\\s+", " ");
    }

    public boolean isNameMatch(String submittedName, String registryName) {
        if (submittedName == null || submittedName.isBlank() || registryName == null || registryName.isBlank()) {
            return true;
        }
        String normSubmitted = normalizeDoctorName(submittedName);
        String normRegistry = normalizeDoctorName(registryName);
        if (normSubmitted.equals(normRegistry)) {
            return true;
        }

        List<String> subTokens = Arrays.stream(normSubmitted.split(" "))
                .filter(s -> !s.isBlank())
                .toList();
        Set<String> regTokens = Arrays.stream(normRegistry.split(" "))
                .filter(s -> !s.isBlank())
                .collect(Collectors.toSet());

        if (subTokens.isEmpty() || regTokens.isEmpty()) {
            return true;
        }

        return subTokens.stream().anyMatch(regTokens::contains);
    }

    public Map<String, Object> verifyDoctorRegistration(String registrationNumber, String doctorName) {
        Map<String, Object> res = new HashMap<>();
        res.put("source", "REGISTRY_DATASET");

        if (registrationNumber == null || registrationNumber.isBlank()) {
            res.put("verified", false);
            res.put("reason", "MISSING_REGISTRATION_NUMBER");
            return res;
        }

        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT registration_number, doctor_name, medical_council, qualification, specialty, status " +
                    "FROM doctor_registry WHERE UPPER(TRIM(registration_number)) = UPPER(TRIM(?))",
                    registrationNumber.trim()
            );

            if (rows.isEmpty()) {
                res.put("verified", false);
                res.put("reason", "REGISTRATION_NOT_FOUND");
                return res;
            }

            Map<String, Object> regRecord = rows.get(0);
            String status = regRecord.get("status") != null ? regRecord.get("status").toString() : null;
            String regName = regRecord.get("doctor_name") != null ? regRecord.get("doctor_name").toString() : null;

            if (status != null && !status.equalsIgnoreCase("ACTIVE")) {
                res.put("verified", false);
                res.put("reason", "REGISTRATION_INACTIVE");
                res.put("matchedDoctor", regRecord);
                return res;
            }

            if (doctorName != null && !doctorName.isBlank() && !isNameMatch(doctorName, regName)) {
                res.put("verified", false);
                res.put("reason", "NAME_MISMATCH");
                res.put("matchedDoctor", Map.of(
                        "registration_number", regRecord.get("registration_number"),
                        "doctor_name", regName != null ? regName : "",
                        "submitted_name", doctorName
                ));
                return res;
            }

            res.put("verified", true);
            res.put("doctor", regRecord);
            return res;
        } catch (Exception ex) {
            res.put("verified", false);
            res.put("reason", "VERIFICATION_SERVICE_ERROR");
            return res;
        }
    }
}
