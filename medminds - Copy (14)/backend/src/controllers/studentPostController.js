// backend/src/controllers/studentPostController.js
// Handles Student Posts, Images, Blogs, Concepts, Notes, Comments, and Replies (PostgreSQL backed)

const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

/**
 * Helper to fetch comments and nested replies for a set of post IDs.
 */
async function attachCommentsAndReplies(posts) {
  if (!posts || posts.length === 0) return [];

  const postIds = posts.map(p => p.id);

  // Fetch comments
  const commentsRes = await pool.query(
    `SELECT
       c.id,
       c.post_id,
       c.user_id,
       c.content,
       c.created_at,
       u.name AS user_name,
       u.profile_photo AS user_photo,
       u.role AS user_role
     FROM student_post_comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.post_id = ANY($1::int[])
     ORDER BY c.created_at ASC`,
    [postIds]
  );

  const comments = commentsRes.rows;
  const commentIds = comments.map(c => c.id);

  // Fetch replies if comments exist
  let replies = [];
  if (commentIds.length > 0) {
    const repliesRes = await pool.query(
      `SELECT
         r.id,
         r.comment_id,
         r.user_id,
         r.content,
         r.created_at,
         u.name AS user_name,
         u.profile_photo AS user_photo,
         u.role AS user_role
       FROM student_post_replies r
       JOIN users u ON u.id = r.user_id
       WHERE r.comment_id = ANY($1::int[])
       ORDER BY r.created_at ASC`,
      [commentIds]
    );
    replies = repliesRes.rows;
  }

  // Group replies under comments
  const replyMap = {};
  replies.forEach(r => {
    if (!replyMap[r.comment_id]) replyMap[r.comment_id] = [];
    replyMap[r.comment_id].push({
      id: r.id,
      commentId: r.comment_id,
      userId: r.user_id,
      userName: r.user_name,
      userPhoto: r.user_photo,
      userRole: r.user_role,
      content: r.content,
      createdAt: r.created_at
    });
  });

  const commentMap = {};
  comments.forEach(c => {
    if (!commentMap[c.post_id]) commentMap[c.post_id] = [];
    commentMap[c.post_id].push({
      id: c.id,
      postId: c.post_id,
      userId: c.user_id,
      userName: c.user_name,
      userPhoto: c.user_photo,
      userRole: c.user_role,
      content: c.content,
      createdAt: c.created_at,
      replies: replyMap[c.id] || []
    });
  });

  return posts.map(p => ({
    ...p,
    id: p.id,
    studentId: p.student_id,
    authorName: p.author_name,
    authorPhoto: p.author_photo,
    authorRole: p.author_role,
    authorCollege: p.author_college,
    authorCourse: p.author_course,
    title: p.title,
    content: p.content,
    imageUrl: p.image_url,
    category: p.category || 'General',
    postType: p.post_type || 'STUDY_NOTES',
    post_type: p.post_type || 'STUDY_NOTES',
    topicTag: p.topic_tag || 'General',
    topic_tag: p.topic_tag || 'General',
    pdfUrl: p.pdf_url || null,
    pdf_url: p.pdf_url || null,
    attachmentName: p.attachment_name || null,
    attachment_name: p.attachment_name || null,
    attachmentSize: p.attachment_size || null,
    attachment_size: p.attachment_size || null,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    commentsCount: (commentMap[p.id] || []).length,
    comments: commentMap[p.id] || []
  }));
}

/**
 * GET /api/student-posts
 * List all published student posts.
 */
async function getPosts(req, res) {
  try {
    const postsRes = await pool.query(
      `SELECT
         p.id,
         p.student_id,
         p.title,
         p.content,
         p.image_url,
         p.category,
         p.post_type,
         p.topic_tag,
         p.pdf_url,
         p.attachment_name,
         p.attachment_size,
         p.created_at,
         p.updated_at,
         u.name AS author_name,
         u.profile_photo AS author_photo,
         u.role AS author_role,
         sp.college AS author_college,
         sp.course AS author_course
       FROM student_posts p
       JOIN users u ON u.id = p.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       ORDER BY p.created_at DESC`
    );

    const postsWithComments = await attachCommentsAndReplies(postsRes.rows);
    return res.json({ posts: postsWithComments });
  } catch (err) {
    console.error('getPosts error:', err.message);
    res.status(500).json({ message: 'Server error loading student posts' });
  }
}

/**
 * GET /api/student-posts/:id
 * Get single student post by ID.
 */
async function getPostById(req, res) {
  const { id } = req.params;
  const parsedId = parseInt(id, 10);
  if (isNaN(parsedId) || parsedId <= 0) {
    return res.status(400).json({ message: 'Valid numeric post ID is required' });
  }

  try {
    const postsRes = await pool.query(
      `SELECT
         p.id,
         p.student_id,
         p.title,
         p.content,
         p.image_url,
         p.category,
         p.post_type,
         p.topic_tag,
         p.pdf_url,
         p.attachment_name,
         p.attachment_size,
         p.created_at,
         p.updated_at,
         u.name AS author_name,
         u.profile_photo AS author_photo,
         u.role AS author_role,
         sp.college AS author_college,
         sp.course AS author_course
       FROM student_posts p
       JOIN users u ON u.id = p.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE p.id = $1`,
      [parsedId]
    );

    if (postsRes.rowCount === 0) {
      return res.status(404).json({ message: 'Student post not found' });
    }

    const postsWithComments = await attachCommentsAndReplies(postsRes.rows);
    return res.json({ post: postsWithComments[0] });
  } catch (err) {
    console.error('getPostById error:', err.message);
    res.status(500).json({ message: 'Server error loading post' });
  }
}

/**
 * POST /api/student-posts
 * Student creates a study post (Study Notes, Blog, Image, or Concept).
 */
async function createPost(req, res) {
  const { userId, role } = req.user;

  if (role !== 'STUDENT') {
    return res.status(403).json({ message: 'Only students can create student posts' });
  }

  const {
    title,
    content,
    imageUrl,
    category,
    postType,
    post_type,
    topicTag,
    topic_tag,
    pdfUrl,
    pdf_url,
    attachmentName,
    attachment_name,
    attachmentSize,
    attachment_size
  } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ message: 'Post title is required' });
  }
  if (!content || !content.trim()) {
    return res.status(400).json({ message: 'Post description/content is required' });
  }

  const finalPostType = postType || post_type || 'STUDY_NOTES';
  const finalTopicTag = topicTag || topic_tag || 'General';
  const finalPdfUrl = pdfUrl || pdf_url || null;
  const finalAttachmentName = attachmentName || attachment_name || null;
  const finalAttachmentSize = attachmentSize || attachment_size || null;

  try {
    const insertRes = await pool.query(
      `INSERT INTO student_posts
         (student_id, title, content, image_url, category, post_type, topic_tag, pdf_url, attachment_name, attachment_size)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        userId,
        title.trim(),
        content.trim(),
        imageUrl || null,
        category ? category.trim() : 'Cardiology',
        finalPostType,
        finalTopicTag,
        finalPdfUrl,
        finalAttachmentName,
        finalAttachmentSize
      ]
    );

    const reFetch = await pool.query(
      `SELECT
         p.id,
         p.student_id,
         p.title,
         p.content,
         p.image_url,
         p.category,
         p.post_type,
         p.topic_tag,
         p.pdf_url,
         p.attachment_name,
         p.attachment_size,
         p.created_at,
         p.updated_at,
         u.name AS author_name,
         u.profile_photo AS author_photo,
         u.role AS author_role,
         sp.college AS author_college,
         sp.course AS author_course
       FROM student_posts p
       JOIN users u ON u.id = p.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE p.id = $1`,
      [insertRes.rows[0].id]
    );

    const newPost = await attachCommentsAndReplies(reFetch.rows);
    return res.status(201).json({
      message: 'Student study post created successfully',
      post: newPost[0]
    });
  } catch (err) {
    console.error('createPost error:', err.message);
    res.status(500).json({ message: 'Server error creating student post' });
  }
}

/**
 * PUT/PATCH /api/student-posts/:id
 * Student edits their own post.
 */
async function updatePost(req, res) {
  const { id } = req.params;
  const { userId, role } = req.user;

  if (role !== 'STUDENT') {
    return res.status(403).json({ message: 'Only students can edit student posts' });
  }

  const parsedId = parseInt(id, 10);
  if (isNaN(parsedId) || parsedId <= 0) {
    return res.status(400).json({ message: 'Valid numeric post ID is required' });
  }

  const {
    title,
    content,
    imageUrl,
    category,
    postType,
    post_type,
    topicTag,
    topic_tag,
    pdfUrl,
    pdf_url,
    attachmentName,
    attachment_name,
    attachmentSize,
    attachment_size
  } = req.body;

  try {
    // Check ownership
    const postCheck = await pool.query(
      'SELECT id, student_id FROM student_posts WHERE id = $1',
      [parsedId]
    );

    if (postCheck.rowCount === 0) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (postCheck.rows[0].student_id !== userId) {
      return res.status(403).json({ message: 'You can only edit your own student posts' });
    }

    const finalPostType = postType || post_type;
    const finalTopicTag = topicTag || topic_tag;
    const finalPdfUrl = pdfUrl !== undefined ? pdfUrl : pdf_url;
    const finalAttachmentName = attachmentName !== undefined ? attachmentName : attachment_name;
    const finalAttachmentSize = attachmentSize !== undefined ? attachmentSize : attachment_size;

    await pool.query(
      `UPDATE student_posts
       SET title = COALESCE($1, title),
           content = COALESCE($2, content),
           image_url = COALESCE($3, image_url),
           category = COALESCE($4, category),
           post_type = COALESCE($5, post_type),
           topic_tag = COALESCE($6, topic_tag),
           pdf_url = COALESCE($7, pdf_url),
           attachment_name = COALESCE($8, attachment_name),
           attachment_size = COALESCE($9, attachment_size),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10 AND student_id = $11`,
      [
        title && title.trim() ? title.trim() : null,
        content && content.trim() ? content.trim() : null,
        imageUrl !== undefined ? imageUrl : null,
        category && category.trim() ? category.trim() : null,
        finalPostType || null,
        finalTopicTag || null,
        finalPdfUrl !== undefined ? finalPdfUrl : null,
        finalAttachmentName !== undefined ? finalAttachmentName : null,
        finalAttachmentSize !== undefined ? finalAttachmentSize : null,
        parsedId,
        userId
      ]
    );

    // Re-fetch formatted row
    const postsRes = await pool.query(
      `SELECT
         p.id,
         p.student_id,
         p.title,
         p.content,
         p.image_url,
         p.category,
         p.post_type,
         p.topic_tag,
         p.pdf_url,
         p.attachment_name,
         p.attachment_size,
         p.created_at,
         p.updated_at,
         u.name AS author_name,
         u.profile_photo AS author_photo,
         u.role AS author_role,
         sp.college AS author_college,
         sp.course AS author_course
       FROM student_posts p
       JOIN users u ON u.id = p.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE p.id = $1`,
      [parsedId]
    );

    const postsWithComments = await attachCommentsAndReplies(postsRes.rows);
    return res.json({
      message: 'Post updated successfully',
      post: postsWithComments[0]
    });
  } catch (err) {
    console.error('updatePost error:', err.message);
    res.status(500).json({ message: 'Server error updating student post' });
  }
}

/**
 * DELETE /api/student-posts/:id
 * Student deletes their own post.
 */
async function deletePost(req, res) {
  const { id } = req.params;
  const { userId, role } = req.user;

  if (role !== 'STUDENT') {
    return res.status(403).json({ message: 'Only students can delete student posts' });
  }

  const parsedId = parseInt(id, 10);
  if (isNaN(parsedId) || parsedId <= 0) {
    return res.status(400).json({ message: 'Valid numeric post ID is required' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM student_posts WHERE id = $1 AND student_id = $2 RETURNING id',
      [parsedId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Post not found or you do not have permission to delete it' });
    }

    return res.json({ message: 'Post deleted successfully', postId: parsedId });
  } catch (err) {
    console.error('deletePost error:', err.message);
    res.status(500).json({ message: 'Server error deleting student post' });
  }
}

/**
 * POST /api/student-posts/upload-material
 * Handles PDF and image file upload for study materials.
 */
async function uploadMaterial(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: 'File is required' });
  }

  try {
    const uploadsDir = path.join(__dirname, '../../uploads/student_materials');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const ext = path.extname(req.file.originalname) || (req.file.mimetype === 'application/pdf' ? '.pdf' : '.png');
    const safeName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
    const filePath = path.join(uploadsDir, safeName);

    fs.writeFileSync(filePath, req.file.buffer);

    const fileUrl = `/uploads/student_materials/${safeName}`;
    const sizeInMB = (req.file.size / (1024 * 1024)).toFixed(1);
    const sizeStr = req.file.size < 1024 * 1024 ? `${Math.round(req.file.size / 1024)} KB` : `${sizeInMB} MB`;

    return res.json({
      url: fileUrl,
      fileName: req.file.originalname,
      fileSize: sizeStr,
      fileType: req.file.mimetype
    });
  } catch (err) {
    console.error('uploadMaterial error:', err);
    return res.status(500).json({ message: 'Failed to save uploaded study material' });
  }
}

/**
 * POST /api/student-posts/:id/comments
 * Add comment to a student post.
 */
async function addComment(req, res) {
  const { id } = req.params;
  const { userId } = req.user;
  const { content } = req.body;

  const parsedPostId = parseInt(id, 10);
  if (isNaN(parsedPostId) || parsedPostId <= 0) {
    return res.status(400).json({ message: 'Valid numeric post ID is required' });
  }

  if (!content || !content.trim()) {
    return res.status(400).json({ message: 'Comment content is required' });
  }

  try {
    const postCheck = await pool.query('SELECT id FROM student_posts WHERE id = $1', [parsedPostId]);
    if (postCheck.rowCount === 0) {
      return res.status(404).json({ message: 'Student post not found' });
    }

    const commentRes = await pool.query(
      `INSERT INTO student_post_comments (post_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, post_id, user_id, content, created_at`,
      [parsedPostId, userId, content.trim()]
    );

    const userRes = await pool.query('SELECT name, profile_photo, role FROM users WHERE id = $1', [userId]);
    const userRow = userRes.rows[0];

    return res.status(201).json({
      message: 'Comment added successfully',
      comment: {
        id: commentRes.rows[0].id,
        postId: parsedPostId,
        userId,
        userName: userRow.name,
        userPhoto: userRow.profile_photo,
        userRole: userRow.role,
        content: content.trim(),
        createdAt: commentRes.rows[0].created_at,
        replies: []
      }
    });
  } catch (err) {
    console.error('addComment error:', err.message);
    res.status(500).json({ message: 'Server error adding comment' });
  }
}

/**
 * DELETE /api/student-posts/comments/:commentId
 * Delete a comment.
 */
async function deleteComment(req, res) {
  const { commentId } = req.params;
  const { userId } = req.user;

  const parsedCommentId = parseInt(commentId, 10);
  if (isNaN(parsedCommentId) || parsedCommentId <= 0) {
    return res.status(400).json({ message: 'Valid numeric comment ID is required' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM student_post_comments WHERE id = $1 AND user_id = $2 RETURNING id, post_id',
      [parsedCommentId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Comment not found or unauthorized' });
    }

    return res.json({ message: 'Comment deleted successfully', commentId: parsedCommentId });
  } catch (err) {
    console.error('deleteComment error:', err.message);
    res.status(500).json({ message: 'Server error deleting comment' });
  }
}

/**
 * POST /api/student-posts/comments/:commentId/replies
 * Add reply to a comment.
 */
async function addReply(req, res) {
  const { commentId } = req.params;
  const { userId } = req.user;
  const { content } = req.body;

  const parsedCommentId = parseInt(commentId, 10);
  if (isNaN(parsedCommentId) || parsedCommentId <= 0) {
    return res.status(400).json({ message: 'Valid numeric comment ID is required' });
  }

  if (!content || !content.trim()) {
    return res.status(400).json({ message: 'Reply content is required' });
  }

  try {
    const commentCheck = await pool.query('SELECT id, post_id FROM student_post_comments WHERE id = $1', [parsedCommentId]);
    if (commentCheck.rowCount === 0) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const replyRes = await pool.query(
      `INSERT INTO student_post_replies (comment_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, comment_id, user_id, content, created_at`,
      [parsedCommentId, userId, content.trim()]
    );

    const userRes = await pool.query('SELECT name, profile_photo, role FROM users WHERE id = $1', [userId]);
    const userRow = userRes.rows[0];

    return res.status(201).json({
      message: 'Reply added successfully',
      reply: {
        id: replyRes.rows[0].id,
        commentId: parsedCommentId,
        userId,
        userName: userRow.name,
        userPhoto: userRow.profile_photo,
        userRole: userRow.role,
        content: content.trim(),
        createdAt: replyRes.rows[0].created_at
      }
    });
  } catch (err) {
    console.error('addReply error:', err.message);
    res.status(500).json({ message: 'Server error adding reply' });
  }
}

/**
 * DELETE /api/student-posts/replies/:replyId
 * Delete a reply.
 */
async function deleteReply(req, res) {
  const { replyId } = req.params;
  const { userId } = req.user;

  const parsedReplyId = parseInt(replyId, 10);
  if (isNaN(parsedReplyId) || parsedReplyId <= 0) {
    return res.status(400).json({ message: 'Valid numeric reply ID is required' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM student_post_replies WHERE id = $1 AND user_id = $2 RETURNING id',
      [parsedReplyId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Reply not found or unauthorized' });
    }

    return res.json({ message: 'Reply deleted successfully', replyId: parsedReplyId });
  } catch (err) {
    console.error('deleteReply error:', err.message);
    res.status(500).json({ message: 'Server error deleting reply' });
  }
}

module.exports = {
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
};
