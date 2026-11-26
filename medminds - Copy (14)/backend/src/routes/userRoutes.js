// backend/src/routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// List users (authenticated users for messaging and admin)
router.get('/', authMiddleware, userController.getAllUsers);

// Get single user
router.get('/:id', authMiddleware, userController.getUser);

// Suspend or restore user status (Admin only)
router.patch('/:id/status', authMiddleware, roleMiddleware(['ADMIN']), userController.updateUserStatus);

module.exports = router;
