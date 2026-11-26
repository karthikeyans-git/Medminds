// backend/src/controllers/userController.js
const pool = require('../config/db');

const formatUserRow = (row) => {
  if (!row) return null;

  const defaultPhoto = row.role === 'DOCTOR'
    ? 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80'
    : (row.role === 'ADMIN'
      ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'
      : 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80');

  return {
    ...row,
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status || 'ACTIVE',
    profilePhoto: row.profile_photo || defaultPhoto,
    profile_photo: row.profile_photo || defaultPhoto,
    createdAt: row.created_at,
    created_at: row.created_at,
    licenseId: row.license_id || null,
    license_id: row.license_id || null,
    registrationAuthority: row.registration_authority || null,
    registration_authority: row.registration_authority || null,
    specialty: row.doctor_specialty || null,
    phone: row.phone || null,
    bio: row.bio || null,
    verificationStatus: row.verification_status || (row.role === 'DOCTOR' ? 'PENDING' : null),
    verification_status: row.verification_status || (row.role === 'DOCTOR' ? 'PENDING' : null),
    verifiedAt: row.verified_at || null,
    verified_at: row.verified_at || null,
    rollNumber: row.roll_number || null,
    roll_number: row.roll_number || null,
    college: row.college || null,
    course: row.course || null,
    year: row.academic_year || null,
    academicYear: row.academic_year || null,
    academic_year: row.academic_year || null
  };
};

// Get all users (admin or authenticated)
const getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, u.profile_photo, u.status, u.created_at, u.updated_at,
             dp.license_id, dp.registration_authority, dp.specialty as doctor_specialty, dp.phone, dp.bio, dp.verification_status, dp.verified_at,
             sp.roll_number, sp.college, sp.course, sp.academic_year
      FROM users u
      LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      ORDER BY u.id ASC
    `);
    res.json(result.rows.map(formatUserRow));
  } catch (err) {
    console.error('Get all users error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get single user profile
const getUser = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, u.profile_photo, u.status, u.created_at, u.updated_at,
             dp.license_id, dp.registration_authority, dp.specialty as doctor_specialty, dp.phone, dp.bio, dp.verification_status, dp.verified_at,
             sp.roll_number, sp.college, sp.course, sp.academic_year
      FROM users u
      LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE u.id = $1
    `, [id]);

    if (!result.rows.length) return res.status(404).json({ message: 'User not found' });
    res.json(formatUserRow(result.rows[0]));
  } catch (err) {
    console.error('Get user error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update user status (suspend / restore - Admin only)
const updateUserStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // 'ACTIVE' or 'SUSPENDED'

  try {
    const result = await pool.query(
      'UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status || 'ACTIVE', id]
    );

    if (!result.rows.length) return res.status(404).json({ message: 'User not found' });
    res.json(formatUserRow(result.rows[0]));
  } catch (err) {
    console.error('Update user status error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { getAllUsers, getUser, updateUserStatus };
