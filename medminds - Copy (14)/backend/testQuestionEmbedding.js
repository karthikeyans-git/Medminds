const pool = require('./src/config/db');
const {
  generateEmbedding,
  storeQuestionEmbedding
} = require('./src/services/embeddingService');
const {
  searchSimilarCases,
  getCaseWithDistance
} = require('./src/services/retrievalService');

async function runTest() {
  console.log("=== STEP 3: QUESTION EMBEDDING + PGVECTOR SIMILARITY SEARCH ===\n");

  try {
    // 1. Ensure embedding column exists in questions table
    await pool.query("ALTER TABLE questions ADD COLUMN IF NOT EXISTS embedding vector(768)");

    // 2. Verify questions.embedding column
    const colRes = await pool.query(
      "SELECT column_name, udt_name FROM information_schema.columns WHERE table_name = 'questions' AND column_name = 'embedding'"
    );
    const colOk = colRes.rows.length > 0 && colRes.rows[0].udt_name === 'vector';
    console.log(`A. questions.embedding: ${colOk ? 'PASS' : 'FAIL'}`);
    if (!colOk) {
      throw new Error("Column questions.embedding could not be verified");
    }

    // 3. Ensure a test case exists with embedding (Case ID 2)
    const caseRes = await pool.query(
      "SELECT id, title, specialty, doctor_id, embedding IS NOT NULL as has_emb, vector_dims(embedding) as dims FROM cases WHERE id = 2"
    );
    if (caseRes.rows.length === 0 || !caseRes.rows[0].has_emb) {
      throw new Error("Target case ID 2 with embedding was not found in database. Run Step 2 first.");
    }
    const targetCase = caseRes.rows[0];
    console.log(`Target Case: ID ${targetCase.id} - "${targetCase.title}" (dims: ${targetCase.dims})`);

    // 4. Student Question for Case 2
    const questionText = "Which findings in this case support right ventricular involvement?";
    console.log(`\nStudent Question: "${questionText}"`);

    // 5. Generate Question Embedding with gemini-embedding-2 (768 dimensions)
    console.log("Generating Gemini embedding for student question...");
    const questionEmbedding = await generateEmbedding(questionText, {
      model: 'gemini-embedding-2',
      outputDimensionality: 768
    });

    const isQuestionEmbValid = Array.isArray(questionEmbedding) && questionEmbedding.length === 768;
    console.log(`B. Question Gemini embedding: ${isQuestionEmbValid ? 'PASS' : 'FAIL'}`);
    console.log(`C. Question embedding dimensions: ${questionEmbedding.length}`);

    if (!isQuestionEmbValid) {
      throw new Error(`Invalid question embedding returned (length: ${questionEmbedding?.length})`);
    }

    // 6. Ensure student user exists in users table
    const studentUserRes = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, status)
       VALUES ('Priya Patel', 'priya.p@student.aiims.edu', '$2b$10$dummyhashforstudent', 'STUDENT', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`
    );
    const studentId = studentUserRes.rows[0].id;

    // 7. Insert question record and store vector in questions.embedding
    const qInsertRes = await pool.query(
      `INSERT INTO questions (student_id, doctor_id, case_id, question, status)
       VALUES ($1, $2, $3, $4, 'PENDING')
       RETURNING id, question, status`,
      [studentId, targetCase.doctor_id, targetCase.id, questionText]
    );
    const questionId = qInsertRes.rows[0].id;
    console.log(`Created question record in DB with id: ${questionId}`);

    // Store embedding in questions.embedding
    await storeQuestionEmbedding(questionId, questionEmbedding, pool);

    // Verify stored question embedding
    const qCheckRes = await pool.query(
      "SELECT id, embedding IS NOT NULL AS has_emb, vector_dims(embedding) as dims FROM questions WHERE id = $1",
      [questionId]
    );
    const qStoredOk = qCheckRes.rows[0]?.has_emb === true && qCheckRes.rows[0]?.dims === 768;
    console.log(`D. Question vector stored: ${qStoredOk ? 'PASS' : 'FAIL'} (dims: ${qCheckRes.rows[0]?.dims})`);

    // 8. Perform pgvector similarity search
    console.log("\nExecuting pgvector similarity search (embedding <=> $1::vector)...");
    const results = await searchSimilarCases(questionEmbedding, {
      caseId: targetCase.id,
      limit: 5
    });

    const searchOk = Array.isArray(results) && results.length > 0;
    console.log(`E. pgvector similarity search: ${searchOk ? 'PASS' : 'FAIL'}`);
    console.log(`   Query embedding dimensions: ${questionEmbedding.length}`);
    console.log(`   Results returned: ${results.length}`);

    console.log("\nSearch Results:");
    console.log("----------------------------------------------------------------------");
    results.forEach((r, idx) => {
      console.log(`[Result ${idx + 1}] Case ID: ${r.id} | Title: "${r.title}" | Distance: ${r.distance}`);
    });
    console.log("----------------------------------------------------------------------");

    const matchedCase = results.find(r => r.id === targetCase.id);
    const matchedDistance = matchedCase ? matchedCase.distance : null;

    console.log(`F. Test case ID returned: ${matchedCase ? matchedCase.id : 'None'}`);
    console.log(`G. Distance: ${matchedDistance}`);

    // Also test getCaseWithDistance
    const directCaseCheck = await getCaseWithDistance(targetCase.id, questionEmbedding);
    console.log(`Direct target case retrieval distance: ${directCaseCheck ? directCaseCheck.distance : 'N/A'}`);

    console.log("\n==================================================");
    console.log("STEP 3 VERIFICATION SUMMARY:");
    console.log(`questions.embedding: ${colOk ? 'PASS' : 'FAIL'}`);
    console.log(`Question Gemini embedding: ${isQuestionEmbValid ? 'PASS' : 'FAIL'}`);
    console.log(`Question embedding dimensions: ${questionEmbedding.length}`);
    console.log(`Question vector stored: ${qStoredOk ? 'PASS' : 'FAIL'}`);
    console.log(`pgvector similarity search: ${searchOk ? 'PASS' : 'FAIL'}`);
    console.log(`Test case ID returned: ${matchedCase?.id}`);
    console.log(`Distance: ${matchedDistance}`);
    console.log("==================================================");

  } catch (err) {
    console.error("Test failed:", err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runTest();
