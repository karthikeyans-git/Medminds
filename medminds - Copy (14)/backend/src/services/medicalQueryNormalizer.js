// backend/src/services/medicalQueryNormalizer.js
// Query Understanding, Classification, Abbreviation Normalization, and Concept Expansion (CRITICAL FIX #6)

const MEDICAL_SYNONYMS = {
  'bp': ['blood pressure', 'systolic blood pressure', 'diastolic blood pressure', 'sbp', 'dbp', 'vital signs', 'mmhg'],
  'bp rate': ['blood pressure', 'systolic blood pressure', 'diastolic blood pressure', 'sbp', 'dbp', 'vital signs', 'mmhg'],
  'blood pressure': ['bp', 'systolic', 'diastolic', 'sbp', 'dbp', 'vital signs', 'mmhg'],
  'hr': ['heart rate', 'pulse', 'bpm', 'rhythm', 'vital signs'],
  'heart rate': ['hr', 'pulse', 'bpm', 'rhythm', 'vital signs'],
  'spo2': ['oxygen saturation', 'o2 saturation', 'saO2', 'pulse oximetry', 'vital signs'],
  'oxygen saturation': ['spo2', 'o2 sat', 'saO2', 'pulse oximetry'],
  'ecg': ['ekg', 'electrocardiogram', 'rhythm', 'sinus rhythm', 'st segment', 'qt interval'],
  'ekg': ['ecg', 'electrocardiogram', 'rhythm', 'sinus rhythm', 'st segment'],
  'hb': ['hgb', 'hemoglobin', 'cbc', 'anemia', 'g/dl'],
  'hemoglobin': ['hb', 'hgb', 'cbc', 'g/dl'],
  'wbc': ['white blood cell', 'leukocyte', 'cbc'],
  'ct': ['computed tomography', 'ct scan', 'imaging', 'scan'],
  'mri': ['magnetic resonance imaging', 'imaging', 'scan'],
  'x-ray': ['xray', 'radiograph', 'chest x-ray', 'cxr'],
  'cxr': ['chest x-ray', 'radiograph', 'x-ray'],
  'aaa': ['abdominal aortic aneurysm', 'aneurysm', 'infrarenal'],
  'mi': ['myocardial infarction', 'heart attack', 'st elevation', 'stemi', 'nstemi'],
  'tpa': ['alteplase', 'thrombolytic', 'tissue plasminogen activator'],
  'pci': ['percutaneous coronary intervention', 'angioplasty', 'stent']
};

/**
 * Classify question intent.
 */
function classifyQuery(question) {
  const q = question.toLowerCase();
  const categories = [];

  if (/\b(bp|blood pressure|sbp|dbp|hr|heart rate|temp|temperature|spo2|hb|hemoglobin|wbc|bmi|height|weight|dosage|dose|mg|mmhg|cm|g\/dl|bpm)\b/i.test(q)) {
    categories.push('numerical');
    categories.push('exact_fact');
  }

  if (/\b(medication|medications|drug|drugs|prescribed|dose|dosage|pill|tablet|statin|aspirin|tpa|antibiotic)\b/i.test(q)) {
    categories.push('medication');
  }

  if (/\b(lab|labs|laboratory|test|tests|cbc|electrolyte|troponin|d-dimer|hemoglobin|wbc|blood)\b/i.test(q)) {
    categories.push('laboratory');
  }

  if (/\b(ecg|ekg|ct|mri|x-ray|xray|ultrasound|imaging|scan|radiograph)\b/i.test(q)) {
    categories.push('imaging');
  }

  if (/\b(diagnosis|diagnose|diagnosed|impression|condition)\b/i.test(q)) {
    categories.push('diagnosis');
  }

  if (/\b(treatment|procedure|surgery|managed|management|operation|intervention|repaired)\b/i.test(q)) {
    categories.push('treatment');
  }

  if (/\b(previous|prior|history|changed|change|comparison|compare|longitudinal|trend|over time|last report|earlier)\b/i.test(q)) {
    categories.push('longitudinal');
    categories.push('comparison');
  }

  if (/\b(summarize|summary|overview|all findings|complete report|explain report|details)\b/i.test(q)) {
    categories.push('summary');
  }

  if (categories.length === 0) {
    categories.push('general_clinical');
  }

  return categories;
}

/**
 * Expand search query terms using medical dictionary and normalization.
 */
function normalizeAndExpandQuery(question) {
  if (!question || typeof question !== 'string') {
    return {
      originalQuery: '',
      normalizedQuery: '',
      expandedTerms: [],
      categories: ['general_clinical'],
      isNumerical: false
    };
  }

  const originalQuery = question.trim();
  const qLower = originalQuery.toLowerCase();
  const categories = classifyQuery(qLower);
  const isNumerical = categories.includes('numerical');

  const termsSet = new Set();
  termsSet.add(qLower);

  // Match medical terms
  for (const [key, synonyms] of Object.entries(MEDICAL_SYNONYMS)) {
    const regex = new RegExp(`\\b${key}\\b`, 'i');
    if (regex.test(qLower)) {
      synonyms.forEach(syn => termsSet.add(syn));
    }
  }

  const expandedTerms = Array.from(termsSet);
  const normalizedQuery = expandedTerms.join(' ');

  return {
    originalQuery,
    normalizedQuery,
    expandedTerms,
    categories,
    isNumerical
  };
}

/**
 * Standardized medical query normalizer helper.
 */
function normalizeMedicalQuery(question) {
  const result = normalizeAndExpandQuery(question);
  return {
    originalQuery: result.originalQuery,
    expandedQuery: result.normalizedQuery,
    intent: result.categories[0] || 'general',
    synonyms: result.expandedTerms,
    isNumerical: result.isNumerical
  };
}

module.exports = {
  MEDICAL_SYNONYMS,
  classifyQuery,
  normalizeAndExpandQuery,
  normalizeMedicalQuery
};
