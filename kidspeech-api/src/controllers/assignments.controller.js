import { AssignedExercise } from '../models/AssignedExercise.js'
import { Exercise } from '../models/Exercise.js'
import { getAccessibleChild } from '../services/access.js'
import { assignExercises } from '../services/assignment.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'
import { objectIdOrNull } from './helpers.js'

const dto = (a) => ({
  id: String(a._id),
  status: a.status,
  maxAttempts: a.maxAttempts ?? null,
  note: a.note || '',
  assignedAt: a.createdAt,
  exercise: a.exercise?._id
    ? { id: String(a.exercise._id), title: a.exercise.title, sound: a.exercise.sound, soundLabel: a.exercise.soundLabel, level: a.exercise.level, lang: a.exercise.lang, isActive: a.exercise.isActive !== false }
    : { id: String(a.exercise) },
})

export const listAssignments = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const list = await AssignedExercise.find({ child: child._id, status: 'active' }).populate('exercise').lean()
  res.json({ assignments: list.map(dto) })
})

// Only the therapist who follows the child can assign 
export const createAssignments = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const { exerciseIds, sound, maxAttempts, note } = req.body

  const filter = { lang: child.language, isActive: { $ne: false } }
  if (exerciseIds) filter._id = { $in: exerciseIds }
  else filter.sound = sound

  const exercises = await Exercise.find(filter)
  if (!exercises.length) throw new HttpError(404, 'No matching active exercises in the child language', 'exercise_not_found')
  if (exerciseIds && exercises.length !== new Set(exerciseIds).size) {
    throw new HttpError(400, 'Some exercises do not exist, are inactive, or are in another language', 'validation_error')
  }

  const { added } = await assignExercises({ child, exercises, assignedBy: req.user._id, maxAttempts, note })
  res.status(201).json({ added, total: exercises.length })
})

export const removeAssignment = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const exerciseId = objectIdOrNull(req.params.exerciseId)
  if (!exerciseId) throw new HttpError(400, 'Invalid id', 'invalid_id')

  const a = await AssignedExercise.findOne({ child: child._id, exercise: exerciseId, status: 'active' })
  if (!a) throw new HttpError(404, 'This exercise is not assigned to the child', 'not_found')
  a.status = 'removed'
  await a.save()
  res.json({ message: 'Removed' })
})
