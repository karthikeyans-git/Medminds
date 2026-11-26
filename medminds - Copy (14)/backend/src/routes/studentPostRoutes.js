// backend/src/routes/studentPostRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const authMiddleware = require('../middleware/authMiddleware');
const {
  getPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  uploadMaterial,
  addComment,
  deleteComment,
  addReply,
  deleteReply
} = require('../controllers/studentPostController');

// Multer memory storage for study materials (max 15MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (allowed.includes(file.mimetype) || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF and image files are allowed.'), false);
    }
  }
});

function handleUploadError(err, req, res, next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'File size exceeds 15 MB limit' });
  }
  if (err) {
    return res.status(400).json({ message: err.message || 'File upload failed' });
  }
  next();
}

// GET /api/student-posts — List all student posts
router.get('/', authMiddleware, getPosts);

// GET /api/student-posts/:id — Get post by ID
router.get('/:id', authMiddleware, getPostById);

// POST /api/student-posts/upload — Upload study PDF or image material
router.post('/upload', authMiddleware, upload.single('file'), handleUploadError, uploadMaterial);

// POST /api/student-posts — Create student post
router.post('/', authMiddleware, createPost);

// PUT & PATCH /api/student-posts/:id — Edit own student post
router.put('/:id', authMiddleware, updatePost);
router.patch('/:id', authMiddleware, updatePost);

// DELETE /api/student-posts/:id — Delete own student post
router.delete('/:id', authMiddleware, deletePost);

// POST /api/student-posts/:id/comments — Add comment to student post
router.post('/:id/comments', authMiddleware, addComment);

// DELETE /api/student-posts/comments/:commentId — Delete comment
router.delete('/comments/:commentId', authMiddleware, deleteComment);

// POST /api/student-posts/comments/:commentId/replies — Add reply to comment
router.post('/comments/:commentId/replies', authMiddleware, addReply);
router.post('/:id/comments/:commentId/replies', authMiddleware, addReply);

// DELETE /api/student-posts/replies/:replyId — Delete reply
router.delete('/replies/:replyId', authMiddleware, deleteReply);

module.exports = router;
