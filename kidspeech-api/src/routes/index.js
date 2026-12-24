import { Router } from 'express'
import { protect, requireRole } from '../middleware/auth.js'
import { rateLimit } from '../middleware/rateLimit.js'
import { uploadAttemptAudio, uploadExerciseVideo, uploadReferenceAudio } from '../middleware/upload.js'
import { validate } from '../middleware/validate.js'
import * as assignments from '../controllers/assignments.controller.js'
import * as attempts from '../controllers/attempts.controller.js'
import * as auth from '../controllers/auth.controller.js'
import * as children from '../controllers/children.controller.js'
import * as dashboard from '../controllers/dashboard.controller.js'
import * as exercises from '../controllers/exercises.controller.js'
import * as links from '../controllers/links.controller.js'
import * as messages from '../controllers/messages.controller.js'
import * as notifications from '../controllers/notifications.controller.js'
import * as references from '../controllers/references.controller.js'
import * as therapists from '../controllers/therapists.controller.js'
import * as users from '../controllers/users.controller.js'
import * as v from '../validators/index.js'

const router = Router()
const MIN = 60 * 1000

// Limits on the sensitive endpoints (per IP, or per user when logged in)
const perUser = (req) => String(req.user?._id || req.ip)
const loginLimit = rateLimit({ windowMs: 15 * MIN, max: 60 })
const registerLimit = rateLimit({ windowMs: 60 * MIN, max: 30 })
const forgotLimit = rateLimit({ windowMs: 15 * MIN, max: 10 })
const resetLimit = rateLimit({ windowMs: 15 * MIN, max: 30 })
const attemptLimit = rateLimit({ windowMs: 10 * MIN, max: 40, key: perUser, message: 'Too many recordings. Please wait a few minutes.' })
const uploadLimit = rateLimit({ windowMs: 60 * MIN, max: 60, key: perUser })

const therapistOnly = [protect, requireRole('therapist')]
const parentOnly = [protect, requireRole('parent')]

// ---- Auth ----
router.post('/auth/register', registerLimit, validate({ body: v.auth.register }), auth.register)
router.post('/auth/login', loginLimit, validate({ body: v.auth.login }), auth.login)
router.get('/auth/me', protect, auth.me)
router.post('/auth/forgot-password', forgotLimit, validate({ body: v.auth.forgotPassword }), auth.forgotPassword)
router.post('/auth/reset-password', resetLimit, validate({ body: v.auth.resetPassword }), auth.resetPassword)

// ---- Account ----
router.patch('/users/me', protect, validate({ body: v.auth.updateMe }), users.updateMe)
router.patch('/users/me/password', protect, validate({ body: v.auth.changePassword }), users.changePassword)

// ---- Therapists (mothers look for one) ----
router.get('/therapists', ...parentOnly, validate({ query: v.children.therapistsQuery }), therapists.listTherapists)
router.get('/therapist/dashboard', ...therapistOnly, dashboard.therapistDashboard)

// ---- Link requests (mother <-> therapist) ----
router.post('/children/:id/therapist-requests', ...parentOnly, validate({ params: v.common.idParam, body: v.children.createLinkRequest }), links.createRequest)
router.get('/therapist-requests', protect, validate({ query: v.children.listLinksQuery }), links.listRequests)
router.patch('/therapist-requests/:id', protect, validate({ params: v.common.idParam, body: v.children.respondLink }), links.respondRequest)

// ---- Children ----
router.get('/children', protect, children.listChildren)
router.post('/children', ...parentOnly, validate({ body: v.children.createChild }), children.createChild)
router.get('/children/:id', protect, validate({ params: v.common.idParam }), children.getChild)
router.patch('/children/:id', protect, validate({ params: v.common.idParam, body: v.children.updateChild }), children.updateChild)
router.get('/children/:id/report', protect, validate({ params: v.common.idParam, query: v.children.reportQuery }), children.getReport)
router.get('/children/:id/recommendations', protect, validate({ params: v.common.idParam }), children.getRecommendations)
router.get('/children/:id/attempts', protect, validate({ params: v.common.idParam, query: v.attempts.historyQuery }), attempts.listAttempts)

// ---- Assigned exercises (only the linked therapist assigns) ----
router.get('/children/:id/assignments', protect, validate({ params: v.common.idParam }), assignments.listAssignments)
router.post('/children/:id/assignments', ...therapistOnly, validate({ params: v.common.idParam, body: v.children.createAssignments }), assignments.createAssignments)
router.delete('/children/:id/assignments/:exerciseId', ...therapistOnly, validate({ params: v.children.assignmentParams }), assignments.removeAssignment)

// ---- Exercises (therapists manage them) ----
router.get('/exercises', ...therapistOnly, validate({ query: v.exercises.listExercisesQuery }), exercises.listExercises)
router.get('/exercises/:id', ...therapistOnly, validate({ params: v.common.idParam }), exercises.getExercise)
router.post('/exercises', ...therapistOnly, uploadLimit, uploadExerciseVideo, validate({ body: v.exercises.createExercise }), exercises.createExercise)
router.patch('/exercises/:id', ...therapistOnly, uploadLimit, uploadExerciseVideo, validate({ params: v.common.idParam, body: v.exercises.updateExercise }), exercises.updateExercise)
router.delete('/exercises/:id', ...therapistOnly, validate({ params: v.common.idParam }), exercises.deleteExercise)

// ---- Reference recordings (private) ----
router.get('/exercises/:id/references', ...therapistOnly, validate({ params: v.common.idParam }), references.listReferences)
router.post('/exercises/:id/references', ...therapistOnly, uploadLimit, uploadReferenceAudio, validate({ params: v.common.idParam, body: v.exercises.addReference }), references.addReference)
router.get('/exercises/:id/references/:refId/audio', ...therapistOnly, validate({ params: v.exercises.refParams }), references.streamReference)
router.delete('/exercises/:id/references/:refId', ...therapistOnly, validate({ params: v.exercises.refParams }), references.deleteReference)

// ---- Attempts: the child's recording is analysed by the AI service ----
router.post('/attempts', ...parentOnly, attemptLimit, uploadAttemptAudio, validate({ body: v.attempts.createAttempt }), attempts.createAttempt)
router.get('/attempts/:id', protect, validate({ params: v.common.idParam }), attempts.getAttempt)

// ---- Notifications ----
router.get('/notifications', protect, validate({ query: v.messages.notificationsQuery }), notifications.listNotifications)
router.get('/notifications/unread-count', protect, notifications.unreadCount)
router.post('/notifications/read-all', protect, notifications.markAllRead)
router.patch('/notifications/:id/read', protect, validate({ params: v.common.idParam }), notifications.markRead)

// ---- Messages ----
router.get('/messages/threads', protect, messages.listThreads)
router.get('/messages/threads/:childId', protect, validate({ params: v.messages.childIdParam }), messages.getThread)
router.post('/messages/threads/:childId', protect, validate({ params: v.messages.childIdParam, body: v.messages.sendMessage }), messages.sendMessage)

export default router
