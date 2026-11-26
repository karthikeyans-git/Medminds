const BASE_URL = 'http://localhost:5000/api';

async function testAuth() {
  console.log('=== ROLE-BASED AUTHORIZATION TEST ===\n');

  // 1. Logins
  console.log('1. Authenticating test users...');
  const stuLogin = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'priya.p@student.aiims.edu', password: 'student123' })
  });
  const { token: studentToken } = await stuLogin.json();

  const docLogin = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'arun.kumar@aiims.edu', password: 'doctor123' })
  });
  const { token: doctorToken } = await docLogin.json();

  const adminLogin = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@medicase.edu', password: 'admin' })
  });
  const { token: adminToken } = await adminLogin.json();

  console.log('✓ Tokens generated for STUDENT, DOCTOR, ADMIN.\n');

  // 2. Unauthenticated check
  console.log('2. Testing unauthenticated request (no token)...');
  const unauthRes = await fetch(`${BASE_URL}/cases`, { method: 'GET' });
  console.log(`GET /api/cases without token: HTTP ${unauthRes.status} (Expected: 401)`);
  if (unauthRes.status !== 401) throw new Error('Unauthenticated access was not rejected with 401');

  // 3. Student accessing doctor-only case creation
  console.log('\n3. Testing Student accessing doctor-only API (POST /api/cases)...');
  const stuCaseRes = await fetch(`${BASE_URL}/cases`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
    body: JSON.stringify({ title: 'Student Attempt Case', specialty: 'General' })
  });
  console.log(`Student POST /api/cases: HTTP ${stuCaseRes.status} (Expected: 403)`);
  if (stuCaseRes.status !== 403) throw new Error('Student was able to access doctor-only API');

  // 4. Student accessing doctor-only approve API
  console.log('\n4. Testing Student accessing doctor-only approve API (POST /api/cases/2/approve)...');
  const stuApproveRes = await fetch(`${BASE_URL}/cases/2/approve`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${studentToken}` }
  });
  console.log(`Student POST /api/cases/2/approve: HTTP ${stuApproveRes.status} (Expected: 403)`);
  if (stuApproveRes.status !== 403) throw new Error('Student was able to access case approve API');

  // 5. Student accessing admin-only API
  console.log('\n5. Testing Student accessing admin-only stats (GET /api/admin/stats)...');
  const stuAdminRes = await fetch(`${BASE_URL}/admin/stats`, {
    headers: { 'Authorization': `Bearer ${studentToken}` }
  });
  console.log(`Student GET /api/admin/stats: HTTP ${stuAdminRes.status} (Expected: 403)`);
  if (stuAdminRes.status !== 403) throw new Error('Student was able to access admin API');

  // 6. Doctor accessing admin-only API
  console.log('\n6. Testing Doctor accessing admin-only stats (GET /api/admin/stats)...');
  const docAdminRes = await fetch(`${BASE_URL}/admin/stats`, {
    headers: { 'Authorization': `Bearer ${doctorToken}` }
  });
  console.log(`Doctor GET /api/admin/stats: HTTP ${docAdminRes.status} (Expected: 403)`);
  if (docAdminRes.status !== 403) throw new Error('Doctor was able to access admin API');

  // 7. Admin accessing admin-only stats
  console.log('\n7. Testing Admin accessing admin stats (GET /api/admin/stats)...');
  const adminStatsRes = await fetch(`${BASE_URL}/admin/stats`, {
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  console.log(`Admin GET /api/admin/stats: HTTP ${adminStatsRes.status} (Expected: 200)`);
  if (adminStatsRes.status !== 200) throw new Error('Admin could not access admin stats');
  const stats = await adminStatsRes.json();
  console.log('Live PostgreSQL stats:', stats);

  console.log('\n=== ALL ROLE-BASED AUTHORIZATION CHECKS PASSED ===');
}

testAuth().catch(err => {
  console.error('\n❌ Authorization test failed:', err);
  process.exit(1);
});
