import { Attempt } from '../models/Attempt.js'
import { buildRecommendations } from '../utils/recommendations.js'
import { loadChildProgress } from './progress.service.js'

const avg = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)

// A report built only from the real attempts in the database.
export async function buildReport(child, { days = 30 } = {}) {
  const prog = await loadChildProgress(child)
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

  const [inRange, failed] = await Promise.all([
    Attempt.find({ child: child._id, status: 'completed', createdAt: { $gte: since } }).sort({ createdAt: 1 }).lean(),
    Attempt.countDocuments({ child: child._id, status: 'failed' }),
  ])

  // average score per day (how the similarity changes over time)
  const perDay = new Map()
  for (const a of inRange) {
    const day = a.createdAt.toISOString().slice(0, 10)
    if (!perDay.has(day)) perDay.set(day, [])
    perDay.get(day).push(a.score)
  }
  const series = [...perDay].map(([date, scores]) => ({ date, avgScore: avg(scores), attempts: scores.length }))

  const byExercise = prog.items.map((it) => ({
    exerciseId: it.id,
    title: it.title,
    sound: it.sound,
    soundLabel: it.soundLabel,
    level: it.level,
    status: it.status,
    attemptsCount: it.count,
    best: it.count ? it.best : null,
    average: avg(it.attempts.map((a) => a.score)),
    last: it.last,
    attempts: it.attempts.map((a) => ({ n: a.n, score: a.score, at: a.at })),
  }))

  const completed = prog.items.filter((i) => i.status === 'completed').length
  const recent = [...prog.items.flatMap((i) => i.attempts.map((a) => ({ title: i.title, score: a.score, at: a.at })))]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 8)

  return {
    child: { id: String(child._id), name: child.name, age: child.age, language: child.language },
    periodDays: days,
    totals: {
      assigned: prog.items.length,
      completed,
      notCompleted: prog.items.length - completed,
      attempts: prog.totalAttempts,
      attemptsInPeriod: inRange.length,
      failedAttempts: failed,
      progress: prog.progress,
      averageScore: avg(inRange.map((a) => a.score)),
    },
    series,
    byExercise,
    recent,
    lastActivity: prog.lastActivity,
    ...buildRecommendations({ child, items: prog.items, lastActivity: prog.lastActivity }),
  }
}
