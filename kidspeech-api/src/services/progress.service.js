import { AssignedExercise } from '../models/AssignedExercise.js'
import { Attempt } from '../models/Attempt.js'
import { Progress } from '../models/Progress.js'
import { ReferenceAudio } from '../models/ReferenceAudio.js'
import { buildItems } from '../utils/progressLogic.js'

// Everything the pages show about a child is calculated here from the real data:
// the exercises assigned to the child, her COMPLETED attempts and her progress records.
export async function loadChildProgress(child) {
  const assignments = await AssignedExercise.find({ child: child._id, status: 'active' }).populate('exercise').lean()

  // the child only sees active exercises that match her training language
  const rows = assignments.filter(
    (a) => a.exercise && a.exercise.isActive !== false && a.exercise.lang === child.language
  )
  const ids = rows.map((r) => r.exercise._id)

  const [attempts, progress, refs] = await Promise.all([
    Attempt.find({ child: child._id, exercise: { $in: ids }, status: 'completed' }).sort({ createdAt: 1 }).lean(),
    Progress.find({ child: child._id, exercise: { $in: ids } }).lean(),
    ReferenceAudio.aggregate([
      { $match: { exercise: { $in: ids }, isActive: true } },
      { $group: { _id: '$exercise', n: { $sum: 1 } } },
    ]),
  ])

  const refCounts = Object.fromEntries(refs.map((r) => [String(r._id), r.n]))
  const items = buildItems(rows, attempts, progress, refCounts)
  const completed = items.filter((i) => i.completed).length
  const last = attempts.length ? attempts[attempts.length - 1].createdAt : null

  return {
    items,
    sounds: [...new Set(items.map((i) => i.sound))],
    progress: items.length ? Math.round((completed / items.length) * 100) : 0,
    totalAttempts: attempts.length,
    lastActivity: last,
  }
}
