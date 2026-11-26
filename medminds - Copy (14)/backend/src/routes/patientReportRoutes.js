// backend/src/routes/patientReportRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const authMiddleware = require('../middleware/authMiddleware');
const {
  uploadReport,
  getReportsByCase,
  askReportQuestion,
  deleteReport
} = require('../controllers/patientReportController');

// Multer: store file in memory as Buffer (max 20 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

// Multer error handler middleware
function handleMulterError(err, req, res, next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'PDF file exceeds the 20 MB size limit' });
  }
  if (err && err.message === 'Only PDF files are allowed') {
    return res.status(415).json({ message: 'Only PDF files are allowed' });
  }
  next(err);
}

// POST /api/patient-reports/upload — Doctor uploads PDF for a case
router.post(
  '/upload',
  authMiddleware,
  upload.single('report'),
  handleMulterError,
  uploadReport
);

// GET /api/patient-reports/case/:caseId — List reports for a case
router.get(
  '/case/:caseId',
  authMiddleware,
  getReportsByCase
);

// POST /api/patient-reports/:reportId/ask — Student asks question about report
router.post(
  '/:reportId/ask',
  authMiddleware,
  askReportQuestion
);

// DELETE /api/patient-reports/:reportId — Doctor deletes their report
router.delete(
  '/:reportId',
  authMiddleware,
  deleteReport
);

module.exports = router;
