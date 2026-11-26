// backend/src/routes/doctorRoutes.js
const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// Get own doctor profile (doctor must be authenticated)
router.get('/me', authMiddleware, roleMiddleware(['DOCTOR']), doctorController.getDoctorProfile);

module.exports = router;
