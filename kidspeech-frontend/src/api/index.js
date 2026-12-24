import { request, requestBlob } from './client'

export const api = {
  // auth + account
  register: (body) => request('POST', '/auth/register', { body }),
  login: (body) => request('POST', '/auth/login', { body }),
  me: () => request('GET', '/auth/me'),
  updateMe: (body) => request('PATCH', '/users/me', { body }),
  changePassword: (body) => request('PATCH', '/users/me/password', { body }),
  forgotPassword: (email) => request('POST', '/auth/forgot-password', { body: { email } }),
  resetPassword: (token, password) => request('POST', '/auth/reset-password', { body: { token, password } }),

  // children
  children: () => request('GET', '/children'),
  child: (id) => request('GET', `/children/${id}`),
  updateChild: (id, body) => request('PATCH', `/children/${id}`, { body }),

  // exercises + attempts
  exercises: (lang) => request('GET', `/exercises${lang ? `?lang=${lang}` : ''}`),
  sendAttempt: (form) => request('POST', '/attempts', { form }),

  // children of a mother
  createChild: (body) => request('POST', '/children', { body }),

  // exercise library (therapist)
  exerciseList: (params = {}) => request('GET', `/exercises?${new URLSearchParams(params)}`),
  createExercise: (body) => request('POST', '/exercises', { body }),
  updateExercise: (id, body) => request('PATCH', `/exercises/${id}`, { body }),
  deleteExercise: (id) => request('DELETE', `/exercises/${id}`),

  // reference recordings (private)
  references: (id) => request('GET', `/exercises/${id}/references`),
  uploadReference: (id, form) => request('POST', `/exercises/${id}/references`, { form }),
  deleteReference: (id, refId) => request('DELETE', `/exercises/${id}/references/${refId}`),
  referenceAudio: (id, refId) => requestBlob(`/exercises/${id}/references/${refId}/audio`),

  // assigning exercises to a child
  assignments: (childId) => request('GET', `/children/${childId}/assignments`),
  assign: (childId, body) => request('POST', `/children/${childId}/assignments`, { body }),
  unassign: (childId, exerciseId) => request('DELETE', `/children/${childId}/assignments/${exerciseId}`),

  // reports and suggestions
  report: (childId, days = 30) => request('GET', `/children/${childId}/report?days=${days}`),

  // therapist link (mother <-> therapist)
  therapists: (q) => request('GET', `/therapists${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  therapistRequests: (status) => request('GET', `/therapist-requests${status ? `?status=${status}` : ''}`),
  requestTherapist: (childId, therapistId, message) =>
    request('POST', `/children/${childId}/therapist-requests`, { body: { therapistId, message } }),
  answerRequest: (id, action) => request('PATCH', `/therapist-requests/${id}`, { body: { action } }),

  // notifications
  notifications: () => request('GET', '/notifications?limit=20'),
  unreadCount: () => request('GET', '/notifications/unread-count'),
  readNotification: (id) => request('PATCH', `/notifications/${id}/read`),
  readAllNotifications: () => request('POST', '/notifications/read-all'),

  // messages
  threads: () => request('GET', '/messages/threads'),
  thread: (childId) => request('GET', `/messages/threads/${childId}`),
  sendMessage: (childId, text) => request('POST', `/messages/threads/${childId}`, { body: { text } }),
}
