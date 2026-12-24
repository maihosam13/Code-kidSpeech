import { config } from '../config.js'
import { Attempt } from '../models/Attempt.js'
import { Child } from '../models/Child.js'
import { Progress } from '../models/Progress.js'
import { ReferenceAudio } from '../models/ReferenceAudio.js'
import { TherapistAssignment } from '../models/TherapistAssignment.js'
import { HttpError } from '../utils/http.js'
import { isLowStreak, meets } from '../utils/progressLogic.js'
import { validateAudioBuffer } from '../utils/wav.js'
import { getAccessibleChild } from './access.js'
import { evaluateWithAI } from './ai.service.js'
import { safeNotify } from './notification.service.js'
import { loadChildProgress } from './progress.service.js'
import { readAudio, saveAudio } from './storage.service.js'

// The whole life of one attempt. The audio analysis lives here, apart from users and exercises.
//
//   validate the file -> check the child may do this exercise -> save the attempt as "processing"
//   -> send to the AI service -> save the result ("completed") or the failure ("failed")
//   -> decide if the step is completed (several attempts) -> notify the therapist if needed
//
// The attempt is saved BEFORE the AI is called, so a failure never loses it. The browser sends a
// clientAttemptId: sending the same one again (double click, retry) never creates a second attempt.

async function createAttemptDoc({ child, exerciseId, clientAttemptId, audio }) {
  for (let i = 0; i < 4; i++) {
    const last = await Attempt.findOne({ child: child._id, exercise: exerciseId })
      .sort({ attemptNumber: -1 })
      .select('attemptNumber')
      .lean()
    try {
      return await Attempt.create({
        child: child._id,
        exercise: exerciseId,
        attemptNumber: (last?.attemptNumber || 0) + 1,
        status: 'processing',
        clientAttemptId,
        audio,
        startedAt: new Date(),
      })
    } catch (err) {
      if (err.code !== 11000) throw err
      if (clientAttemptId && /clientAttemptId/.test(String(err.message))) {
        throw new HttpError(409, 'This attempt is already being processed', 'duplicate_attempt')
      }
      // two attempts at the same moment got the same number: try again with the next one
    }
  }
  throw new HttpError(409, 'Could not save the attempt, please try again', 'attempt_conflict')
}

async function loadReferences(exerciseId) {
  const docs = await ReferenceAudio.find({ exercise: exerciseId, isActive: true }).lean()
  const refs = []
  for (const d of docs) {
    try {
      refs.push({ name: `${d._id}.wav`, buffer: await readAudio(d.storage, 'references') })
    } catch (err) {
      console.error(`Reference ${d._id} could not be read:`, err.message)
    }
  }
  if (!refs.length) throw new HttpError(500, 'The reference recordings could not be read', 'reference_unreadable')
  return refs
}

export async function submitAttempt({ user, childId, exerciseId, clientAttemptId, file }) {
  // 1) which child?
  let child
  if (childId) {
    child = await getAccessibleChild(user, childId)
  } else {
    const kids = await Child.find({ parent: user._id }).limit(2)
    if (kids.length !== 1) {
      throw new HttpError(400, kids.length ? 'Please choose a child' : 'No child found for this account', 'child_required')
    }
    child = kids[0]
  }

  // 2) the recording itself: really a WAV, not too big, not too short or long
  if (!file?.buffer) throw new HttpError(400, 'The recording is missing', 'audio_missing')
  const check = validateAudioBuffer(file.buffer, 'attempt')
  if (!check.ok) throw new HttpError(check.status, check.message, `audio_${check.code}`)

  // 3) may this child do this exercise now?
  const prog = await loadChildProgress(child)
  const item = prog.items.find((i) => i.id === String(exerciseId))
  if (!item) throw new HttpError(404, 'This exercise is not assigned to this child', 'exercise_not_assigned')
  if (item.status === 'locked') throw new HttpError(403, 'Finish the previous step first', 'step_locked')
  if (!item.hasReference) {
    throw new HttpError(409, 'This exercise has no reference recording yet. Please ask the therapist.', 'no_reference')
  }
  if (item.maxAttempts !== null && !item.completed && item.count >= item.maxAttempts) {
    throw new HttpError(409, 'The maximum number of attempts was reached. Please ask the therapist.', 'max_attempts')
  }

  // 4) the same request twice?
  let attempt = clientAttemptId ? await Attempt.findOne({ child: child._id, clientAttemptId }) : null
  if (attempt) {
    if (String(attempt.exercise) !== String(exerciseId)) {
      throw new HttpError(409, 'This attempt id belongs to another exercise', 'duplicate_attempt')
    }
    if (attempt.status === 'completed') {
      // same answer as before, the AI is NOT called again
      return {
        replay: true,
        attemptId: String(attempt._id),
        attemptNumber: attempt.attemptNumber,
        status: 'completed',
        score: attempt.score,
        distance: attempt.distance,
        attemptsCount: item.count,
        completed: item.completed,
        newlyCompleted: false,
        triesLeft: Math.max(item.criteria.minAttempts - item.count, 0),
        attemptsLeft: item.attemptsLeft,
        nextExerciseId: item.nextId,
      }
    }
    const fresh = attempt.startedAt && Date.now() - attempt.startedAt.getTime() < config.aiTimeoutMs + 5000
    if (attempt.status === 'processing' && fresh) {
      throw new HttpError(409, 'This attempt is still being processed', 'attempt_in_progress')
    }
    // "failed" (or an old unfinished one): try again with the new recording
    attempt.status = 'processing'
    attempt.error = undefined
    attempt.retries += 1
    attempt.startedAt = new Date()
    attempt.audio = check.meta
    await attempt.save()
  } else {
    attempt = await createAttemptDoc({ child, exerciseId, clientAttemptId, audio: check.meta })
  }

  // 5) the AI
  try {
    const references = await loadReferences(exerciseId)
    const ai = await evaluateWithAI({ audio: file.buffer, references })
    attempt.status = 'completed'
    attempt.score = ai.score
    attempt.distance = ai.distance
    attempt.model = ai.model
    attempt.completedAt = new Date()
    if (config.storeChildAudio) {
      try {
        const saved = await saveAudio({ buffer: file.buffer, folder: 'attempts' })
        attempt.audioStorage = { provider: saved.provider, key: saved.key }
      } catch (err) {
        console.error('Could not keep the child recording:', err.message)
      }
    }
    await attempt.save()
  } catch (err) {
    attempt.status = 'failed'
    attempt.error = { code: err.code || 'ai_error', message: err.message }
    await attempt.save()
    throw new HttpError(err.status || 502, err.message, err.code || 'ai_error', {
      attemptId: String(attempt._id),
      retryable: err.code !== 'ai_bad_audio',
    })
  }

  // 6) is the step completed? (several attempts, never one)
  const scores = [...item.attempts.map((a) => a.score), attempt.score]
  const completed = item.completed || meets(item.criteria, scores)
  const newlyCompleted = completed && !item.completed
  if (newlyCompleted) {
    await Progress.findOneAndUpdate(
      { child: child._id, exercise: exerciseId },
      { completed: true, completedAt: new Date() },
      { upsert: true }
    )
  }

  // 7) tell the therapist when it is worth her attention
  const link = await TherapistAssignment.findOne({ child: child._id, status: 'accepted' })
  if (link) {
    const data = { childId: String(child._id), childName: child.name, exerciseId: String(exerciseId), title: item.title }
    if (newlyCompleted) await safeNotify({ userId: link.therapist, type: 'step_completed', data })
    else if (isLowStreak(scores)) await safeNotify({ userId: link.therapist, type: 'needs_attention', data })
  }

  return {
    replay: false,
    attemptId: String(attempt._id),
    attemptNumber: attempt.attemptNumber,
    status: 'completed',
    score: attempt.score,
    distance: attempt.distance,
    attemptsCount: scores.length,
    completed,
    newlyCompleted,
    triesLeft: Math.max(item.criteria.minAttempts - scores.length, 0),
    attemptsLeft: item.maxAttempts === null ? null : Math.max(item.maxAttempts - scores.length, 0),
    nextExerciseId: item.nextId,
  }
}
