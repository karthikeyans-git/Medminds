// backend/src/services/doctorVerificationService.js
const pool = require('../config/db');

/**
 * Normalizes a doctor name string for fuzzy/robust comparison.
 * Removes honorifics (Dr., Doctor, etc.), punctuation, extra whitespace, and converts to lowercase.
 */
function normalizeDoctorName(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .trim()
    .toLowerCase()
    .replace(/^(dr|doctor)\.?\s+/i, '')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Checks whether the submitted doctor name reasonably matches the registry record name.
 */
function isNameMatch(submittedName, registryName) {
  if (!submittedName || !registryName) return true; // If no name provided to compare, fall back to reg ID match
  const normSubmitted = normalizeDoctorName(submittedName);
  const normRegistry = normalizeDoctorName(registryName);

  if (normSubmitted === normRegistry) return true;

  // Word token containment check
  const subTokens = normSubmitted.split(' ').filter(Boolean);
  const regTokens = normRegistry.split(' ').filter(Boolean);

  if (subTokens.length === 0 || regTokens.length === 0) return true;

  // Check if main name words overlap (e.g. "Arun Kumar" vs "Arun")
  const overlap = subTokens.filter(token => regTokens.includes(token));
  return overlap.length > 0;
}

/**
 * Verifies a doctor's registration ID against the PostgreSQL doctor_registry dataset.
 *
 * @param {string} registrationNumber - The Medical Registration / License ID
 * @param {string} [doctorName] - The submitted doctor name
 * @returns {Promise<{verified: boolean, source: string, reason?: string, doctor?: object, matchedDoctor?: object}>}
 */
async function verifyDoctorRegistration(registrationNumber, doctorName) {
  if (!registrationNumber || typeof registrationNumber !== 'string' || !registrationNumber.trim()) {
    return {
      verified: false,
      source: 'REGISTRY_DATASET',
      reason: 'MISSING_REGISTRATION_NUMBER'
    };
  }

  const normalizedRegNum = registrationNumber.trim();

  try {
    // Query doctor_registry by registration_number (case-insensitive trim match)
    const result = await pool.query(
      `SELECT registration_number, doctor_name, medical_council, qualification, specialty, status
       FROM doctor_registry
       WHERE UPPER(TRIM(registration_number)) = UPPER(TRIM($1))`,
      [normalizedRegNum]
    );

    if (!result.rows.length) {
      return {
        verified: false,
        source: 'REGISTRY_DATASET',
        reason: 'REGISTRATION_NOT_FOUND'
      };
    }

    const regRecord = result.rows[0];

    // Check status
    if (regRecord.status && regRecord.status.toUpperCase() !== 'ACTIVE') {
      return {
        verified: false,
        source: 'REGISTRY_DATASET',
        reason: 'REGISTRATION_INACTIVE',
        matchedDoctor: {
          registration_number: regRecord.registration_number,
          doctor_name: regRecord.doctor_name,
          medical_council: regRecord.medical_council,
          status: regRecord.status
        }
      };
    }

    // Check name match if doctorName is provided
    if (doctorName && !isNameMatch(doctorName, regRecord.doctor_name)) {
      return {
        verified: false,
        source: 'REGISTRY_DATASET',
        reason: 'NAME_MISMATCH',
        matchedDoctor: {
          registration_number: regRecord.registration_number,
          doctor_name: regRecord.doctor_name,
          submitted_name: doctorName
        }
      };
    }

    // Verification SUCCESS
    return {
      verified: true,
      source: 'REGISTRY_DATASET',
      doctor: {
        registration_number: regRecord.registration_number,
        doctor_name: regRecord.doctor_name,
        medical_council: regRecord.medical_council,
        qualification: regRecord.qualification,
        specialty: regRecord.specialty,
        status: regRecord.status
      }
    };
  } catch (err) {
    console.error('[DoctorVerificationService] Database query error:', err);
    return {
      verified: false,
      source: 'REGISTRY_DATASET',
      reason: 'VERIFICATION_SERVICE_ERROR'
    };
  }
}

module.exports = {
  verifyDoctorRegistration,
  normalizeDoctorName,
  isNameMatch
};
