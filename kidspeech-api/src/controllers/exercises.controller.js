import { Attempt } from '../models/Attempt.js'
import { AssignedExercise } from '../models/AssignedExercise.js'
import { Child } from '../models/Child.js'
import { Exercise } from '../models/Exercise.js'
import { Progress } from '../models/Progress.js'
import { ReferenceAudio } from '../models/ReferenceAudio.js'
import { idOf } from '../services/access.js'
import { safeNotify } from '../services/notification.service.js'
import { deleteAudio } from '../services/storage.service.js'
import { resolveYouTube } from '../services/youtube.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'

const dto = (e, referencesCount = 0) => ({
  id: String(e._id),
  key: e.key,
  lang: e.lang,
  sound: e.sound,
  soundLabel: e.soundLabel,
  targetText: e.targetText || '',
  level: e.level,
  levelName: e.levelName,
  difficulty: e.difficulty || 'easy',
  order: e.order,
  title: e.title,
  desc: e.desc,
  say: e.say,
  color: e.color,
  isActive: e.isActive !== false,
  youtube: e.youtube?.videoId ? { url: e.youtube.url, videoId: e.youtube.videoId, embedUrl: e.youtube.embedUrl, embedVerified: !!e.youtube.embedVerified, title: e.youtube.title || '' } : null,
  video: e.video || '',
  criteria: e.criteria || null,
  referencesCount,
  createdBy: e.createdBy ? String(e.createdBy) : null,
})

const EXERCISE_FIELDS = ['key', 'lang', 'sound', 'soundLabel', 'targetText', 'level', 'levelName', 'difficulty', 'order', 'title', 'desc', 'say', 'color', 'isActive']

function pickFields(body) {
  const out = {}
  for (const k of EXERCISE_FIELDS) if (body[k] !== undefined) out[k] = body[k]
  const criteria = {}
  for (const k of ['minAttempts', 'window', 'avgScore']) if (body[k] !== undefined) criteria[k] = body[k]
  if (Object.keys(criteria).length) out.criteria = criteria
  return out
}

function assertCanEdit(user, exercise) {
  if (exercise.createdBy && String(exercise.createdBy) !== String(user._id)) {
    throw new HttpError(403, 'Only the therapist who created this exercise can change it', 'forbidden')
  }
}

export const listExercises = asyncHandler(async (req, res) => {
  const filter = {}
  if (req.query.lang) filter.lang = req.query.lang
  if (req.query.sound) filter.sound = req.query.sound
  if (req.query.active !== undefined) filter.isActive = req.query.active ? { $ne: false } : false

  const list = await Exercise.find(filter).sort({ lang: 1, sound: 1, order: 1 }).lean()
  const counts = await ReferenceAudio.aggregate([
    { $match: { exercise: { $in: list.map((e) => e._id) }, isActive: true } },
    { $group: { _id: '$exercise', n: { $sum: 1 } } },
  ])
  const byId = Object.fromEntries(counts.map((c) => [String(c._id), c.n]))
  res.json({ exercises: list.map((e) => dto(e, byId[String(e._id)] || 0)) })
})

export const getExercise = asyncHandler(async (req, res) => {
  const e = await Exercise.findById(req.params.id).lean()
  if (!e) throw new HttpError(404, 'Exercise not found', 'not_found')
  res.json({ exercise: dto(e, await ReferenceAudio.countDocuments({ exercise: e._id, isActive: true })) })
})

export const createExercise = asyncHandler(async (req, res) => {
  const data = pickFields(req.body)
  let warning = null

  if (req.body.youtubeUrl) {
    const r = await resolveYouTube(req.body.youtubeUrl)
    data.youtube = r.data
    warning = r.warning
  }
  if (req.file) data.video = `/uploads/videos/${req.file.filename}`

  const exercise = await Exercise.create({ ...data, createdBy: req.user._id })
  res.status(201).json({ exercise: dto(exercise), warning })
})

export const updateExercise = asyncHandler(async (req, res) => {
  const exercise = await Exercise.findById(req.params.id)
  if (!exercise) throw new HttpError(404, 'Exercise not found', 'not_found')
  assertCanEdit(req.user, exercise)

  const wasActive = exercise.isActive !== false
  const data = pickFields(req.body)
  const { criteria, ...plain } = data
  Object.assign(exercise, plain)
  if (criteria) exercise.criteria = { ...(exercise.criteria?.toObject?.() || {}), ...criteria }

  let warning = null
  if (req.body.youtubeUrl !== undefined) {
    if (req.body.youtubeUrl === '') {
      exercise.youtube = undefined
    } else {
      const r = await resolveYouTube(req.body.youtubeUrl)
      exercise.youtube = r.data
      warning = r.warning
    }
  }
  if (req.file) exercise.video = `/uploads/videos/${req.file.filename}`
  await exercise.save()

  if (wasActive && exercise.isActive === false) {
    const assigned = await AssignedExercise.find({ exercise: exercise._id, status: 'active' }).lean()
    const kids = await Child.find({ _id: { $in: assigned.map((a) => a.child) } })
    await Promise.all(
      kids.map((c) =>
        safeNotify({
          userId: idOf(c.parent),
          type: 'exercise_updated',
          data: { childId: String(c._id), childName: c.name, title: exercise.title, exerciseId: String(exercise._id) },
          pref: 'notifyReminders',
        })
      )
    )
  }

  res.json({ exercise: dto(exercise, await ReferenceAudio.countDocuments({ exercise: exercise._id, isActive: true })), warning })
})

// An exercise with attempts is part of a child's history: switch it off instead of deleting it.
export const deleteExercise = asyncHandler(async (req, res) => {
  const exercise = await Exercise.findById(req.params.id)
  if (!exercise) throw new HttpError(404, 'Exercise not found', 'not_found')
  assertCanEdit(req.user, exercise)

  if (await Attempt.exists({ exercise: exercise._id })) {
    throw new HttpError(409, 'This exercise has attempts in the history. Deactivate it instead of deleting it.', 'has_attempts')
  }

  const refs = await ReferenceAudio.find({ exercise: exercise._id }).lean()
  await Promise.all(refs.map((r) => deleteAudio(r.storage, 'references')))
  await Promise.all([
    ReferenceAudio.deleteMany({ exercise: exercise._id }),
    AssignedExercise.deleteMany({ exercise: exercise._id }),
    Progress.deleteMany({ exercise: exercise._id }),
    exercise.deleteOne(),
  ])
  res.json({ message: 'Exercise deleted' })
})
