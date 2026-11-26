// backend/src/routes/commentRoutes.js
const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// Get comments for a case (any authenticated user)
router.get('/case/:caseId', authMiddleware, commentController.getComments);

// Add comment (student, doctor, admin)
router.post('/', authMiddleware, commentController.addComment);

// Edit comment (owner only)
router.patch('/:id', authMiddleware, commentController.editComment);

// Delete comment (owner or admin)
router.delete('/:id', authMiddleware, commentController.deleteComment);

module.exports = router;
