package com.medicase.controller;

import com.medicase.exception.ApiException;
import com.medicase.security.JwtService;
import com.medicase.security.UserPrincipal;
import com.medicase.service.DoctorVerificationService;
import com.medicase.util.RowFormatter;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Set<String> ALLOWED_STUDENT_DOMAINS = Set.of(
            "kce.ac.in", "aiims.ac.in", "kit.ac.in", "kpr.ac.in",
            "annauniv.edu", "iitm.ac.in", "nitc.ac.in", "vit.ac.in",
            "srmist.edu.in", "bits-pilani.ac.in"
    );

    private final JdbcTemplate jdbcTemplate;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final DoctorVerificationService doctorVerificationService;

    public AuthController(
            JdbcTemplate jdbcTemplate,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            DoctorVerificationService doctorVerificationService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.doctorVerificationService = doctorVerificationService;
    }

    private boolean isValidStudentEmail(String email) {
        if (email == null || email.isBlank()) return false;
        String lower = email.trim().toLowerCase();
        return ALLOWED_STUDENT_DOMAINS.stream().anyMatch(domain -> lower.endsWith("@" + domain));
    }

    @PostMapping("/register/student")
    @Transactional
    public ResponseEntity<Map<String, Object>> registerStudent(@RequestBody Map<String, Object> body) {
        String name = RowFormatter.str(body, "name");
        String email = RowFormatter.str(body, "email");
        String password = RowFormatter.str(body, "password");
        String rollNumber = RowFormatter.str(body, "roll_number", "rollNumber");
        String college = RowFormatter.str(body, "college");
        String course = RowFormatter.str(body, "course");
        String academicYear = RowFormatter.str(body, "academic_year", "academicYear");

        if (isBlank(name) || isBlank(email) || isBlank(password) || isBlank(rollNumber) || isBlank(college)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Missing required fields: name, email, password, roll_number, and college are required");
        }

        if (!isValidStudentEmail(email)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Invalid email. Student registration requires an authorized institutional email address ending with: " +
                    "@kce.ac.in, @aiims.ac.in, @kit.ac.in, @kpr.ac.in, @annauniv.edu, @iitm.ac.in, @nitc.ac.in, @vit.ac.in, @srmist.edu.in, or @bits-pilani.ac.in");
        }

        List<Map<String, Object>> emailCheck = jdbcTemplate.queryForList("SELECT id FROM users WHERE email = ?", email);
        if (!emailCheck.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already in use");
        }

        List<Map<String, Object>> rollCheck = jdbcTemplate.queryForList(
                "SELECT id FROM student_profiles WHERE roll_number = ? AND college = ?",
                rollNumber, college
        );
        if (!rollCheck.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "A student account with this roll number already exists for this college");
        }

        try {
            String passwordHash = passwordEncoder.encode(password);
            Long userId = jdbcTemplate.queryForObject(
                    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'STUDENT') RETURNING id",
                    Long.class,
                    name, email, passwordHash
            );

            jdbcTemplate.update(
                    "INSERT INTO student_profiles (user_id, roll_number, college, course, academic_year) VALUES (?, ?, ?, ?, ?)",
                    userId, rollNumber, college, course, academicYear
            );

            String token = jwtService.generateToken(userId, "STUDENT", 2 * 60 * 60 * 1000L);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("token", token));
        } catch (DuplicateKeyException ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "";
            if (msg.contains("student_profiles_roll_number_college_key")) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "A student account with this roll number already exists for this college");
            }
            throw new ApiException(HttpStatus.CONFLICT, "Email already in use");
        }
    }

    @PostMapping("/register/doctor")
    @Transactional
    public ResponseEntity<Map<String, Object>> registerDoctor(@RequestBody Map<String, Object> body) {
        String name = RowFormatter.str(body, "name");
        String email = RowFormatter.str(body, "email");
        String password = RowFormatter.str(body, "password");
        String licenseId = RowFormatter.str(body, "license_id", "licenseId");
        String registrationAuthority = RowFormatter.str(body, "registration_authority", "registrationAuthority");
        String specialty = RowFormatter.str(body, "specialty");
        String phone = RowFormatter.str(body, "phone");
        String bio = RowFormatter.str(body, "bio");

        if (isBlank(name) || isBlank(email) || isBlank(password) || isBlank(licenseId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Missing required fields");
        }

        List<Map<String, Object>> emailCheck = jdbcTemplate.queryForList("SELECT id FROM users WHERE email = ?", email);
        if (!emailCheck.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already in use");
        }

        Map<String, Object> verification = doctorVerificationService.verifyDoctorRegistration(licenseId, name);
        boolean verified = Boolean.TRUE.equals(verification.get("verified"));
        String reason = verification.get("reason") != null ? verification.get("reason").toString() : null;

        String verificationStatus = verified ? "VERIFIED" : "PENDING";
        String verificationSource = verified
                ? "REGISTRY_DATASET"
                : ("NAME_MISMATCH".equals(reason) ? "PENDING_NAME_MISMATCH" : "PENDING_REVIEW");
        Timestamp verifiedAt = verified ? Timestamp.from(Instant.now()) : null;

        try {
            String passwordHash = passwordEncoder.encode(password);
            Long userId = jdbcTemplate.queryForObject(
                    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'DOCTOR') RETURNING id",
                    Long.class,
                    name, email, passwordHash
            );

            jdbcTemplate.update(
                    "INSERT INTO doctor_profiles (user_id, license_id, registration_authority, specialty, phone, bio, verification_status, verification_source, verified_at) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    userId, licenseId, registrationAuthority, specialty, phone, bio, verificationStatus, verificationSource, verifiedAt
            );

            String token = jwtService.generateToken(userId, "DOCTOR", 2 * 60 * 60 * 1000L);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("token", token);
            response.put("verification_status", verificationStatus);
            response.put("verification_source", verificationSource);
            response.put("automatically_verified", verified);
            response.put("message", verified
                    ? "Doctor registration verified automatically via Medical Council Registry."
                    : "Doctor registration pending review.");

            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (DuplicateKeyException ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "";
            if (msg.contains("doctor_profiles_license_id_key")) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "A doctor account with this Medical License / Registration ID already exists");
            }
            throw new ApiException(HttpStatus.CONFLICT, "Email already in use");
        }
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> body) {
        String email = RowFormatter.str(body, "email");
        String password = RowFormatter.str(body, "password");

        if (isBlank(email) || isBlank(password)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Missing email or password");
        }

        List<Map<String, Object>> users = jdbcTemplate.queryForList(
                "SELECT id, password_hash, role, status FROM users WHERE email = ?",
                email
        );

        if (users.isEmpty()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        Map<String, Object> user = users.get(0);
        if ("SUSPENDED".equals(user.get("status"))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Account suspended by administrator");
        }

        String passwordHash = user.get("password_hash") != null ? user.get("password_hash").toString() : "";
        if (!passwordEncoder.matches(password, passwordHash)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        Long userId = ((Number) user.get("id")).longValue();
        String role = user.get("role").toString();
        String token = jwtService.generateToken(userId, role, 7L * 24 * 60 * 60 * 1000L);
        Map<String, Object> combinedUser = getCombinedUser(userId);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("token", token);
        response.put("user", combinedUser);
        response.put("currentUser", combinedUser);
        return response;
    }

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal UserPrincipal principal) {
        Map<String, Object> combinedUser = getCombinedUser(principal.userId());
        if (combinedUser == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "User not found");
        }
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("user", combinedUser);
        response.put("currentUser", combinedUser);
        return response;
    }

    private Map<String, Object> getCombinedUser(Long userId) {
        List<Map<String, Object>> users = jdbcTemplate.queryForList(
                "SELECT id, name, email, role, profile_photo, status, created_at, updated_at FROM users WHERE id = ?",
                userId
        );
        if (users.isEmpty()) return null;
        Map<String, Object> user = users.get(0);
        String role = user.get("role").toString();

        Map<String, Object> profile = null;
        if ("STUDENT".equals(role)) {
            List<Map<String, Object>> profs = jdbcTemplate.queryForList("SELECT * FROM student_profiles WHERE user_id = ?", userId);
            if (!profs.isEmpty()) profile = profs.get(0);
        } else if ("DOCTOR".equals(role)) {
            List<Map<String, Object>> profs = jdbcTemplate.queryForList("SELECT * FROM doctor_profiles WHERE user_id = ?", userId);
            if (!profs.isEmpty()) profile = profs.get(0);
        }

        String defaultPhoto = RowFormatter.defaultPhotoForRole(role);
        Map<String, Object> combined = new LinkedHashMap<>();
        combined.put("id", user.get("id"));
        combined.put("name", user.get("name"));
        combined.put("email", user.get("email"));
        combined.put("role", role);
        combined.put("status", user.get("status") != null ? user.get("status") : "ACTIVE");
        combined.put("profilePhoto", user.get("profile_photo") != null ? user.get("profile_photo") : defaultPhoto);
        combined.put("createdAt", user.get("created_at"));
        combined.put("updatedAt", user.get("updated_at"));

        if (profile != null) {
            combined.put("licenseId", profile.get("license_id"));
            combined.put("license_id", profile.get("license_id"));
            combined.put("registrationAuthority", profile.get("registration_authority"));
            combined.put("registration_authority", profile.get("registration_authority"));
            combined.put("specialty", profile.get("specialty"));
            combined.put("phone", profile.get("phone"));
            combined.put("bio", profile.get("bio"));
            combined.put("verificationStatus", profile.get("verification_status"));
            combined.put("verification_status", profile.get("verification_status"));
            Object verSrc = profile.get("verification_source") != null ? profile.get("verification_source") : "ADMIN_REVIEW";
            combined.put("verificationSource", verSrc);
            combined.put("verification_source", verSrc);
            combined.put("verifiedAt", profile.get("verified_at"));
            combined.put("rollNumber", profile.get("roll_number"));
            combined.put("roll_number", profile.get("roll_number"));
            combined.put("college", profile.get("college"));
            combined.put("course", profile.get("course"));
            combined.put("year", profile.get("academic_year"));
            combined.put("academicYear", profile.get("academic_year"));
            combined.put("academic_year", profile.get("academic_year"));
        }

        return combined;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }
}
