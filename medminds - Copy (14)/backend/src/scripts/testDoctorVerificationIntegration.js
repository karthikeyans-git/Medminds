// backend/src/scripts/testDoctorVerificationIntegration.js
const pool = require('../config/db');
const { verifyDoctorRegistration } = require('../services/doctorVerificationService');
const authController = require('../controllers/authController');

async function runIntegrationTests() {
  console.log('====================================================');
  console.log('   AUTOMATIC DOCTOR VERIFICATION INTEGRATION TESTS   ');
  console.log('====================================================\n');

  let passedCount = 0;
  let totalCount = 0;

  function assert(condition, testName, details = '') {
    totalCount++;
    if (condition) {
      console.log(`[PASS] Test ${totalCount}: ${testName}`);
      if (details) console.log(`       Details: ${details}`);
      passedCount++;
    } else {
      console.error(`[FAIL] Test ${totalCount}: ${testName}`);
      if (details) console.error(`       Details: ${details}`);
    }
  }

  try {
    // Clean up test doctor accounts
    await pool.query("DELETE FROM doctor_profiles WHERE license_id IN ('MCI-IND-2018-88492', 'UNRECOGNIZED-9999')");
    await pool.query("DELETE FROM users WHERE email LIKE 'testdoc_%@example.com'");

    // TEST 1: Real Registration ID & Matching Name from dataset
    const test1Res = await verifyDoctorRegistration('MCI-IND-2018-88492', 'Dr. Arun Kumar');
    assert(
      test1Res.verified === true && test1Res.source === 'REGISTRY_DATASET' && test1Res.doctor.specialty === 'Cardiology',
      'Real Registration ID with matching name returns VERIFIED via REGISTRY_DATASET',
      JSON.stringify(test1Res)
    );

    // TEST 2: Fake Registration ID
    const test2Res = await verifyDoctorRegistration('INVALID-REG-99999', 'Dr. Arun Kumar');
    assert(
      test2Res.verified === false && test2Res.reason === 'REGISTRATION_NOT_FOUND',
      'Unrecognized Registration ID returns NOT VERIFIED (REGISTRATION_NOT_FOUND)',
      JSON.stringify(test2Res)
    );

    // TEST 3: Existing Registration ID with Mismatching Doctor Name
    const test3Res = await verifyDoctorRegistration('MCI-IND-2018-88492', 'Dr. John Random');
    assert(
      test3Res.verified === false && test3Res.reason === 'NAME_MISMATCH',
      'Valid Registration ID with mismatching name returns NAME_MISMATCH (fallback to manual review)',
      JSON.stringify(test3Res)
    );

    // TEST 4: Full Doctor Registration API Simulation for Valid ID
    const mockReq1 = {
      body: {
        name: 'Dr. Arun Kumar',
        email: 'testdoc_arun@example.com',
        password: 'Password123!',
        license_id: 'MCI-IND-2018-88492',
        registration_authority: 'Medical Council of India (MCI)',
        specialty: 'Cardiology',
        phone: '+91 9876543210',
        bio: 'Consultant Cardiologist'
      }
    };

    let apiStatus1 = null;
    let apiJson1 = null;
    const mockRes1 = {
      status(code) { apiStatus1 = code; return this; },
      json(data) { apiJson1 = data; return this; }
    };

    await authController.registerDoctor(mockReq1, mockRes1);

    assert(
      apiStatus1 === 201 && apiJson1.verification_status === 'VERIFIED' && apiJson1.verification_source === 'REGISTRY_DATASET',
      'POST /api/auth/register/doctor with valid ID automatically sets status=VERIFIED & source=REGISTRY_DATASET',
      JSON.stringify(apiJson1)
    );

    // TEST 5: Verify Persistence in PostgreSQL Database
    const dbCheck = await pool.query(`
      SELECT dp.verification_status, dp.verification_source, u.email
      FROM doctor_profiles dp
      JOIN users u ON u.id = dp.user_id
      WHERE u.email = 'testdoc_arun@example.com'
    `);

    assert(
      dbCheck.rows.length === 1 &&
      dbCheck.rows[0].verification_status === 'VERIFIED' &&
      dbCheck.rows[0].verification_source === 'REGISTRY_DATASET',
      'PostgreSQL persistence check confirms doctor_profiles table holds VERIFIED / REGISTRY_DATASET state',
      JSON.stringify(dbCheck.rows[0])
    );

    // TEST 6: Full Doctor Registration API Simulation for Fake ID
    const mockReq2 = {
      body: {
        name: 'Dr. Fake Doctor',
        email: 'testdoc_fake@example.com',
        password: 'Password123!',
        license_id: 'UNRECOGNIZED-9999',
        registration_authority: 'State Medical Council',
        specialty: 'Neurology',
        phone: '+91 9876543211',
        bio: 'Consultant Neurologist'
      }
    };

    let apiStatus2 = null;
    let apiJson2 = null;
    const mockRes2 = {
      status(code) { apiStatus2 = code; return this; },
      json(data) { apiJson2 = data; return this; }
    };

    await authController.registerDoctor(mockReq2, mockRes2);

    assert(
      apiStatus2 === 201 && apiJson2.verification_status === 'PENDING',
      'POST /api/auth/register/doctor with unknown ID sets status=PENDING for Admin manual review',
      JSON.stringify(apiJson2)
    );

    // TEST 7: Query doctor_registry counts in PostgreSQL
    const regCount = await pool.query('SELECT COUNT(*)::int as count FROM doctor_registry');
    assert(
      regCount.rows[0].count >= 9,
      'PostgreSQL doctor_registry table contains imported dataset records',
      `Count: ${regCount.rows[0].count}`
    );

    console.log('\n====================================================');
    console.log(`  FINAL RESULT: ${passedCount === totalCount ? 'ALL PASSED ✓' : 'SOME TESTS FAILED ✗'}`);
    console.log(`  Passed: ${passedCount} / ${totalCount}`);
    console.log('====================================================\n');
  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    await pool.end();
  }
}

runIntegrationTests();
