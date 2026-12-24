import { DEFAULT_CRITERIA } from '../constants.js'

// Pure functions (no database here), so they are easy to test.

export function criteriaOf(exercise) {
  const c = exercise.criteria || {}
  return {
    minAttempts: c.minAttempts ?? DEFAULT_CRITERIA.minAttempts,
    window: c.window ?? DEFAULT_CRITERIA.window,
    avgScore: c.avgScore ?? DEFAULT_CRITERIA.avgScore,
  }
}

// One lucky attempt is never enough: needs several attempts and a good recent average.
export function meets(criteria, scores) {
  if (scores.length < criteria.minAttempts) return false
  const recent = scores.slice(-criteria.window)
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length
  return avg >= criteria.avgScore
}

// The last `n` scores are all below `threshold` (the child may need the therapist's attention)
export function isLowStreak(scores, n = 3, threshold = 50) {
  return scores.length >= n && scores.slice(-n).every((s) => s < threshold)
}

// rows     : lean AssignedExercise docs (status "active") with `exercise` populated
// attempts : lean Attempt docs of that child, status "completed", oldest first
// progress : lean Progress docs of that child
// refCounts: { [exerciseId]: number of active reference recordings }
export function buildItems(rows, attempts, progress, refCounts = {}) {
  const attemptsBy = {}
  for (const a of attempts) {
    ;(attemptsBy[String(a.exercise)] ||= []).push({ score: a.score, at: a.createdAt, n: a.attemptNumber })
  }

  const done = new Set(progress.filter((p) => p.completed).map((p) => String(p.exercise)))

  const bySound = {}
  for (const r of rows) (bySound[r.exercise.sound] ||= []).push(r)

  const items = []
  for (const sound of Object.keys(bySound).sort()) {
    const list = bySound[sound].sort((a, b) => a.exercise.order - b.exercise.order)

    list.forEach((row, i) => {
      const e = row.exercise
      const id = String(e._id)
      const completed = done.has(id)
      const previousDone = i === 0 ? true : done.has(String(list[i - 1].exercise._id))
      const my = attemptsBy[id] || []
      const scores = my.map((a) => a.score)
      const maxAttempts = row.maxAttempts ?? null

      items.push({
        id,
        assignmentId: String(row._id),
        key: e.key,
        sound: e.sound,
        soundLabel: e.soundLabel,
        targetText: e.targetText || e.say || '',
        level: e.level,
        levelName: e.levelName,
        difficulty: e.difficulty || 'easy',
        title: e.title,
        desc: e.desc,
        say: e.say,
        color: e.color,
        video: e.video || '',
        youtube: e.youtube?.videoId ? { videoId: e.youtube.videoId, embedUrl: e.youtube.embedUrl } : null,
        hasReference: (refCounts[id] || 0) > 0,
        criteria: criteriaOf(e),
        status: completed ? 'completed' : previousDone ? 'pending' : 'locked',
        completed,
        attempts: my,
        count: scores.length,
        best: scores.length ? Math.max(...scores) : 0,
        last: scores.length ? scores[scores.length - 1] : null,
        maxAttempts,
        attemptsLeft: maxAttempts === null ? null : Math.max(maxAttempts - scores.length, 0),
        stepLabel: `Step ${i + 1} of ${list.length}`,
        nextId: i < list.length - 1 ? String(list[i + 1].exercise._id) : null,
      })
    })
  }
  return items
}
