import { Child } from '../models/Child.js'
import { Exercise } from '../models/Exercise.js'
import { TherapistAssignment } from '../models/TherapistAssignment.js'
import { acceptedLink, childDto, getAccessibleChild, linkedChildIds } from '../services/access.js'
import { assignSounds } from '../services/assignment.service.js'
import { loadChildProgress } from '../services/progress.service.js'
import { buildReport } from '../services/report.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'
import { buildRecommendations } from '../utils/recommendations.js'

const therapistInfo = (link) =>
  link ? { id: String(link.therapist._id), name: link.therapist.name, specialty: link.therapist.profile?.specialty || '', linkId: String(link._id) } : null

export const listChildren = asyncHandler(async (req, res) => {
  if (req.user.role === 'parent') {
    const kids = await Child.find({ parent: req.user._id }).sort({ createdAt: 1 }).populate('parent', 'name email')
    const links = await TherapistAssignment.find({ child: { $in: kids.map((k) => k._id) }, status: { $in: ['pending', 'accepted'] } })
      .populate('therapist', 'name profile')
      .lean()
    const data = kids.map((k) => {
      const mine = links.filter((l) => String(l.child) === String(k._id))
      const accepted = mine.find((l) => l.status === 'accepted')
      const pending = mine.find((l) => l.status === 'pending')
      return childDto(k, { therapist: therapistInfo(accepted), pendingRequest: pending ? therapistInfo(pending) : null })
    })
    return res.json({ children: data })
  }

  const ids = await linkedChildIds(req.user._id)
  const kids = await Child.find({ _id: { $in: ids } }).sort({ createdAt: 1 }).populate('parent', 'name email')
  const data = await Promise.all(
    kids.map(async (c) => {
      const p = await loadChildProgress(c)
      return childDto(c, { sounds: p.sounds, progress: p.progress, totalAttempts: p.totalAttempts, lastActivity: p.lastActivity })
    })
  )
  res.json({ children: data })
})

export const createChild = asyncHandler(async (req, res) => {
  const { name, age, language, observedDifficulties } = req.body
  const child = await Child.create({
    parent: req.user._id,
    name,
    age,
    language: language || req.user.language,
    observedDifficulties: observedDifficulties || '',
  })
  res.status(201).json({ child: childDto(child) })
})

export const getChild = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const [p, link] = await Promise.all([loadChildProgress(child), acceptedLink(child._id)])
  res.json({
    child: childDto(child, { sounds: p.sounds, therapist: therapistInfo(link) }),
    items: p.items,
    progress: p.progress,
    totalAttempts: p.totalAttempts,
    lastActivity: p.lastActivity,
  })
})

export const updateChild = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const { name, age, language, observedDifficulties, sounds } = req.body
  const isParent = req.user.role === 'parent'

  if (sounds !== undefined) {
    if (isParent) throw new HttpError(403, 'Only the therapist can assign sounds', 'forbidden')
    const allowed = await Exercise.distinct('sound', { lang: child.language, isActive: { $ne: false } })
    if (!sounds.every((s) => allowed.includes(s))) {
      throw new HttpError(400, `Sounds must be taken from: ${allowed.join(', ')}`, 'validation_error')
    }
    await assignSounds({ child, sounds, assignedBy: req.user._id })
  }

  if ([name, age, language, observedDifficulties].some((v) => v !== undefined)) {
    if (!isParent) throw new HttpError(403, "Only the mother can change the child's profile", 'forbidden')
    if (name !== undefined) child.name = name
    if (age !== undefined) child.age = age
    if (language !== undefined) child.language = language
    if (observedDifficulties !== undefined) child.observedDifficulties = observedDifficulties
    await child.save()
  }

  const p = await loadChildProgress(child)
  res.json({ child: childDto(child, { sounds: p.sounds }) })
})

export const getReport = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  res.json(await buildReport(child, { days: req.query.days }))
})

export const getRecommendations = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const p = await loadChildProgress(child)
  res.json(buildRecommendations({ child, items: p.items, lastActivity: p.lastActivity }))
})
