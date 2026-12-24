import { AssignedExercise } from '../models/AssignedExercise.js'
import { Exercise } from '../models/Exercise.js'
import { idOf } from './access.js'
import { safeNotify } from './notification.service.js'

// Assigns exercises to a child. Already assigned ones are left alone; removed ones come back.
export async function assignExercises({ child, exercises, assignedBy, maxAttempts, note }) {
  let added = 0

  for (const ex of exercises) {
    const existing = await AssignedExercise.findOne({ child: child._id, exercise: ex._id })
    if (!existing) {
      await AssignedExercise.create({
        child: child._id,
        exercise: ex._id,
        assignedBy,
        maxAttempts: maxAttempts ?? null,
        note: note || '',
      })
      added++
    } else {
      if (existing.status !== 'active') {
        existing.status = 'active'
        existing.assignedBy = assignedBy
        added++
      }
      if (maxAttempts !== undefined) existing.maxAttempts = maxAttempts
      if (note !== undefined) existing.note = note
      await existing.save()
    }
  }

  if (added) {
    await safeNotify({
      userId: idOf(child.parent),
      type: 'exercise_assigned',
      data: { childId: String(child._id), childName: child.name, count: added },
      pref: 'notifyReminders',
    })
  }
  return { added }
}

// Assigns every active exercise of the given sounds (in the child's language) and removes the
// assignments of the other sounds. Used by the "assigned sounds" buttons of the therapist.
export async function assignSounds({ child, sounds, assignedBy }) {
  const exercises = await Exercise.find({
    lang: child.language,
    sound: { $in: sounds },
    isActive: { $ne: false },
  })
  const { added } = await assignExercises({ child, exercises, assignedBy })

  const current = await AssignedExercise.find({ child: child._id, status: 'active' }).populate('exercise', 'sound')
  for (const a of current) {
    if (a.exercise && !sounds.includes(a.exercise.sound)) {
      a.status = 'removed'
      await a.save()
    }
  }
  return { added }
}
