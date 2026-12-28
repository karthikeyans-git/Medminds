export const INITIAL_USERS = [
  {
    id: "usr_admin",
    role: "ADMIN",
    name: "Dr. Medical Admin",
    email: "admin@medicase.edu",
    password: "admin",
    profilePhoto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80",
    status: "ACTIVE",
    createdAt: "2026-01-10T10:00:00Z"
  },
  {
    id: "usr_doc_arun",
    role: "DOCTOR",
    name: "Dr. Arun Kumar",
    email: "arun.kumar@aiims.edu",
    password: "doctor123",
    licenseId: "MCI-IND-2018-88492",
    registrationAuthority: "Medical Council of India (MCI)",
    specialty: "Cardiology",
    phone: "+91 98765 43210",
    bio: "Senior Interventional Cardiologist at AIIMS New Delhi with 12+ years clinical experience in acute coronary syndromes.",
    profilePhoto: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80",
    verificationStatus: "VERIFIED",
    verifiedAt: "2026-01-15T09:30:00Z",
    status: "ACTIVE",
    createdAt: "2026-01-12T08:00:00Z"
  },
  {
    id: "usr_doc_vikram",
    role: "DOCTOR",
    name: "Dr. Vikram Seth",
    email: "vikram.seth@fortis.org",
    password: "doctor123",
    licenseId: "DMC-2015-44910",
    registrationAuthority: "Delhi Medical Council (DMC)",
    specialty: "Orthopedics",
    phone: "+91 98111 22334",
    bio: "Consultant Orthopedic Surgeon specializing in complex trauma reconstruction.",
    profilePhoto: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=250&q=80",
    verificationStatus: "VERIFIED",
    verifiedAt: "2026-01-18T11:00:00Z",
    status: "ACTIVE",
    createdAt: "2026-01-16T14:20:00Z"
  },
  {
    id: "usr_doc_neha",
    role: "DOCTOR",
    name: "Dr. Neha Sharma",
    email: "neha.sharma@nimhans.ac.in",
    password: "doctor123",
    licenseId: "KMC-2021-99214",
    registrationAuthority: "Karnataka Medical Council",
    specialty: "Neurology",
    phone: "+91 97400 55667",
    bio: "Stroke & Vascular Neurologist focused on acute ischemic stroke management.",
    profilePhoto: "https://images.unsplash.com/photo-1594824813566-78a93272d3d9?auto=format&fit=crop&w=250&q=80",
    verificationStatus: "PENDING",
    verifiedAt: null,
    status: "ACTIVE",
    createdAt: "2026-02-01T16:45:00Z"
  },
  {
    id: "usr_student_priya",
    role: "STUDENT",
    name: "Priya Patel",
    email: "priya.p@student.aiims.edu",
    password: "student123",
    rollNumber: "AIIMS-MBBS-2023-042",
    college: "All India Institute of Medical Sciences (AIIMS), New Delhi",
    course: "MBBS",
    year: "3rd Year",
    profilePhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80",
    status: "ACTIVE",
    createdAt: "2026-01-20T10:00:00Z"
  },
  {
    id: "usr_student_karthik",
    role: "STUDENT",
    name: "Karthik Verma",
    email: "karthik.v@kmc.manipal.edu",
    password: "student123",
    rollNumber: "KMC-2022-118",
    college: "Kasturba Medical College (KMC), Manipal",
    course: "MBBS",
    year: "Final Year",
    profilePhoto: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=250&q=80",
    status: "ACTIVE",
    createdAt: "2026-01-22T14:10:00Z"
  }
];

export const INITIAL_CASES = [
  {
    id: "case_cardio_01",
    doctorId: "usr_doc_arun",
    doctorName: "Dr. Arun Kumar",
    doctorSpecialty: "Cardiology",
    doctorVerificationStatus: "VERIFIED",
    doctorPhoto: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80",
    title: "Acute Inferior Wall ST-Elevation Myocardial Infarction (STEMI) with Right Ventricular Involvement",
    specialty: "Cardiology",
    isDemo: true,
    patientPresentation: "A 58-year-old male presented with severe retrosternal crushing chest pain radiating to the jaw and left arm, ongoing for 2.5 hours, accompanied by diaphoresis, nausea, and marked hypotension (BP 84/52 mmHg, HR 52 bpm).",
    relevantHistory: "Heavy tobacco use (25 pack-years) and untreated hypertension.",
    diagnosis: "Acute Inferior-Right Ventricular ST-Elevation Myocardial Infarction (STEMI)",
    keyFindings: [
      "ECG: 3mm ST-elevation in leads II, III, aVF with reciprocal depression in I and aVL.",
      "Right-sided ECG (V4R): 2mm ST-elevation confirming Right Ventricular Infarction.",
      "Troponin-I elevated at 14.8 ng/mL."
    ],
    decisionPoints: [
      {
        id: "dec_1",
        question: "Given severe hypotension (BP 84/52 mmHg) and RV infarction, what is the initial fluid/hemodynamic management strategy before PCI?",
        options: [
          "Administer high-dose Nitroglycerin sublingually to relieve chest pain.",
          "Rapid intravenous normal saline fluid bolus (500-1000 mL) to increase RV preload.",
          "Immediate intravenous furosemide to reduce preload.",
          "Start high-dose beta-blocker infusion immediately."
        ],
        correctOptionIndex: 1,
        explanation: "In Right Ventricular infarction, RV output is preload-dependent. Vasodilators (nitrates) and diuretics are strictly contraindicated as they precipitate severe hypotension. Volume expansion with normal saline boluses is essential to optimize RV filling pressures."
      }
    ],
    procedureTreatment: "Primary Percutaneous Coronary Intervention (PCI) performed via right radial approach. Drug-Eluting Stent (DES) deployed in Right Coronary Artery (RCA). Preload restored with 1.5L IV saline.",
    complications: "Transient sinus bradycardia during RCA balloon inflation, resolved spontaneously.",
    outcome: "Immediate resolution of chest pain and ST-segment normalization >70%. Hemodynamics stabilized (BP 118/74 mmHg).",
    learningPoints: [
      "Always record right-sided lead V4R in any inferior STEMI to rule out RV involvement.",
      "Avoid nitrates, morphine, and diuretics in RV myocardial infarction due to preload dependence.",
      "Aggressive IV fluid hydration is essential for stabilizing RV STEMI hypotension."
    ],
    keywords: ["STEMI", "Right Ventricular Infarction", "Primary PCI", "Preload Dependence"],
    status: "PUBLISHED",
    viewsCount: 142,
    likesCount: 38,
    createdAt: "2026-02-10T11:00:00Z"
  },
  {
    id: "case_ortho_01",
    doctorId: "usr_doc_vikram",
    doctorName: "Dr. Vikram Seth",
    doctorSpecialty: "Orthopedics",
    doctorVerificationStatus: "VERIFIED",
    doctorPhoto: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=250&q=80",
    title: "Open Gustilo-Anderson Grade IIIB Tibia-Fibula Diaphyseal Fracture Managed with Staged Reconstruction",
    specialty: "Orthopedics",
    isDemo: true,
    patientPresentation: "A 29-year-old male motorcyclist presented following a road traffic accident with severe left leg pain, deformity, and a 7cm anterior tibial wound with bone exposure and soil contamination.",
    relevantHistory: "Previously healthy, non-smoker.",
    diagnosis: "Open Left Tibial Shaft Fracture (Gustilo-Anderson Grade IIIB)",
    keyFindings: [
      "X-Ray: Comminuted mid-shaft tibia and fibula fracture with displacement.",
      "Distal pulses intact (5/5). Peroneal nerve sensation preserved.",
      "7cm open wound over anterior tibia with periosteal stripping."
    ],
    decisionPoints: [
      {
        id: "dec_2",
        question: "What is the critical emergency room priority for an open Gustilo-Anderson IIIB fracture?",
        options: [
          "Immediate broad-spectrum IV antibiotics, tetanus toxoid, sterile dressing, and splinting.",
          "Apply definitive internal plate fixation in the ER immediately.",
          "Apply tight compressive elastic bandage without wound irrigation.",
          "Primary skin closure with tight sutures in the ER."
        ],
        correctOptionIndex: 0,
        explanation: "Immediate broad-spectrum IV antibiotics within 3 hours significantly decrease deep infection rates. Tetanus prophylaxis, superficial debridement, sterile dressing, and rigid splinting are mandatory initial steps."
      }
    ],
    procedureTreatment: "Emergency operative debridement within 6 hours. Delta-frame External Fixator. Stage 2 (Day 5): Gastrocnemius muscle flap + reamed intramedullary tibial nailing (IMN).",
    complications: "No pin-tract infection or compartment syndrome.",
    outcome: "Full clinical and radiographic union achieved at 22 weeks. Patient ambulating full weight-bearing.",
    learningPoints: [
      "Open fracture antibiotic administration target is <1 hour from arrival.",
      "Gustilo Grade IIIB fractures require staged orthoplastic co-management for early soft tissue coverage.",
      "Never perform primary wound closure over contaminated high-energy open fractures."
    ],
    keywords: ["Gustilo Grade IIIB", "Open Tibia Fracture", "External Fixation", "IMN"],
    status: "PUBLISHED",
    viewsCount: 188,
    likesCount: 52,
    createdAt: "2026-02-18T09:30:00Z"
  },
  {
    id: "case_neuro_01",
    doctorId: "usr_doc_arun",
    doctorName: "Dr. Arun Kumar",
    doctorSpecialty: "Cardiology",
    doctorVerificationStatus: "VERIFIED",
    doctorPhoto: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80",
    title: "Acute Ischemic Stroke Secondary to Middle Cerebral Artery (MCA) Occlusion",
    specialty: "Neurology",
    isDemo: true,
    patientPresentation: "A 64-year-old female arrived at the ED with sudden onset right-sided hemiparesis (power 1/5) and expressive aphasia that began 90 minutes prior. NIHSS score on arrival was 16.",
    relevantHistory: "Atrial fibrillation on irregular anticoagulation.",
    diagnosis: "Acute Ischemic Stroke (Left MCA Cardioembolic Occlusion)",
    keyFindings: [
      "Non-contrast CT: Early ischemic changes in left insular ribbon; no intracranial hemorrhage.",
      "CTA: Occlusion of the proximal M1 segment of left MCA."
    ],
    decisionPoints: [
      {
        id: "dec_3",
        question: "Patient is within 90 minutes of onset and CT rules out hemorrhage. What is the immediate intervention?",
        options: [
          "Initiate IV Tissue Plasminogen Activator (tPA) and prepare for mechanical thrombectomy.",
          "Dual antiplatelet therapy only and floor transfer.",
          "Perform immediate surgical decompressive craniectomy.",
          "Wait 24 hours to repeat CT brain."
        ],
        correctOptionIndex: 0,
        explanation: "Intravenous thrombolysis (IV Alteplase) within the 4.5-hour window combined with mechanical thrombectomy for large vessel occlusion is the gold standard stroke protocol."
      }
    ],
    procedureTreatment: "IV r-tPA initiated at 110 minutes. Mechanical thrombectomy performed with stent retriever achieving complete TICI 3 recanalization.",
    complications: "No hemorrhagic transformation.",
    outcome: "NIHSS reduced from 16 to 2 at discharge with restored speech.",
    learningPoints: [
      "Door-to-needle time <45 minutes is vital for penumbra preservation.",
      "CT Angiography identifies large vessel occlusion suitable for mechanical thrombectomy.",
      "Intracranial hemorrhage must be ruled out with non-contrast CT prior to thrombolysis."
    ],
    keywords: ["Acute Ischemic Stroke", "tPA", "Mechanical Thrombectomy", "MCA Occlusion"],
    status: "PUBLISHED",
    viewsCount: 210,
    likesCount: 65,
    createdAt: "2026-02-14T14:15:00Z"
  }
];

export const INITIAL_QUESTIONS = [
  {
    id: "q_1",
    caseId: "case_cardio_01",
    caseTitle: "Acute Inferior Wall STEMI...",
    studentId: "usr_student_priya",
    studentName: "Priya Patel",
    studentCollege: "AIIMS New Delhi",
    doctorId: "usr_doc_arun",
    question: "Dr. Arun, why is IV fluid hydration prioritized over nitrates in right ventricular STEMI?",
    status: "answered",
    doctorAnswer: "Because the ischemic right ventricle is preload-dependent to push blood into the lungs. Nitrates reduce venodilatory preload, causing severe hypotension.",
    answeredAt: "2026-02-12T10:15:00Z",
    createdAt: "2026-02-11T18:00:00Z"
  }
];

export const INITIAL_MESSAGES = [
  {
    id: "msg_1",
    conversationId: "conv_priya_arun",
    senderId: "usr_student_priya",
    receiverId: "usr_doc_arun",
    senderName: "Priya Patel",
    senderRole: "STUDENT",
    content: "Respected Dr. Arun, I read your inferior STEMI case report and found it extremely illuminating for our cardiology rotation.",
    createdAt: "2026-02-12T14:00:00Z",
    read: true
  },
  {
    id: "msg_2",
    conversationId: "conv_priya_arun",
    senderId: "usr_doc_arun",
    receiverId: "usr_student_priya",
    senderName: "Dr. Arun Kumar",
    senderRole: "DOCTOR",
    content: "Hello Priya! Thank you. Feel free to reach out anytime with questions about ECG interpretation or clinical decision making.",
    createdAt: "2026-02-12T14:30:00Z",
    read: true
  }
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: "notif_1",
    userId: "usr_doc_neha",
    userRole: "DOCTOR",
    title: "Verification Status",
    message: "Your medical registration license ID (KMC-2021-99214) is currently under review by the Administrator.",
    type: "SYSTEM",
    read: false,
    createdAt: "2026-02-01T16:46:00Z"
  },
  {
    id: "notif_2",
    userId: "usr_student_priya",
    userRole: "STUDENT",
    title: "Doctor Answered Your Question",
    message: "Dr. Arun Kumar answered your question regarding 'Acute Inferior Wall STEMI'.",
    type: "QUESTION_ANSWERED",
    linkCaseId: "case_cardio_01",
    read: false,
    createdAt: "2026-02-12T10:15:00Z"
  },
  {
    id: "notif_3",
    userId: "usr_admin",
    userRole: "ADMIN",
    title: "New Doctor Verification Request",
    message: "Dr. Neha Sharma submitted License KMC-2021-99214 for admin verification.",
    type: "VERIFICATION_REQUEST",
    read: false,
    createdAt: "2026-02-01T16:45:00Z"
  }
];

export const INITIAL_REPORTS = [
  {
    id: "rep_101",
    reporterId: "usr_student_karthik",
    reporterName: "Karthik Verma",
    targetType: "COMMENT", // "COMMENT" | "CASE" | "USER"
    targetId: "cmt_demo_spam",
    targetContent: "Check out this non-medical exam link: spam.com",
    reason: "Spam / Non-medical commercial content",
    status: "PENDING",
    createdAt: "2026-02-20T11:00:00Z"
  }
];
