// backend/src/services/pdfService.js
// Enhanced PDF text extraction, page-accurate sectioning, table preservation, and scanned PDF detection

const { PDFParse } = require('pdf-parse');

const DEFAULT_CHUNK_SIZE = 400;      // target words per chunk
const DEFAULT_CHUNK_OVERLAP = 60;    // overlapping words between chunks

/**
 * Extract raw text from a PDF buffer page-by-page using pdf-parse.
 * Preserves exact page boundaries (CRITICAL FIX #4).
 *
 * @param {Buffer} pdfBuffer - The uploaded PDF file buffer
 * @returns {Promise<{ text: string, numPages: number, pages: Array<{ pageNumber: number, text: string }> }>}
 */
async function extractTextFromPDF(pdfBuffer) {
  if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.length === 0) {
    throw new Error('Invalid PDF buffer provided');
  }

  const parser = new PDFParse({ data: pdfBuffer });
  try {
    const data = await parser.getText();

    if (!data || typeof data.text !== 'string') {
      throw new Error('pdf-parse did not return text content');
    }

    const pages = (data.pages && Array.isArray(data.pages) && data.pages.length > 0)
      ? data.pages.map((p, idx) => ({
          pageNumber: p.num || (idx + 1),
          text: p.text || ''
        }))
      : [{ pageNumber: 1, text: data.text }];

    return {
      text: data.text,
      numPages: data.total || pages.length,
      pages
    };
  } finally {
    try {
      await parser.destroy();
    } catch (_) {}
  }
}

/**
 * Clean PDF text while preserving medical numbers, units, table structures, and punctuation.
 * (CRITICAL FIX #8 & #18)
 *
 * @param {string} rawText
 * @returns {string}
 */
function cleanPDFText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove control characters except tab and newline
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    // Normalize non-breaking spaces
    .replace(/[\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000]/g, ' ')
    // Keep table structures (convert multi-spaces to single space or keep pipes)
    .replace(/[ \t]+/g, ' ')
    // Collapse 3+ newlines to 2
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Detect medical section headings.
 *
 * @param {string} line
 * @returns {string|null}
 */
function detectSection(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Numbered or capital heading, e.g., "1. LABORATORY RESULTS", "CLINICAL IMPRESSION:"
  const numMatch = trimmed.match(/^(\d+\.\s+[A-Za-z0-9\s,&'\-\/]+)/);
  if (numMatch && numMatch[1].length < 90) {
    return numMatch[1].replace(/:$/, '').trim();
  }

  const commonSections = [
    'LABORATORY RESULTS', 'INVESTIGATIONS', 'VITAL SIGNS', 'CLINICAL HISTORY',
    'PATIENT DEMOGRAPHICS', 'IMPRESSION', 'DIAGNOSIS', 'RECOMMENDATIONS',
    'PHYSICAL EXAMINATION', 'MEDICATIONS', 'SUMMARY', 'ECG FINDINGS',
    'IMAGING REPORT', 'CHEST X-RAY', 'CT SCAN', 'LABORATORY', 'PLAN'
  ];

  const upper = trimmed.toUpperCase();
  for (const sec of commonSections) {
    if (upper.includes(sec)) {
      return sec;
    }
  }

  if (trimmed.length < 70 && (trimmed === upper || trimmed.endsWith(':'))) {
    return trimmed.replace(/:$/, '').trim();
  }

  return null;
}

/**
 * Page-aware, section-aware chunking algorithm (CRITICAL FIX #3 & #4).
 *
 * @param {Array<{ pageNumber: number, text: string }>|string} input - Pages array or single text string
 * @param {number} numPages
 * @param {Object} [options]
 * @returns {Array<{ chunkIndex: number, chunkText: string, pageNumber: number, sectionName: string|null }>}
 */
function chunkText(input, numPages, options = {}) {
  const chunkSize = options.chunkSize || DEFAULT_CHUNK_SIZE;
  const overlap = options.overlap || DEFAULT_CHUNK_OVERLAP;

  let pages = [];
  if (Array.isArray(input)) {
    pages = input.map(p => ({
      pageNumber: p.pageNumber,
      text: cleanPDFText(p.text)
    }));
  } else if (typeof input === 'string' && input.trim()) {
    pages = [{ pageNumber: 1, text: cleanPDFText(input) }];
  } else {
    return [];
  }

  const chunks = [];
  let chunkIndex = 0;
  let currentSection = null;

  for (const page of pages) {
    if (!page.text || !page.text.trim()) continue;

    const paragraphs = page.text.split(/\n\n+/);
    let wordBuffer = [];

    const flushChunk = () => {
      if (wordBuffer.length === 0) return;
      const text = wordBuffer.join(' ').trim();
      if (text.length < 20) return; // skip tiny fragments

      chunks.push({
        chunkIndex,
        chunkText: text,
        pageNumber: page.pageNumber, // EXACT page number preserved
        sectionName: currentSection || null
      });
      chunkIndex++;
    };

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) continue;

      const lines = trimmed.split('\n');
      const detected = detectSection(lines[0].trim());
      if (detected) {
        currentSection = detected;
      }

      const words = trimmed.split(/\s+/).filter(Boolean);
      for (const word of words) {
        wordBuffer.push(word);

        if (wordBuffer.length >= chunkSize) {
          flushChunk();
          wordBuffer = wordBuffer.slice(-overlap);
        }
      }
    }

    if (wordBuffer.length > 0) {
      flushChunk();
      wordBuffer = [];
    }
  }

  return chunks;
}

/**
 * Full PDF processing pipeline with Scanned/Image PDF detection (CRITICAL FIX #19).
 *
 * @param {Buffer} pdfBuffer
 * @param {Object} [options]
 * @returns {Promise<{ numPages: number, totalCharacters: number, chunks: Array }>}
 */
async function processPDF(pdfBuffer, options = {}) {
  const { text: rawText, numPages, pages } = await extractTextFromPDF(pdfBuffer);
  const cleanedText = cleanPDFText(rawText);

  // Scanned PDF / Insufficient Text Detection (CRITICAL FIX #19)
  if (!cleanedText || cleanedText.replace(/[^a-zA-Z0-9]/g, '').length < 40) {
    const ocrErr = new Error('Text extraction was insufficient; OCR is required.');
    ocrErr.code = 'OCR_REQUIRED';
    ocrErr.status = 422;
    throw ocrErr;
  }

  const chunks = chunkText(pages && pages.length > 0 ? pages : cleanedText, numPages, options);

  if (chunks.length === 0) {
    throw new Error('PDF text could not be split into valid chunks');
  }

  return {
    numPages,
    totalCharacters: cleanedText.length,
    chunks
  };
}

module.exports = {
  extractTextFromPDF,
  cleanPDFText,
  detectSection,
  chunkText,
  processPDF
};
