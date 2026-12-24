import { Attempt } from '../models/Attempt.js'
import { getAccessibleChild } from '../services/access.js'
import { submitAttempt } from '../services/attempt.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'

const dto = (a) => ({
  id: String(a._id),
  childId: String(a.child),
  exerciseId: String(a.exercise),
  attemptNumber: a.attemptNumber,
  status: a.status,
  score: a.score ?? null,
  retries: a.retries || 0,
  errorCode: a.error?.code || null,
  createdAt: a.createdAt,
  completedAt: a.completedAt || null,
})

export const createAttempt = asyncHandler(async (req, res) => {
  const { childId, exerciseId, clientAttemptId } = req.body
  const result = await submitAttempt({ user: req.user, childId, exerciseId, clientAttemptId, file: req.file })
  res.status(result.replay ? 200 : 201).json(result)
})

// The history of one child 
export const listAttempts = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const filter = { child: child._id }
  if (req.query.exerciseId) filter.exercise = req.query.exerciseId
  const list = await Attempt.find(filter).sort({ createdAt: -1 }).limit(req.query.limit).lean()
  res.json({ attempts: list.map(dto) })
})

export const getAttempt = asyncHandler(async (req, res) => {
  const attempt = await Attempt.findById(req.params.id).lean()
  if (!attempt) throw new HttpError(404, 'Attempt not found', 'not_found')
  await getAccessibleChild(req.user, attempt.child)
  res.json({ attempt: dto(attempt) })
})
