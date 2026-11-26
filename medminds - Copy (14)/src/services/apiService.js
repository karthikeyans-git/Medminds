// src/services/apiService.js
// Single Source of Truth API client communicating directly with PostgreSQL via Express

export const getApiBase = () => {
  const envUrl = (typeof process !== 'undefined' && (process.env?.EXPO_PUBLIC_API_URL || process.env?.REACT_APP_API_URL)) ||
                 (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
                 '';
  if (envUrl) {
    return envUrl.endsWith('/api') ? envUrl : `${envUrl.replace(/\/$/, '')}/api`;
  }
  if (typeof window !== 'undefined' && window.location && window.location.hostname && window.location.hostname !== 'localhost') {
    return `http://${window.location.hostname}:5000/api`;
  }
  return '/api';
};

export const getToken = () => {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('token');
    }
  } catch (e) {}
  return globalThis._memoryToken || null;
};

export const setToken = (token) => {
  try {
    if (typeof localStorage !== 'undefined') {
      if (token) {
        localStorage.setItem('token', token);
      } else {
        localStorage.removeItem('token');
      }
    }
  } catch (e) {}
  globalThis._memoryToken = token || null;
};

const getHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const handleResponse = async (response) => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData.message || `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.data = errorData;
    throw error;
  }
  return response.json();
};

export const apiService = {
  // Authentication
  login: async (email, password) => {
    const res = await fetch(`${getApiBase()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password })
    });
    const data = await handleResponse(res);
    if (data.token) {
      setToken(data.token);
    }
    return data;
  },

  registerStudent: async (studentData) => {
    const res = await fetch(`${getApiBase()}/auth/register/student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studentData)
    });
    const data = await handleResponse(res);
    if (data.token) {
      setToken(data.token);
    }
    return data;
  },

  registerDoctor: async (doctorData) => {
    const res = await fetch(`${getApiBase()}/auth/register/doctor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(doctorData)
    });
    const data = await handleResponse(res);
    if (data.token) {
      setToken(data.token);
    }
    return data;
  },

  getMe: async () => {
    const token = getToken();
    if (!token) return null;
    try {
      const res = await fetch(`${getApiBase()}/auth/me`, {
        headers: getHeaders()
      });
      const data = await handleResponse(res);
      return data.user || data.currentUser || data;
    } catch (err) {
      if (err.status === 401) {
        setToken(null);
      }
      return null;
    }
  },

  logout: () => {
    setToken(null);
  },

  // Cases (PostgreSQL table `cases`)
  getCases: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.specialty && params.specialty !== 'All') query.append('specialty', params.specialty);
    if (params.status) query.append('status', params.status);
    if (params.doctorId) query.append('doctorId', params.doctorId);
    if (params.mine) query.append('mine', 'true');

    const res = await fetch(`${getApiBase()}/cases${query.toString() ? `?${query.toString()}` : ''}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getCase: async (id) => {
    const res = await fetch(`${getApiBase()}/cases/${id}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  createCase: async (caseData) => {
    const res = await fetch(`${getApiBase()}/cases`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(caseData)
    });
    return handleResponse(res);
  },

  updateCase: async (id, caseData) => {
    const res = await fetch(`${getApiBase()}/cases/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(caseData)
    });
    return handleResponse(res);
  },

  approveAndPublishCase: async (id) => {
    const res = await fetch(`${getApiBase()}/cases/${id}/approve`, {
      method: 'POST',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  updateCaseStatus: async (id, status) => {
    const res = await fetch(`${getApiBase()}/cases/${id}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },

  deleteCase: async (id) => {
    const res = await fetch(`${getApiBase()}/cases/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // Questions (PostgreSQL table `questions` & `doctor_answers`)
  getQuestions: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.caseId) query.append('caseId', params.caseId);
    if (params.doctorId) query.append('doctorId', params.doctorId);
    if (params.studentId) query.append('studentId', params.studentId);

    const res = await fetch(`${getApiBase()}/questions${query.toString() ? `?${query.toString()}` : ''}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  createQuestion: async (questionData) => {
    const res = await fetch(`${getApiBase()}/questions`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(questionData)
    });
    return handleResponse(res);
  },

  answerQuestion: async (id, answerText) => {
    const res = await fetch(`${getApiBase()}/questions/${id}/answer`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ answer: answerText })
    });
    return handleResponse(res);
  },

  // Comments (PostgreSQL table `comments` & `comment_replies`)
  getComments: async (caseId) => {
    const res = await fetch(`${getApiBase()}/comments/case/${caseId}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  addComment: async (commentData) => {
    const res = await fetch(`${getApiBase()}/comments`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(commentData)
    });
    return handleResponse(res);
  },

  editComment: async (id, content) => {
    const res = await fetch(`${getApiBase()}/comments/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    return handleResponse(res);
  },

  deleteComment: async (id) => {
    const res = await fetch(`${getApiBase()}/comments/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  addReply: async (commentId, content) => {
    const res = await fetch(`${getApiBase()}/replies`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ commentId, content })
    });
    return handleResponse(res);
  },

  deleteReply: async (id) => {
    const res = await fetch(`${getApiBase()}/replies/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // Saved Cases (PostgreSQL table `saved_cases`)
  getSavedCases: async () => {
    const res = await fetch(`${getApiBase()}/saved-cases`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getSavedCaseIds: async () => {
    const res = await fetch(`${getApiBase()}/saved-cases/ids`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  toggleSaveCase: async (caseId) => {
    const res = await fetch(`${getApiBase()}/saved-cases/toggle`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ caseId })
    });
    return handleResponse(res);
  },

  // Messages (PostgreSQL tables `conversations`, `conversation_participants`, `messages`)
  getMessages: async (conversationId) => {
    const url = conversationId
      ? `${getApiBase()}/messages/conversation/${conversationId}`
      : `${getApiBase()}/messages`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  sendMessage: async (msgData) => {
    const res = await fetch(`${getApiBase()}/messages`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(msgData)
    });
    return handleResponse(res);
  },

  // Notifications (PostgreSQL table `notifications`)
  getNotifications: async () => {
    const res = await fetch(`${getApiBase()}/notifications`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  markNotificationRead: async (id) => {
    const res = await fetch(`${getApiBase()}/notifications/${id}/read`, {
      method: 'PATCH',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  markAllNotificationsRead: async () => {
    const res = await fetch(`${getApiBase()}/notifications/read-all`, {
      method: 'PATCH',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // Reports (PostgreSQL table `reports`)
  getReports: async () => {
    const res = await fetch(`${getApiBase()}/reports`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  addReport: async (reportData) => {
    const res = await fetch(`${getApiBase()}/reports`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(reportData)
    });
    return handleResponse(res);
  },

  resolveReport: async (id, status = 'RESOLVED') => {
    const res = await fetch(`${getApiBase()}/reports/${id}/resolve`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },

  // Admin & Users (PostgreSQL tables `users`, `doctor_profiles`, `student_profiles`)
  getAdminStats: async () => {
    const res = await fetch(`${getApiBase()}/admin/stats`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  verifyDoctor: async (doctorId, status = 'VERIFIED', reason = '') => {
    const res = await fetch(`${getApiBase()}/admin/doctors/${doctorId}/verify`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ status, reason })
    });
    return handleResponse(res);
  },

  getUsers: async () => {
    const res = await fetch(`${getApiBase()}/users`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  updateUserStatus: async (userId, status) => {
    const res = await fetch(`${getApiBase()}/users/${userId}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },

  // AI & RAG (PostgreSQL + pgvector + Gemini)
  askRAG: async (caseId, question) => {
    const res = await fetch(`${getApiBase()}/ai/rag`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ caseId, question })
    });
    return handleResponse(res);
  },

  embedText: async (text, outputDimensionality) => {
    const res = await fetch(`${getApiBase()}/ai/embed`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ text, outputDimensionality })
    });
    return handleResponse(res);
  },

  searchSimilarCases: async (query, options = {}) => {
    const res = await fetch(`${getApiBase()}/ai/search`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ query, ...options })
    });
    return handleResponse(res);
  },

  getCaseDistance: async (caseId, query) => {
    const res = await fetch(`${getApiBase()}/ai/case-distance/${caseId}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ query })
    });
    return handleResponse(res);
  },

  // ─── Patient Report (PDF RAG) ────────────────────────────────────────────────

  uploadReport: async (caseId, pdfFile, patientLabel) => {
    const formData = new FormData();
    formData.append('report', pdfFile);
    formData.append('caseId', String(caseId));
    if (patientLabel) formData.append('patientLabel', patientLabel);

    // Note: do NOT set Content-Type header — browser sets it with boundary for multipart
    const token = getToken();
    const res = await fetch(`${getApiBase()}/patient-reports/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    });
    return handleResponse(res);
  },

  getReportsByCase: async (caseId) => {
    const res = await fetch(`${getApiBase()}/patient-reports/case/${caseId}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  askReportQuestion: async (reportId, question) => {
    const res = await fetch(`${getApiBase()}/patient-reports/${reportId}/ask`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ question })
    });
    return handleResponse(res);
  },

  deleteReport: async (reportId) => {
    const res = await fetch(`${getApiBase()}/patient-reports/${reportId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // ─── Student Posts ────────────────────────────────────────────────────────────

  getStudentPosts: async () => {
    const res = await fetch(`${getApiBase()}/student-posts`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getStudentPost: async (id) => {
    const res = await fetch(`${getApiBase()}/student-posts/${id}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  uploadStudentMaterial: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = localStorage.getItem('token');
    const res = await fetch(`${getApiBase()}/student-posts/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: formData
    });
    return handleResponse(res);
  },

  createStudentPost: async (postData) => {
    const res = await fetch(`${getApiBase()}/student-posts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(postData)
    });
    return handleResponse(res);
  },

  updateStudentPost: async (id, postData) => {
    const res = await fetch(`${getApiBase()}/student-posts/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(postData)
    });
    return handleResponse(res);
  },

  deleteStudentPost: async (id) => {
    const res = await fetch(`${getApiBase()}/student-posts/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  addStudentPostComment: async (postId, content) => {
    const res = await fetch(`${getApiBase()}/student-posts/${postId}/comments`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    return handleResponse(res);
  },

  deleteStudentPostComment: async (commentId) => {
    const res = await fetch(`${getApiBase()}/student-posts/comments/${commentId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  addStudentPostReply: async (commentId, content) => {
    const res = await fetch(`${getApiBase()}/student-posts/comments/${commentId}/replies`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    return handleResponse(res);
  },

  deleteStudentPostReply: async (replyId) => {
    const res = await fetch(`${getApiBase()}/student-posts/replies/${replyId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  }
};

