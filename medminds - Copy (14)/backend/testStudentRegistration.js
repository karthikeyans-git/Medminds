// backend/testStudentRegistration.js
const pool = require('./src/config/db');

async function runTest() {
  console.log('==================================================');
  console.log('MEDICASE — STUDENT REGISTRATION TEST');
  console.log('==================================================');

  const testEmail = `student.test.${Date.now()}@kce.ac.in`;
  const testRoll = `KCE-MED-${Date.now()}`;
  const testCollege = 'Karpagam Medical College Hospital and Research Institute';
  const testCourse = 'MBBS';
  const testYear = '2nd Year';
  const testName = 'Dr. Student Aspirant';
  const testPassword = 'StudentSecret2026!';

  try {
    // 1. Test validation error (missing roll_number)
    console.log('\n[TEST 1] Validation: Missing required roll_number');
    const valRes = await fetch('http://localhost:5000/api/auth/register/student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName,
        email: `missing.roll.${Date.now()}@kce.ac.in`,
        password: testPassword,
        college: testCollege
      })
    });
    console.log(`HTTP Status: ${valRes.status}`);
    const valData = await valRes.json();
    console.log(`Response message: ${valData.message}`);
    console.log(`Validation check: ${valRes.status === 400 ? 'PASS' : 'FAIL'}`);

    // 2. Test duplicate roll_number + college (conflict check)
    console.log('\n[TEST 2] Conflict: Duplicate roll_number + college');
    const confRes = await fetch('http://localhost:5000/api/auth/register/student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName,
        email: `dup.check.${Date.now()}@kce.ac.in`,
        password: testPassword,
        roll_number: 'AIIMS-MBBS-2023-042',
        college: 'All India Institute of Medical Sciences (AIIMS), New Delhi'
      })
    });
    console.log(`HTTP Status: ${confRes.status}`);
    const confData = await confRes.json();
    console.log(`Response message: ${confData.message}`);
    console.log(`Duplicate prevention check: ${confRes.status === 409 ? 'PASS' : 'FAIL'}`);

    // 3. Test successful student registration with unique fields
    console.log('\n[TEST 3] Successful Student Registration');
    console.log(`Registering email: ${testEmail}`);
    console.log(`Roll Number: ${testRoll}`);
    console.log(`College: ${testCollege}`);

    const regRes = await fetch('http://localhost:5000/api/auth/register/student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName,
        email: testEmail,
        password: testPassword,
        roll_number: testRoll,
        college: testCollege,
        course: testCourse,
        academic_year: testYear
      })
    });

    console.log(`HTTP Status: ${regRes.status}`);
    const regData = await regRes.json();
    const token = regData.token;
    console.log(`JWT token received: ${token ? 'YES' : 'NO'}`);
    console.log(`HTTP 201 check: ${regRes.status === 201 && token ? 'PASS' : 'FAIL'}`);

    // 4. Test GET /api/auth/me with the received token
    console.log('\n[TEST 4] Session Validation via GET /api/auth/me');
    const meRes = await fetch('http://localhost:5000/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log(`HTTP Status: ${meRes.status}`);
    const meData = await meRes.json();
    console.log('Returned user object:', {
      id: meData.user?.id,
      name: meData.user?.name,
      email: meData.user?.email,
      role: meData.user?.role
    });
    console.log('Returned student profile object:', {
      user_id: meData.profile?.user_id,
      roll_number: meData.profile?.roll_number,
      college: meData.profile?.college,
      course: meData.profile?.course,
      academic_year: meData.profile?.academic_year
    });
    const mePass =
      meRes.status === 200 &&
      meData.user?.email === testEmail &&
      meData.profile?.roll_number === testRoll;
    console.log(`GET /api/auth/me check: ${mePass ? 'PASS' : 'FAIL'}`);

    // 5. Query PostgreSQL directly to verify persistence
    console.log('\n[TEST 5] Direct PostgreSQL Verification');
    const userDbRes = await pool.query(
      `SELECT id, email, role, created_at FROM users WHERE email = $1`,
      [testEmail]
    );
    console.log('users row in database:');
    console.table(userDbRes.rows);

    const newUserId = userDbRes.rows[0]?.id;

    const profileDbRes = await pool.query(
      `SELECT user_id, roll_number, college, course, academic_year, created_at
       FROM student_profiles
       WHERE user_id = $1`,
      [newUserId]
    );
    console.log('student_profiles row in database:');
    console.table(profileDbRes.rows);

    const dbPass =
      userDbRes.rows.length === 1 &&
      profileDbRes.rows.length === 1 &&
      profileDbRes.rows[0].roll_number === testRoll;
    console.log(`Database persistence check: ${dbPass ? 'PASS' : 'FAIL'}`);

    console.log('\n==================================================');
    if (regRes.status === 201 && token && mePass && dbPass) {
      console.log('OVERALL REGISTRATION FLOW: PASS');
    } else {
      console.log('OVERALL REGISTRATION FLOW: FAIL');
    }
    console.log('==================================================');
  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    await pool.end();
  }
}

runTest();
