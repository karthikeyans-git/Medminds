// backend/src/routes/questionRoutes.js
const express = require('express');
const router = express.Router();
const questionController = require('../controllers/questionController');
const authMiddleware = require('../middleware/authMiddleware');

// Student submits a question
router.post('/', authMiddleware, questionController.createQuestion);

// Doctor answers a question
router.post('/:id/answer', authMiddleware, questionController.answerQuestion);

// List questions for current user
router.get('/', authMiddleware, questionController.listQuestions);

module.exports = router;
