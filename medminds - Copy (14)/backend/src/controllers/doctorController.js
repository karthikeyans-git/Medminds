// backend/src/controllers/doctorController.js
const pool = require('../config/db');

// Get doctor profile (self or admin)
const getDoctorProfile = async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query('SELECT * FROM doctor_profiles WHERE user_id = $1', [userId]);
    if (!result.rows.length) return res.status(404).json({ message: 'Doctor profile not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Get doctor profile error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { getDoctorProfile };
