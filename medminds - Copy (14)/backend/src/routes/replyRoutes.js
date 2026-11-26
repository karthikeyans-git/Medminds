// backend/src/routes/replyRoutes.js
const express = require('express');
const router = express.Router();
const replyController = require('../controllers/commentReplyController');
const authMiddleware = require('../middleware/authMiddleware');

// Get replies for a comment
router.get('/comment/:commentId', authMiddleware, replyController.getReplies);

// Add a reply
router.post('/', authMiddleware, replyController.addReply);

// Edit a reply
router.patch('/:id', authMiddleware, replyController.editReply);

// Delete a reply
router.delete('/:id', authMiddleware, replyController.deleteReply);

module.exports = router;
