import { Child } from '../models/Child.js'
import { TherapistAssignment } from '../models/TherapistAssignment.js'
import { childDto, linkedChildIds } from '../services/access.js'
import { loadChildProgress } from '../services/progress.service.js'
import { asyncHandler } from '../utils/http.js'
import { isLowStreak } from '../utils/progressLogic.js'

const DAY = 24 * 60 * 60 * 1000

export const therapistDashboard = asyncHandler(async (req, res) => {
  const ids = await linkedChildIds(req.user._id)
  const [kids, pendingRequests] = await Promise.all([
    Child.find({ _id: { $in: ids } }).sort({ createdAt: 1 }).populate('parent', 'name email'),
    TherapistAssignment.countDocuments({ therapist: req.user._id, status: 'pending' }),
  ])

  const children = await Promise.all(
    kids.map(async (c) => {
      const p = await loadChildProgress(c)
      const reasons = []
      if (p.items.some((i) => i.status !== 'completed' && isLowStreak(i.attempts.map((a) => a.score)))) reasons.push('low_scores')
      const last = p.lastActivity ? new Date(p.lastActivity).getTime() : null
      if (p.items.some((i) => i.status === 'pending') && (last === null || Date.now() - last >= 3 * DAY)) reasons.push('inactive')
      return childDto(c, { sounds: p.sounds, progress: p.progress, totalAttempts: p.totalAttempts, lastActivity: p.lastActivity, attention: reasons })
    })
  )

  const today = new Date().toDateString()
  res.json({
    totals: {
      children: children.length,
      pendingRequests,
      activeToday: children.filter((c) => c.lastActivity && new Date(c.lastActivity).toDateString() === today).length,
      needAttention: children.filter((c) => c.attention.length).length,
    },
    children,
  })
})
