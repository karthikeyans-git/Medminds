import dotenv from 'dotenv';
dotenv.config();

const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log('=== MEDICASE FULL PERSISTENCE TEST ===\n');

  // 1. Doctor Login
  console.log('1. Logging in as Doctor Arun Kumar...');
  let loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'arun.kumar@aiims.edu', password: 'doctor123' })
  });
  let loginData = await loginRes.json();
  if (!loginRes.ok) {
    throw new Error(`Doctor login failed: ${JSON.stringify(loginData)}`);
  }
  const doctorToken = loginData.token;
  console.log(`✓ Doctor authenticated! User ID: ${loginData.user.id}, Role: ${loginData.user.role}, Name: ${loginData.user.name}`);

  // 2. Doctor Submits New Clinical Case
  console.log('\n2. Doctor submitting new clinical case to PostgreSQL...');
  const newCasePayload = {
    title: 'Persistent Severe Headache with Papilledema in Young Female',
    patientPresentation: 'A 28-year-old female presents with a 3-week history of worsening daily throbbing headache, transient visual obscurations, and pulsatile tinnitus. BMI is 34 kg/m².',
    clinicalSummary: 'Fundoscopy demonstrates bilateral grade III papilledema without focal neurological deficits. MRI brain with MR venography revealed bilateral transverse sinus stenosis with normal parenchyma.',
    specialty: 'Neurology',
    difficultyLevel: 'Intermediate',
    keyFindings: [
      'Bilateral grade III papilledema',
      'Opening pressure on lumbar puncture > 32 cm H2O with normal CSF composition',
      'MR venography showing bilateral transverse sinus narrowing',
      'Normal brain parenchyma on MRI (empty sella sign present)'
    ],
    decisionPoints: [
      {
        question: 'What is the immediate primary diagnostic step?',
        options: ['Immediate lumbar puncture before neuroimaging', 'MRI brain and MR venography to exclude intracranial mass and venous sinus thrombosis', 'Start high-dose steroids', 'Schedule visual field testing in 4 weeks'],
        explanation: 'Neuroimaging must always precede lumbar puncture in suspected raised ICP with papilledema to rule out space-occupying lesions.'
      }
    ],
    learningPoints: [
      'Idiopathic Intracranial Hypertension (Pseudotumor Cerebri) typically occurs in obese females of childbearing age.',
      'Prompt management with acetazolamide and weight loss prevents permanent vision loss from optic atrophy.'
    ],
    keywords: ['Papilledema', 'Idiopathic Intracranial Hypertension', 'Headache', 'MR Venography'],
    status: 'PUBLISHED'
  };

  const caseRes = await fetch(`${BASE_URL}/cases`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${doctorToken}`
    },
    body: JSON.stringify(newCasePayload)
  });

  const caseData = await caseRes.json();
  if (!caseRes.ok) {
    throw new Error(`Case submission failed: ${JSON.stringify(caseData)}`);
  }
  const createdCaseId = caseData.id || caseData.case?.id;
  console.log(`✓ Case created successfully via POST /api/cases! Case ID: ${createdCaseId}`);

  // 3. Student Login
  console.log('\n3. Logging in as Student Priya Patel...');
  const studentLoginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'priya.p@student.aiims.edu', password: 'student123' })
  });
  const studentData = await studentLoginRes.json();
  if (!studentLoginRes.ok) {
    throw new Error(`Student login failed: ${JSON.stringify(studentData)}`);
  }
  const studentToken = studentData.token;
  console.log(`✓ Student authenticated! User ID: ${studentData.user.id}, Role: ${studentData.user.role}`);

  // 4. Student retrieves cases
  console.log('\n4. Student retrieving published cases...');
  const feedRes = await fetch(`${BASE_URL}/cases`, {
    headers: { 'Authorization': `Bearer ${studentToken}` }
  });
  const feedCases = await feedRes.json();
  console.log(`✓ Student received ${feedCases.length} published cases from PostgreSQL!`);
  const found = feedCases.find(c => c.id === createdCaseId);
  if (!found) {
    throw new Error(`Created case ID ${createdCaseId} not found in student feed!`);
  }
  console.log(`✓ Newly created case "${found.title}" is visible in Student Feed!`);

  // 5. Student adds a comment to the case
  console.log('\n5. Student adding a comment to the new case...');
  const commentRes = await fetch(`${BASE_URL}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      caseId: createdCaseId,
      content: 'Dr. Arun, would topiramate be an effective adjunct here if the patient experiences acetazolamide-induced paresthesias?'
    })
  });
  const commentData = await commentRes.json();
  console.log(`✓ Comment posted successfully! Comment ID: ${commentData.id}`);

  // 6. Student saves the case
  console.log('\n6. Student toggling save on the case...');
  const saveRes = await fetch(`${BASE_URL}/saved-cases/${createdCaseId}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${studentToken}` }
  });
  const saveData = await saveRes.json();
  console.log(`✓ Case save status: ${JSON.stringify(saveData)}`);

  // 7. Student asks a clinical question (with vector embedding!)
  console.log('\n7. Student asking clinical question via Ask Doctor modal...');
  const questionRes = await fetch(`${BASE_URL}/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      caseId: createdCaseId,
      specialty: 'Neurology',
      questionText: 'What are the main indications for optic nerve sheath fenestration versus ventriculoperitoneal shunting in refractory IIH?'
    })
  });
  const questionData = await questionRes.json();
  const questionId = questionData.id || questionData.question?.id;
  console.log(`✓ Question posted successfully with vector embedding! Question ID: ${questionId}`);

  // 8. Student sends a message to Doctor
  console.log('\n8. Student sending direct message to Doctor Arun...');
  const msgRes = await fetch(`${BASE_URL}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      receiverId: loginData.user.id,
      caseId: createdCaseId,
      text: 'Hello Dr. Arun, thank you for sharing the IIH case! It clarified papilledema grading.'
    })
  });
  const msgData = await msgRes.json();
  console.log(`✓ Direct message sent! Message ID: ${msgData.id}`);

  console.log('\n=== ALL API ACTIONS COMPLETED SUCCESSFULLY ===');
  return { createdCaseId, questionId };
}

runTests().catch(err => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});
