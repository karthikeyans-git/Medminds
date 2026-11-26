// backend/src/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

// Register endpoints
router.post('/register/student', authController.registerStudent);
router.post('/register/doctor', authController.registerDoctor);

// Login
router.post('/login', authController.login);

// Me (protected)
router.get('/me', authMiddleware, authController.me);

module.exports = router;
