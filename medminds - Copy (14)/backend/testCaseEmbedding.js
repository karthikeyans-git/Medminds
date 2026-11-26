const pool = require('./src/config/db');
const {
  buildCaseEmbeddingText,
  generateEmbedding,
  storeCaseEmbedding
} = require('./src/services/embeddingService');

// Authentic MediCase case data from src/data/initialData.js
const AUTHENTIC_CASE = {
  title: "Acute Inferior Wall STEMI with Right Ventricular Infarction",
  specialty: "Cardiology",
  patient_presentation: "A 58-year-old male presents to the Emergency Department with severe, crushing substernal chest pressure of 2.5 hours duration, radiating to the epigastrium and right arm. He is diaphoretic, nauseous, and lightheaded. Vital signs: BP 84/52 mmHg, HR 54 bpm (sinus bradycardia), RR 20/min, SpO2 96% on room air. JVP is elevated at 8 cm above the sternal angle with positive Kussmaul's sign. Lung auscultation reveals completely clear breath sounds bilaterally with no crackles or wheezes. Heart sounds are distant with no murmurs.",
  relevant_history: "History of hypertension (10 years, on Amlodipine 5mg daily) and 25 pack-year smoking history. No prior CAD, diabetes, or known drug allergies. ECG reveals 3mm ST-segment elevation in leads II, III, and aVF with reciprocal ST depression in leads I and aVL. Right-sided ECG (V4R) demonstrates 2mm ST-segment elevation.",
  diagnosis: "Acute Inferior Wall STEMI complicated by Hemodynamically Significant Right Ventricular Infarction (RVI).",
  key_findings: JSON.stringify([
    "Inferior STEMI (ST elevation in II, III, aVF) with reciprocal changes in I, aVL",
    "Right ventricular involvement confirmed by ST elevation >1mm in lead V4R",
    "Hemodynamic triad: Hypotension, elevated JVP (clear lungs), and bradycardia",
    "RV preload dependency — profound sensitivity to preload-reducing agents"
  ]),
  decision_points: JSON.stringify([
    {
      question: "The patient is hypotensive (BP 84/52) and complaining of 8/10 chest pain. Which immediate pharmacologic intervention is CONTRAINDICATED?",
      explanation: "Nitrates, morphine, and diuretics are strictly contraindicated in Right Ventricular Infarction. The ischemic right ventricle is preload-dependent to maintain forward flow. Nitrates cause venodilation and reduce preload, which precipitates catastrophic, refractory hypotension and cardiogenic shock. Immediate management requires volume resuscitation with IV fluids to restore RV filling pressure."
    }
  ]),
  procedure_treatment: "Emergency primary percutaneous coronary intervention (PPCI) performed via right radial approach. Coronary angiogram showed acute 100% thrombotic occlusion of the proximal Right Coronary Artery (RCA) prior to the right ventricular marginal branches. Thrombus aspiration performed followed by deployment of a 3.5 x 24 mm drug-eluting stent (DES) with TIMI 3 flow restored. Patient received 1000 mL IV normal saline bolus in the cath lab with rapid blood pressure recovery to 118/74 mmHg.",
  complications: "Transient 2:1 second-degree AV block during catheter engagement of RCA, resolved spontaneously following reperfusion without requiring temporary pacing. No ventricular arrhythmias or mechanical complications.",
  outcome: "Patient stabilized rapidly following RCA revascularization and volume loading. In-hospital course was uneventful; discharged on Day 4 on dual antiplatelet therapy (DAPT), high-intensity statin, and ACE inhibitor. Follow-up echocardiogram at 6 weeks showed recovered RV systolic function (TAPSE 18 mm) and normal LV ejection fraction (54%).",
  learning_points: JSON.stringify([
    "Always obtain right-sided ECG leads (specifically V4R) in all patients presenting with inferior wall STEMI.",
    "Recognize the classic clinical triad of RV infarction: Hypotension + Elevated JVP + Clear lung fields.",
    "Preload is vital: Avoid nitrates, diuretics, and opiates in RV infarction; resuscitate with rapid IV crystalloid boluses.",
    "Prompt primary PCI of proximal RCA restores RV perfusion and significantly reduces in-hospital mortality."
  ]),
  status: "PUBLISHED"
};

async function runTestCaseEmbedding() {
  try {
    console.log("=== STEP 2: STORE REAL GEMINI EMBEDDINGS IN POSTGRESQL ===\n");

    // 1. Verify PGVECTOR extension
    const extRes = await pool.query("SELECT extname, extversion FROM pg_extension WHERE extname = 'vector'");
    const pgvectorOk = extRes.rows.length > 0 && extRes.rows[0].extname === 'vector';
    console.log(`A. PGVECTOR: ${pgvectorOk ? 'PASS' : 'FAIL'} (${extRes.rows[0]?.extversion || 'not found'})`);

    // 2. Verify cases.embedding column
    await pool.query("ALTER TABLE cases ADD COLUMN IF NOT EXISTS embedding vector(768)");
    const colRes = await pool.query(
      "SELECT column_name, udt_name FROM information_schema.columns WHERE table_name = 'cases' AND column_name = 'embedding'"
    );
    const colOk = colRes.rows.length > 0 && colRes.rows[0].udt_name === 'vector';
    console.log(`B. cases.embedding: ${colOk ? 'PASS' : 'FAIL'}`);

    // 3. Ensure a test case exists in cases table
    let caseRow;
    const existingCases = await pool.query("SELECT * FROM cases ORDER BY id ASC LIMIT 1");
    if (existingCases.rows.length > 0) {
      caseRow = existingCases.rows[0];
      console.log(`Using existing case in database with id: ${caseRow.id} ("${caseRow.title}")`);
    } else {
      console.log("No existing cases in DB. Seeding authentic MediCase case (case_cardio_01)...");
      
      // Ensure doctor user exists
      const userRes = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, status)
         VALUES ('Dr. Arun Kumar', 'arun.kumar@aiims.edu', '$2b$10$dummyhashfordemo', 'DOCTOR', 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`
      );
      const doctorId = userRes.rows[0].id;

      const insertRes = await pool.query(
        `INSERT INTO cases (
           doctor_id, title, specialty, patient_presentation, relevant_history,
           diagnosis, key_findings, decision_points, procedure_treatment,
           complications, outcome, learning_points, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          doctorId,
          AUTHENTIC_CASE.title,
          AUTHENTIC_CASE.specialty,
          AUTHENTIC_CASE.patient_presentation,
          AUTHENTIC_CASE.relevant_history,
          AUTHENTIC_CASE.diagnosis,
          AUTHENTIC_CASE.key_findings,
          AUTHENTIC_CASE.decision_points,
          AUTHENTIC_CASE.procedure_treatment,
          AUTHENTIC_CASE.complications,
          AUTHENTIC_CASE.outcome,
          AUTHENTIC_CASE.learning_points,
          AUTHENTIC_CASE.status
        ]
      );
      caseRow = insertRes.rows[0];
      console.log(`Inserted authentic MediCase case with id: ${caseRow.id}`);
    }

    const testCaseId = caseRow.id;

    // 4. Build meaningful case embedding text
    const embeddingText = buildCaseEmbeddingText(caseRow);
    console.log(`\nGenerated Case Embedding Text (${embeddingText.length} characters):`);
    console.log("--------------------------------------------------");
    console.log(embeddingText.slice(0, 350) + "...\n[truncated for display]\n--------------------------------------------------");

    // 5. Generate Gemini embedding
    console.log("\nCalling Gemini (gemini-embedding-2, outputDimensionality: 768)...");
    const embeddingValues = await generateEmbedding(embeddingText, {
      model: 'gemini-embedding-2',
      outputDimensionality: 768
    });

    const isRealEmbedding = Array.isArray(embeddingValues) && embeddingValues.length === 768 && embeddingValues.some(v => v !== 0);
    console.log(`C. Gemini case embedding generation: ${isRealEmbedding ? 'PASS' : 'FAIL'}`);
    console.log(`   Dimensions returned: ${embeddingValues.length}`);
    console.log(`   Sample values (first 3): [${embeddingValues.slice(0, 3).join(', ')}]`);

    if (!isRealEmbedding) {
      console.error("FAIL: Did not get a valid 768-dim embedding from Gemini API.");
      process.exit(1);
    }

    // 6. Store vector in PostgreSQL
    console.log(`\nStoring 768-dim vector in PostgreSQL for case id: ${testCaseId}...`);
    await storeCaseEmbedding(testCaseId, embeddingValues, pool);
    console.log("D. PostgreSQL vector storage: PASS");

    // 7. Read vector back using vector_dims(embedding)
    const readDimsRes = await pool.query(
      `SELECT
          id,
          title,
          embedding IS NOT NULL AS has_embedding,
          vector_dims(embedding) AS dimensions
       FROM cases
       WHERE id = $1`,
      [testCaseId]
    );

    const result = readDimsRes.rows[0];
    console.log("\n--- Verification Query 1: vector_dims(embedding) ---");
    console.log(`id: ${result.id}`);
    console.log(`title: ${result.title}`);
    console.log(`has_embedding: ${result.has_embedding}`);
    console.log(`dimensions: ${result.dimensions}`);
    console.log(`E. Stored vector dimensions: ${result.dimensions}`);

    // 8. Test reading actual vector
    const readVectorRes = await pool.query(
      "SELECT id, embedding FROM cases WHERE id = $1",
      [testCaseId]
    );
    const vectorRaw = readVectorRes.rows[0]?.embedding;
    const isVectorValid = typeof vectorRaw === 'string' && vectorRaw.startsWith('[') && vectorRaw.endsWith(']');
    console.log("\n--- Verification Query 2: SELECT id, embedding ---");
    console.log(`Vector retrieved: ${isVectorValid ? 'PASS' : 'FAIL'}`);
    console.log(`Raw vector string preview: ${vectorRaw ? vectorRaw.slice(0, 50) : ''}...`);

    console.log("\n==================================================");
    console.log(`FINAL RESULT FOR CASE ID: ${testCaseId}`);
    console.log(`has_embedding = ${result.has_embedding}`);
    console.log(`dimensions = ${result.dimensions}`);
    console.log("==================================================");

  } catch (err) {
    console.error("Test failed with error:", err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runTestCaseEmbedding();
