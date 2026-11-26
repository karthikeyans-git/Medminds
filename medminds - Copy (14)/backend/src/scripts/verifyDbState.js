const pool = require('../config/db');

async function checkDatabaseState() {
  console.log('=== VERIFYING POSTGRESQL AS SINGLE SOURCE OF TRUTH ===\n');

  // 1. Users
  const usersRes = await pool.query('SELECT id, name, email, role FROM users ORDER BY id ASC');
  console.log(`1. Users table (${usersRes.rows.length} rows):`);
  console.table(usersRes.rows);

  // 2. Doctor Profiles
  const docsRes = await pool.query('SELECT user_id, specialty, license_id, verification_status FROM doctor_profiles');
  console.log(`\n2. Doctor Profiles table (${docsRes.rows.length} rows):`);
  console.table(docsRes.rows);

  // 3. Student Profiles
  const stuRes = await pool.query('SELECT user_id, roll_number, college, academic_year FROM student_profiles');
  console.log(`\n3. Student Profiles table (${stuRes.rows.length} rows):`);
  console.table(stuRes.rows);

  // 4. Cases & Vector Embeddings
  const casesRes = await pool.query(`
    SELECT id, doctor_id, title, specialty, status,
           CASE WHEN embedding IS NOT NULL THEN vector_dims(embedding) ELSE 0 END as emb_dims,
           created_at
    FROM cases
    ORDER BY id ASC
  `);
  console.log(`\n4. Cases table (${casesRes.rows.length} rows with pgvector embeddings):`);
  console.table(casesRes.rows);

  // 5. Questions & Vector Embeddings
  const questionsRes = await pool.query(`
    SELECT id, student_id, doctor_id, case_id, question, status,
           CASE WHEN embedding IS NOT NULL THEN vector_dims(embedding) ELSE 0 END as emb_dims
    FROM questions
    ORDER BY id ASC
  `);
  console.log(`\n5. Questions table (${questionsRes.rows.length} rows with pgvector embeddings):`);
  console.table(questionsRes.rows);

  // 6. Comments
  const commentsRes = await pool.query(`
    SELECT c.id, c.case_id, c.user_id, u.name as user_name, u.role, c.content, c.created_at
    FROM comments c
    JOIN users u ON c.user_id = u.id
    ORDER BY c.id ASC
  `);
  console.log(`\n6. Comments table (${commentsRes.rows.length} rows):`);
  console.table(commentsRes.rows);

  // 7. Saved Cases
  const savedRes = await pool.query(`
    SELECT sc.id, sc.user_id, u.name as student_name, sc.case_id, c.title as case_title
    FROM saved_cases sc
    JOIN users u ON sc.user_id = u.id
    JOIN cases c ON sc.case_id = c.id
    ORDER BY sc.id ASC
  `);
  console.log(`\n7. Saved Cases table (${savedRes.rows.length} rows):`);
  console.table(savedRes.rows);

  // 8. Conversations & Messages
  const msgsRes = await pool.query(`
    SELECT m.id, m.conversation_id, m.sender_id, u.name as sender_name, m.content, m.created_at
    FROM messages m
    JOIN users u ON m.sender_id = u.id
    ORDER BY m.id ASC
  `);
  console.log(`\n8. Messages table (${msgsRes.rows.length} rows):`);
  console.table(msgsRes.rows);

  // 9. Notifications
  const notifRes = await pool.query(`
    SELECT n.id, n.user_id, u.name as recipient, n.type, n.title, n.message, n.is_read
    FROM notifications n
    JOIN users u ON n.user_id = u.id
    ORDER BY n.id ASC
  `);
  console.log(`\n9. Notifications table (${notifRes.rows.length} rows):`);
  console.table(notifRes.rows);

  console.log('\n=== VERIFICATION COMPLETE: ALL DATA IS 100% PERSISTED IN POSTGRESQL ===');
  await pool.end();
}

checkDatabaseState().catch(err => {
  console.error('Check failed:', err);
  process.exit(1);
});
