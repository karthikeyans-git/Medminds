// src/services/storageService.js
// Migration bridge: All primary data resides in PostgreSQL via apiService.
// This file purges legacy mock keys and provides API delegation.

import { apiService, getToken, setToken } from './apiService';

const LEGACY_STORAGE_KEYS = [
  'medicase_users_v1',
  'medicase_cases_v1',
  'medicase_questions_v1',
  'medicase_comments_v1',
  'medicase_messages_v1',
  'medicase_notifications_v1',
  'medicase_reports_v1',
  'medicase_blocked_users_v1',
  'medicase_saved_cases_v1',
  'medicase_current_user_v1'
];

export const initStorage = () => {
  // Completely remove legacy mock primary application data from browser storage
  LEGACY_STORAGE_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  });
};

export const resetStorageToDemo = () => {
  initStorage();
  setToken(null);
};

// UI preferences only (harmless UI toggle)
export const getBlockedUsers = () => {
  try {
    const raw = localStorage.getItem('medicase_ui_blocked_users');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const toggleBlockUser = (userId) => {
  const list = getBlockedUsers();
  const next = list.includes(userId) ? list.filter((id) => id !== userId) : [...list, userId];
  try {
    localStorage.setItem('medicase_ui_blocked_users', JSON.stringify(next));
  } catch (e) {}
  return next;
};

// Authentication session bridges
export const getCurrentUser = async () => {
  return apiService.getMe();
};

export const setCurrentUser = (user) => {
  if (!user) {
    apiService.logout();
  }
};

// Backward-compatible async API delegations
export const getUsers = () => apiService.getUsers();
export const getCases = (params) => apiService.getCases(params);
export const saveCase = (caseData) => apiService.createCase(caseData);
export const hideCase = (caseId) => apiService.updateCaseStatus(caseId, 'HIDDEN');
export const deleteCase = (caseId) => apiService.deleteCase(caseId);

export const getQuestions = (params) => apiService.getQuestions(params);
export const saveQuestion = (qData) => apiService.createQuestion(qData);
export const answerQuestion = (qId, answerText) => apiService.answerQuestion(qId, answerText);

export const getComments = (caseId) => apiService.getComments(caseId);
export const addComment = (commentData) => apiService.addComment(commentData);
export const editComment = (commentId, content) => apiService.editComment(commentId, content);
export const deleteComment = (commentId) => apiService.deleteComment(commentId);
export const addReplyToComment = (commentId, replyData) => apiService.addReply(commentId, replyData.content || replyData);

export const getMessages = (convId) => apiService.getMessages(convId);
export const sendMessage = (msgData) => apiService.sendMessage(msgData);

export const getNotifications = () => apiService.getNotifications();
export const markNotificationRead = (notifId) => apiService.markNotificationRead(notifId);
export const addNotification = (notifData) => apiService.addNotification(notifData);

export const getReports = () => apiService.getReports();
export const addReport = (reportData) => apiService.addReport(reportData);
export const resolveReport = (reportId, status) => apiService.resolveReport(reportId, status);

export const getSavedCases = () => apiService.getSavedCaseIds();
export const toggleSaveCase = (caseId) => apiService.toggleSaveCase(caseId);

export const approveDoctorVerification = (doctorId) => apiService.verifyDoctor(doctorId, 'VERIFIED');
export const rejectDoctorVerification = (doctorId, reason) => apiService.verifyDoctor(doctorId, 'REJECTED', reason);
export const suspendUser = (userId) => apiService.updateUserStatus(userId, 'SUSPENDED');
export const restoreUser = (userId) => apiService.updateUserStatus(userId, 'ACTIVE');

export { apiService };
