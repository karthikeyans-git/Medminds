// backend/src/controllers/authController.js
const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const doctorVerificationService = require('../services/doctorVerificationService');

const ALLOWED_STUDENT_DOMAINS = [
  'kce.ac.in',
  'aiims.ac.in',
  'kit.ac.in',
  'kpr.ac.in',
  'annauniv.edu',
  'iitm.ac.in',
  'nitc.ac.in',
  'vit.ac.in',
  'srmist.edu.in',
  'bits-pilani.ac.in'
];

function isValidStudentEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const lower = email.trim().toLowerCase();
  return ALLOWED_STUDENT_DOMAINS.some(domain => lower.endsWith('@' + domain));
}

// Register student
exports.registerStudent = async (req, res) => {
  const { name, email, password, roll_number, college, course, academic_year } = req.body;
  if (!name || !email || !password || !roll_number || !college) {
    return res.status(400).json({
      message: 'Missing required fields: name, email, password, roll_number, and college are required'
    });
  }

  if (!isValidStudentEmail(email)) {
    return res.status(400).json({
      message: 'Invalid email. Student registration requires an authorized institutional email address ending with: @kce.ac.in, @aiims.ac.in, @kit.ac.in, @kpr.ac.in, @annauniv.edu, @iitm.ac.in, @nitc.ac.in, @vit.ac.in, @srmist.edu.in, or @bits-pilani.ac.in'
    });
  }

  const client = await pool.connect();
  try {
    // Check email uniqueness before starting transaction
    const emailCheck = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (emailCheck.rows.length) {
      return res.status(409).json({ message: 'Email already in use' });
    }

    // Check student roll_number + college uniqueness
    const rollCheck = await client.query(
      'SELECT id FROM student_profiles WHERE roll_number = $1 AND college = $2',
      [roll_number, college]
    );
    if (rollCheck.rows.length) {
      return res.status(409).json({
        message: 'A student account with this roll number already exists for this college'
      });
    }

    await client.query('BEGIN');

    const passwordHash = await bcrypt.hash(password, 10);

    // Insert user with role STUDENT
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, role`,
      [name, email, passwordHash, 'STUDENT']
    );
    const userId = userResult.rows[0].id;

    // Insert student profile
    await client.query(
      `INSERT INTO student_profiles (user_id, roll_number, college, course, academic_year)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, roll_number, college, course, academic_year]
    );

    await client.query('COMMIT');

    const token = jwt.sign({ userId, role: 'STUDENT' }, process.env.JWT_SECRET, { expiresIn: '2h' });
    res.status(201).json({ token });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Register student error', err);

    if (err.code === '23505') {
      if (err.constraint === 'student_profiles_roll_number_college_key') {
        return res.status(409).json({
          message: 'A student account with this roll number already exists for this college'
        });
      }
      if (err.constraint === 'users_email_key') {
        return res.status(409).json({ message: 'Email already in use' });
      }
    }
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
};

// Register doctor (automatic verification if registration ID matched in registry)
exports.registerDoctor = async (req, res) => {
  const { name, email, password, license_id, registration_authority, specialty, phone, bio } = req.body;
  if (!name || !email || !password || !license_id) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const client = await pool.connect();
  try {
    const emailCheck = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (emailCheck.rows.length) {
      return res.status(409).json({ message: 'Email already in use' });
    }

    // Verify Doctor Registration ID against dataset
    const verification = await doctorVerificationService.verifyDoctorRegistration(license_id, name);
    const verificationStatus = verification.verified ? 'VERIFIED' : 'PENDING';
    const verificationSource = verification.verified
      ? 'REGISTRY_DATASET'
      : (verification.reason === 'NAME_MISMATCH' ? 'PENDING_NAME_MISMATCH' : 'PENDING_REVIEW');
    const verifiedAt = verification.verified ? new Date() : null;

    await client.query('BEGIN');

    const passwordHash = await bcrypt.hash(password, 10);
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id`,
      [name, email, passwordHash, 'DOCTOR']
    );
    const userId = userResult.rows[0].id;

    await client.query(
      `INSERT INTO doctor_profiles (user_id, license_id, registration_authority, specialty, phone, bio, verification_status, verification_source, verified_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [userId, license_id, registration_authority, specialty, phone, bio, verificationStatus, verificationSource, verifiedAt]
    );

    await client.query('COMMIT');

    const token = jwt.sign({ userId, role: 'DOCTOR' }, process.env.JWT_SECRET, { expiresIn: '2h' });
    res.status(201).json({
      token,
      verification_status: verificationStatus,
      verification_source: verificationSource,
      automatically_verified: verification.verified,
      message: verification.verified
        ? 'Doctor registration verified automatically via Medical Council Registry.'
        : 'Doctor registration pending review.'
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Register doctor error', err);

    if (err.code === '23505') {
      if (err.constraint === 'users_email_key') {
        return res.status(409).json({ message: 'Email already in use' });
      }
      if (err.constraint === 'doctor_profiles_license_id_key') {
        return res.status(409).json({ message: 'A doctor account with this Medical License / Registration ID already exists' });
      }
    }
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
};

const getCombinedUser = async (userId) => {
  const userResult = await pool.query(
    'SELECT id, name, email, role, profile_photo, status, created_at, updated_at FROM users WHERE id = $1',
    [userId]
  );
  if (!userResult.rows.length) return null;
  const user = userResult.rows[0];

  let profile = null;
  if (user.role === 'STUDENT') {
    const resProf = await pool.query('SELECT * FROM student_profiles WHERE user_id = $1', [userId]);
    profile = resProf.rows[0] || null;
  } else if (user.role === 'DOCTOR') {
    const resProf = await pool.query('SELECT * FROM doctor_profiles WHERE user_id = $1', [userId]);
    profile = resProf.rows[0] || null;
  }

  const defaultPhoto = user.role === 'DOCTOR'
    ? 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=250&q=80'
    : (user.role === 'ADMIN'
      ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'
      : 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80');

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status || 'ACTIVE',
    profilePhoto: user.profile_photo || defaultPhoto,
    createdAt: user.created_at,
    updatedAt: user.updated_at,
    ...(profile ? {
      licenseId: profile.license_id,
      license_id: profile.license_id,
      registrationAuthority: profile.registration_authority,
      registration_authority: profile.registration_authority,
      specialty: profile.specialty,
      phone: profile.phone,
      bio: profile.bio,
      verificationStatus: profile.verification_status,
      verification_status: profile.verification_status,
      verificationSource: profile.verification_source || 'ADMIN_REVIEW',
      verification_source: profile.verification_source || 'ADMIN_REVIEW',
      verifiedAt: profile.verified_at,
      rollNumber: profile.roll_number,
      roll_number: profile.roll_number,
      college: profile.college,
      course: profile.course,
      year: profile.academic_year,
      academicYear: profile.academic_year,
      academic_year: profile.academic_year
    } : {})
  };
};

// Login (student, doctor, admin)
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Missing email or password' });
  }
  try {
    const userResult = await pool.query('SELECT id, password_hash, role, status FROM users WHERE email = $1', [email]);
    if (!userResult.rows.length) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const user = userResult.rows[0];
    if (user.status === 'SUSPENDED') {
      return res.status(403).json({ message: 'Account suspended by administrator' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const combinedUser = await getCombinedUser(user.id);
    res.json({ token, user: combinedUser, currentUser: combinedUser });
  } catch (err) {
    console.error('Login error', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get current user info
exports.me = async (req, res) => {
  const { userId } = req.user; // set by auth middleware
  try {
    const combinedUser = await getCombinedUser(userId);
    if (!combinedUser) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ user: combinedUser, currentUser: combinedUser });
  } catch (err) {
    console.error('Me endpoint error', err);
    res.status(500).json({ message: 'Server error' });
  }
};
