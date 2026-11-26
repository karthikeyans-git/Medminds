// backend/src/scripts/importDoctorRegistry.js
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const pool = require('../config/db');

async function importDoctorRegistry(filePathOverride) {
  const defaultPath = path.join(__dirname, '../../data/doctor_registry.xlsx');
  const filePath = filePathOverride || process.argv[2] || defaultPath;

  console.log(`[ImportDoctorRegistry] Starting import process from: ${filePath}`);

  if (!fs.existsSync(filePath)) {
    console.error(`[ImportDoctorRegistry] ERROR: Excel file not found at path: ${filePath}`);
    process.exit(1);
  }

  // Ensure table and columns exist in PostgreSQL
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS doctor_registry (
          id SERIAL PRIMARY KEY,
          registration_number VARCHAR(100) NOT NULL UNIQUE,
          doctor_name VARCHAR(255) NOT NULL,
          medical_council VARCHAR(255),
          qualification VARCHAR(255),
          specialty VARCHAR(100),
          status VARCHAR(50) DEFAULT 'ACTIVE',
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_doctor_registry_reg_num ON doctor_registry(registration_number);

      ALTER TABLE doctor_profiles
      ADD COLUMN IF NOT EXISTS verification_source VARCHAR(50) DEFAULT 'ADMIN_REVIEW';
    `);

    // Read workbook
    const workbook = XLSX.readFile(filePath);
    const worksheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[worksheetName];
    const rows = XLSX.utils.sheet_to_json(worksheet);

    let rowsRead = rows.length;
    let inserted = 0;
    let updated = 0;
    let skippedInvalid = 0;
    let errors = 0;

    for (const row of rows) {
      // Map columns flexibility (supporting various column headers)
      const regIdRaw = row['Registration Number'] || row['Registration ID'] || row['registration_number'] || row['License ID'] || row['license_id'] || row['Registration No'];
      const docNameRaw = row['Doctor Name'] || row['Name'] || row['doctor_name'] || row['Full Name'] || row['Doctor'];
      const councilRaw = row['Medical Council'] || row['Registration Authority'] || row['medical_council'] || row['Council'];
      const qualRaw = row['Qualification'] || row['qualification'] || row['Degree'];
      const specRaw = row['Specialty'] || row['specialty'] || row['Specialization'];
      const statusRaw = row['Status'] || row['status'] || 'ACTIVE';

      if (!regIdRaw || !docNameRaw) {
        skippedInvalid++;
        continue;
      }

      const regNum = String(regIdRaw).trim();
      const docName = String(docNameRaw).trim();
      const council = councilRaw ? String(councilRaw).trim() : null;
      const qualification = qualRaw ? String(qualRaw).trim() : null;
      const specialty = specRaw ? String(specRaw).trim() : null;
      const status = String(statusRaw).trim().toUpperCase();

      if (!regNum || !docName) {
        skippedInvalid++;
        continue;
      }

      try {
        // Upsert query
        const query = `
          INSERT INTO doctor_registry (registration_number, doctor_name, medical_council, qualification, specialty, status, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
          ON CONFLICT (registration_number)
          DO UPDATE SET
              doctor_name = EXCLUDED.doctor_name,
              medical_council = EXCLUDED.medical_council,
              qualification = EXCLUDED.qualification,
              specialty = EXCLUDED.specialty,
              status = EXCLUDED.status,
              updated_at = NOW()
          RETURNING (xmax = 0) AS is_insert;
        `;

        const res = await client.query(query, [regNum, docName, council, qualification, specialty, status]);
        if (res.rows[0].is_insert) {
          inserted++;
        } else {
          updated++;
        }
      } catch (err) {
        console.error(`Error importing row [${regNum}]:`, err.message);
        errors++;
      }
    }

    console.log('\n==================================================');
    console.log('       DOCTOR REGISTRY IMPORT SUMMARY REPORT      ');
    console.log('==================================================');
    console.log(`Worksheet Used       : ${worksheetName}`);
    console.log(`Total Rows Read      : ${rowsRead}`);
    console.log(`Records Inserted     : ${inserted}`);
    console.log(`Records Updated      : ${updated}`);
    console.log(`Invalid Rows Skipped : ${skippedInvalid}`);
    console.log(`Import Errors        : ${errors}`);
    console.log('==================================================\n');

    return { worksheetName, rowsRead, inserted, updated, skippedInvalid, errors };
  } catch (err) {
    console.error('Fatal import error:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  importDoctorRegistry()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      pool.end();
      process.exit(1);
    });
}

module.exports = importDoctorRegistry;
