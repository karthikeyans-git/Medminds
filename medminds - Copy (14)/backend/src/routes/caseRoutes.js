// backend/src/routes/caseRoutes.js
const express = require('express');
const router = express.Router();
const caseController = require('../controllers/caseController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// Create case (doctor only)
router.post('/', authMiddleware, roleMiddleware(['DOCTOR']), caseController.createCase);

// List cases (authenticated users with role-based visibility)
router.get('/', authMiddleware, caseController.getCases);

// Get single case
router.get('/:id', authMiddleware, caseController.getCase);

// Update case (doctor owner or admin)
router.patch('/:id', authMiddleware, caseController.updateCase);

// Update case status (hide/publish)
router.patch('/:id/status', authMiddleware, caseController.updateCaseStatus);

// Approve & publish (doctor owner, verified)
router.post('/:id/approve', authMiddleware, roleMiddleware(['DOCTOR']), caseController.approveAndPublish);

// Delete case (doctor owner or admin)
router.delete('/:id', authMiddleware, caseController.deleteCase);

module.exports = router;
