const pool = require('./src/config/db');
const { generateEmbedding } = require('./src/services/embeddingService');
const { getCaseWithDistance, searchSimilarCases } = require('./src/services/retrievalService');
const {
  buildRetrievedCaseContext,
  buildGroundedPrompt,
  callGeminiGeneration,
  answerCaseQuestion
} = require('./src/services/ragService');

async function runRAGTest() {
  const targetCaseId = 2;
  const testQuestion = "Which findings in this case support right ventricular involvement?";

  let questionEmbeddingOk = false;
  let embeddingDimensions = 0;
  let retrievedCaseOk = false;
  let retrievedCaseId = null;
  let contextConstructionOk = false;
  let geminiGenerationOk = false;
  let groundedAnswerOk = false;
  let databaseIntegrityOk = false;
  let generatedAnswer = "";

  try {
    // A & B: Question embedding generation
    const questionEmbedding = await generateEmbedding(testQuestion, {
      model: 'gemini-embedding-2',
      outputDimensionality: 768
    });

    if (Array.isArray(questionEmbedding) && questionEmbedding.length === 768) {
      questionEmbeddingOk = true;
      embeddingDimensions = questionEmbedding.length;
    }

    // C & D: Case retrieval
    const retrievedCase = await getCaseWithDistance(targetCaseId, questionEmbedding);
    if (retrievedCase && retrievedCase.id === targetCaseId) {
      retrievedCaseOk = true;
      retrievedCaseId = retrievedCase.id;
    }

    // E: Context Construction
    if (retrievedCase) {
      const contextText = buildRetrievedCaseContext(retrievedCase);
      if (
        contextText &&
        contextText.includes("CASE TITLE:") &&
        contextText.includes("PATIENT PRESENTATION:") &&
        contextText.includes("CONFIRMED DIAGNOSIS:")
      ) {
        contextConstructionOk = true;
      }
    }

    // F, G, H: Gemini Generation & Grounded Answer Verification
    const ragResult = await answerCaseQuestion(targetCaseId, testQuestion);
    generatedAnswer = ragResult.answer;

    if (generatedAnswer && generatedAnswer.trim().length > 0) {
      geminiGenerationOk = true;

      // Grounding validation: Check if answer correctly references key case facts:
      // Lead V4R ST elevation, elevated JVP, hypotension, clear lung sounds, or RV preload sensitivity
      const lowerAnswer = generatedAnswer.toLowerCase();
      const mentionsKeyClinicalFacts =
        lowerAnswer.includes('v4r') ||
        lowerAnswer.includes('jvp') ||
        lowerAnswer.includes('hypotension') ||
        lowerAnswer.includes('clear lungs') ||
        lowerAnswer.includes('right coronary') ||
        lowerAnswer.includes('rca') ||
        lowerAnswer.includes('kussmaul');

      // Ensure no obvious hallucinations like claiming LV failure with pulmonary edema/crackles
      const noUnsupportedCrackles = !lowerAnswer.includes('bilateral crackles') && !lowerAnswer.includes('pulmonary edema');

      if (mentionsKeyClinicalFacts && noUnsupportedCrackles) {
        groundedAnswerOk = true;
      }
    }

    // I: Database Integrity Check
    const dbCountRes = await pool.query("SELECT count(*)::int as cases_count FROM cases WHERE id = $1", [targetCaseId]);
    const questionsCountRes = await pool.query("SELECT count(*)::int as questions_count FROM questions");
    if (dbCountRes.rows[0].cases_count === 1 && questionsCountRes.rows[0].questions_count >= 0) {
      databaseIntegrityOk = true;
    }

  } catch (err) {
    console.error("Test execution error:", err.message);
  } finally {
    await pool.end();
  }

  const allPassed =
    questionEmbeddingOk &&
    embeddingDimensions === 768 &&
    retrievedCaseOk &&
    retrievedCaseId === 2 &&
    contextConstructionOk &&
    geminiGenerationOk &&
    groundedAnswerOk &&
    databaseIntegrityOk;

  // Print exact required report format
  console.log("========================================");
  console.log("STEP 4 — RAG ANSWER GENERATION TEST");
  console.log("========================================");
  console.log(`Question Embedding: ${questionEmbeddingOk ? "PASS" : "FAIL"}`);
  console.log(`Embedding Dimensions: ${embeddingDimensions}`);
  console.log(`Retrieved Case: ${retrievedCaseOk ? "PASS" : "FAIL"}`);
  console.log(`Retrieved Case ID: ${retrievedCaseId}`);
  console.log(`Context Construction: ${contextConstructionOk ? "PASS" : "FAIL"}`);
  console.log(`Gemini Generation: ${geminiGenerationOk ? "PASS" : "FAIL"}`);
  console.log(`Grounded Answer: ${groundedAnswerOk ? "PASS" : "FAIL"}`);
  console.log("\nAnswer:");
  console.log(generatedAnswer);
  console.log(`\nDatabase Integrity: ${databaseIntegrityOk ? "PASS" : "FAIL"}`);
  console.log("========================================");
  console.log(`STEP 4 RESULT: ${allPassed ? "PASS" : "FAIL"}`);
  console.log("========================================");

  if (!allPassed) {
    process.exit(1);
  }
}

runRAGTest();
