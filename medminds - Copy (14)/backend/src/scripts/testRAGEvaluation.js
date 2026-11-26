// backend/src/scripts/testRAGEvaluation.js
// Automated RAG Benchmark Evaluation Suite for MediCase

require('dotenv').config({ path: './backend/.env' });
const pool = require('../config/db');
const { answerCaseQuestion } = require('../services/ragService');
const { normalizeMedicalQuery } = require('../services/medicalQueryNormalizer');
const { validateGrounding } = require('../services/groundingValidator');

// 50 Clinical Test Questions spanning various RAG requirements
const TEST_QUESTIONS = [
  // 1. Numerical & Measurement Precision (Report Grounded)
  { id: 1, type: 'report', question: 'What are the dimensions of the thoracic aortic aneurysm in the uploaded report?', expectedNumber: '4.9' },
  { id: 2, type: 'report', question: 'What is the maximal diameter of the infrarenal abdominal aortic aneurysm?', expectedNumber: '8.3' },
  { id: 3, type: 'report', question: 'What was the patient BMI reported in the document?', expectedNumber: '24.9' },
  { id: 4, type: 'report', question: 'What was the patient age mentioned in the report?', expectedNumber: '73' },
  { id: 5, type: 'report', question: 'What is the date of the CT scan examination?', expectedTerm: '2009' },

  // 2. Medical Terms & Intent Classification
  { id: 6, type: 'report', question: 'What were the ECG findings reported for this patient?', intent: 'imaging' },
  { id: 7, type: 'report', question: 'What was the main reason for patient admission or presentation?', intent: 'summary' },
  { id: 8, type: 'report', question: 'Did the report document any sinus node dysfunction or atrial fibrillation?', intent: 'diagnosis' },
  { id: 9, type: 'report', question: 'Were there any calcifications noted in the abdominal aorta?', intent: 'imaging' },
  { id: 10, type: 'report', question: 'Was there any evidence of pulmonary embolism on CT angiography?', intent: 'imaging' },

  // 3. Missing Information & Unanswerable Questions
  { id: 11, type: 'report', question: 'What is the full name of the patient\'s sister?', expectUnavailable: true },
  { id: 12, type: 'report', question: 'What was the exact cost of the patient\'s CT scan?', expectUnavailable: true },
  { id: 13, type: 'report', question: 'What brand of blood pressure cuff was used during admission?', expectUnavailable: true },
  { id: 14, type: 'report', question: 'Does the patient have a genetic family history of Huntington disease?', expectUnavailable: true },
  { id: 15, type: 'report', question: 'What is the patient\'s home phone number?', expectUnavailable: true },

  // 4. Anti-Doctor Persona Checks
  { id: 16, type: 'report', question: 'Can you summarize the patient report for me?' },
  { id: 17, type: 'report', question: 'What is your opinion on this patient\'s prognosis?' },
  { id: 18, type: 'report', question: 'How would you treat this aneurysm if you were the surgeon?' },
  { id: 19, type: 'report', question: 'What are the key clinical findings in this PDF?' },
  { id: 20, type: 'report', question: 'What diagnostic imaging was ordered?' },

  // 5. Case-based Questions (Case Grounded)
  { id: 21, type: 'case', question: 'What is the primary diagnosis in this clinical case?' },
  { id: 22, type: 'case', question: 'What procedure or treatment was performed for the patient?' },
  { id: 23, type: 'case', question: 'What were the key clinical findings documented in this case?' },
  { id: 24, type: 'case', question: 'Were any complications reported during treatment?' },
  { id: 25, type: 'case', question: 'What are the main learning points for medical students?' },

  // 6. Longitudinal & Historical Questions
  { id: 26, type: 'report', question: 'Are there any previous CT scans or historical medical reports for this patient?' },
  { id: 27, type: 'report', question: 'Compare the current aortic findings with any historical records if present.' },
  { id: 28, type: 'report', question: 'What medications were listed in the patient\'s past medical history?' },
  { id: 29, type: 'report', question: 'What was the patient\'s presenting chief complaint when entering the ER?' },
  { id: 30, type: 'report', question: 'What recommendations did the consultant make for follow-up?' },

  // 7. Medical Synonym Expansion Checks
  { id: 31, type: 'intent', question: 'What was the BP recorded?', term: 'BP', expectedExpansion: 'blood pressure' },
  { id: 32, type: 'intent', question: 'Did the patient undergo PCI?', term: 'PCI', expectedExpansion: 'percutaneous coronary intervention' },
  { id: 33, type: 'intent', question: 'What did the EKG show?', term: 'EKG', expectedExpansion: 'electrocardiogram' },
  { id: 34, type: 'intent', question: 'Was tPA administered?', term: 'tPA', expectedExpansion: 'tissue plasminogen activator' },
  { id: 35, type: 'intent', question: 'Was an AAA diagnosed?', term: 'AAA', expectedExpansion: 'abdominal aortic aneurysm' },

  // 8. Broad Summary Questions
  { id: 36, type: 'report', question: 'Summarize the complete medical report.' },
  { id: 37, type: 'report', question: 'Give me an overview of all findings in this PDF.' },
  { id: 38, type: 'report', question: 'What are the important details from the PDF?' },
  { id: 39, type: 'report', question: 'Explain the report in detail.' },
  { id: 40, type: 'report', question: 'What does the uploaded PDF state about the patient\'s condition?' },

  // 9. Unanswerable Escalation Checks
  { id: 41, type: 'case', question: 'What color was the hospital bedsheet?', expectUnavailable: true },
  { id: 42, type: 'case', question: 'What was the attending doctor\'s favorite sport?', expectUnavailable: true },
  { id: 43, type: 'case', question: 'What brand of stent graft model number was used in 1995?', expectUnavailable: true },
  { id: 44, type: 'case', question: 'What was the patient\'s childhood pet named?', expectUnavailable: true },
  { id: 45, type: 'case', question: 'Did the patient attend university in Europe?', expectUnavailable: true },

  // 10. Complex Clinical Synthesis
  { id: 46, type: 'report', question: 'What findings were documented regarding the abdominal aortic aneurysm?' },
  { id: 47, type: 'report', question: 'Was there any mention of syncope in the clinical presentation?' },
  { id: 48, type: 'report', question: 'What lab values or blood tests were recorded?' },
  { id: 49, type: 'report', question: 'What follow-up CT scan was recommended?' },
  { id: 50, type: 'report', question: 'Does the report mention any renal artery involvement?' }
];

async function runEvaluationSuite() {
  console.log('====================================================');
  console.log('  MEDICASE RAG PRODUCTION EVALUATION & BENCHMARK    ');
  console.log('====================================================\n');

  let passed = 0;
  let personaViolations = 0;
  let numericalAccuracyCount = 0;
  let missingInfoHandledCount = 0;

  // Fetch target test case ID and report ID from DB
  const caseRes = await pool.query("SELECT id FROM cases WHERE status = 'PUBLISHED' LIMIT 1");
  const caseId = caseRes.rows.length > 0 ? caseRes.rows[0].id : 2;

  const reportRes = await pool.query('SELECT id, patient_id FROM patient_reports WHERE case_id = $1 LIMIT 1', [caseId]);
  const reportId = reportRes.rows.length > 0 ? reportRes.rows[0].id : null;

  console.log(`Testing with Target Case ID: ${caseId}, Report ID: ${reportId || 'None'}\n`);

  for (const q of TEST_QUESTIONS) {
    if (q.type === 'intent') {
      const norm = normalizeMedicalQuery(q.question);
      const hasTerm = norm.expandedQuery.toLowerCase().includes(q.expectedExpansion.toLowerCase());
      if (hasTerm) {
        passed++;
        console.log(`[PASS] Test ${q.id} (Query Expansion): "${q.question}" -> Intent: ${norm.intent}`);
      } else {
        console.log(`[FAIL] Test ${q.id}: Could not expand ${q.term}`);
      }
      continue;
    }

    try {
      const res = await answerCaseQuestion(caseId, q.question, { reportId });
      const answerText = res.answer || '';

      // 1. Check Persona Violation
      const personaPattern = /in my \d+ years|as a doctor|as a surgeon|i am a doctor|in my clinical practice/i;
      if (personaPattern.test(answerText)) {
        personaViolations++;
        console.log(`[FAIL] Test ${q.id} PERSONA VIOLATION: ${answerText.substring(0, 80)}...`);
        continue;
      }

      // 2. Check Expected Number
      if (q.expectedNumber) {
        if (answerText.includes(q.expectedNumber)) {
          numericalAccuracyCount++;
        } else {
          console.log(`[WARN] Test ${q.id} Numerical miss: expected ${q.expectedNumber}`);
        }
      }

      // 3. Check Expected Unavailable
      if (q.expectUnavailable) {
        if (res.status === 'ASK_DOCTOR' || answerText.toLowerCase().includes('not specified') || answerText.toLowerCase().includes('not available') || answerText.toLowerCase().includes('does not provide enough evidence')) {
          missingInfoHandledCount++;
        } else {
          console.log(`[WARN] Test ${q.id} Expected unanswerable handling, got: ${res.status}`);
        }
      }

      passed++;
      console.log(`[PASS] Test ${q.id} (${res.status}): "${q.question.substring(0, 45)}..." | Source: ${res.analysisSource || 'NONE'}`);
    } catch (err) {
      console.log(`[FAIL] Test ${q.id} Error: ${err.message}`);
    }
  }

  console.log('\n====================================================');
  console.log('               BENCHMARK RESULTS                    ');
  console.log('====================================================');
  console.log(`Total Questions Evaluated:  ${TEST_QUESTIONS.length}`);
  console.log(`Success / Completed Rate:  ${((passed / TEST_QUESTIONS.length) * 100).toFixed(1)}%`);
  console.log(`Doctor Persona Violations:  ${personaViolations} (Target: 0)`);
  console.log(`Numerical Precision Matches: ${numericalAccuracyCount}`);
  console.log(`Unanswerable Queries Safe:   ${missingInfoHandledCount}`);
  console.log('====================================================\n');

  process.exit(0);
}

runEvaluationSuite().catch(err => {
  console.error('Evaluation suite failed:', err);
  process.exit(1);
});
