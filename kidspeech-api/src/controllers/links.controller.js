import { Child } from '../models/Child.js'
import { TherapistAssignment } from '../models/TherapistAssignment.js'
import { User } from '../models/User.js'
import { getAccessibleChild, idOf } from '../services/access.js'
import { safeNotify } from '../services/notification.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'

const populate = (q) =>
  q.populate('child', 'name age language').populate('parent', 'name').populate('therapist', 'name profile')

const dto = (l) => ({
  id: String(l._id),
  status: l.status,
  message: l.message,
  createdAt: l.createdAt,
  respondedAt: l.respondedAt || null,
  child: l.child?._id ? { id: String(l.child._id), name: l.child.name, age: l.child.age, language: l.child.language } : { id: idOf(l.child) },
  parent: l.parent?._id ? { id: String(l.parent._id), name: l.parent.name } : { id: idOf(l.parent) },
  therapist: l.therapist?._id
    ? { id: String(l.therapist._id), name: l.therapist.name, specialty: l.therapist.profile?.specialty || '' }
    : { id: idOf(l.therapist) },
})

// Mother: "please follow my child"
export const createRequest = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.id)
  const therapist = await User.findOne({ _id: req.body.therapistId, role: 'therapist', isActive: { $ne: false } })
  if (!therapist) throw new HttpError(404, 'Therapist not found', 'therapist_not_found')

  if (await TherapistAssignment.exists({ child: child._id, status: 'accepted' })) {
    throw new HttpError(409, 'This child is already linked to a therapist. End that link first.', 'already_linked')
  }
  if (await TherapistAssignment.exists({ child: child._id, therapist: therapist._id, status: 'pending' })) {
    throw new HttpError(409, 'You already sent a request to this therapist', 'request_exists')
  }

  const link = await TherapistAssignment.create({
    child: child._id,
    parent: req.user._id,
    therapist: therapist._id,
    message: req.body.message || '',
  })
  await safeNotify({
    userId: therapist._id,
    type: 'link_request',
    data: { childId: String(child._id), childName: child.name, parentName: req.user.name, linkId: String(link._id) },
  })
  res.status(201).json({ request: dto(await populate(TherapistAssignment.findById(link._id))) })
})

// Mother: the requests of her children. Therapist: the requests sent to her.
export const listRequests = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'therapist' ? { therapist: req.user._id } : { parent: req.user._id }
  if (req.query.status) filter.status = req.query.status
  const list = await populate(TherapistAssignment.find(filter).sort({ createdAt: -1 }).limit(100))
  res.json({ requests: list.map(dto) })
})

// accept / reject (therapist) · cancel (mother, while pending) · end (either side, once accepted)
export const respondRequest = asyncHandler(async (req, res) => {
  const link = await TherapistAssignment.findById(req.params.id)
  if (!link) throw new HttpError(404, 'Request not found', 'not_found')

  const isTherapist = req.user.role === 'therapist' && String(link.therapist) === String(req.user._id)
  const isParent = req.user.role === 'parent' && String(link.parent) === String(req.user._id)
  if (!isTherapist && !isParent) throw new HttpError(403, 'This request is not yours', 'forbidden')

  const { action } = req.body
  const child = await Child.findById(link.child)
  const data = { childId: String(link.child), childName: child?.name || '', therapistName: '' }

  if (action === 'accept' || action === 'reject') {
    if (!isTherapist) throw new HttpError(403, 'Only the therapist can answer a request', 'forbidden')
    if (link.status !== 'pending') throw new HttpError(409, 'This request was already answered', 'not_pending')

    link.status = action === 'accept' ? 'accepted' : 'rejected'
    link.respondedAt = new Date()
    try {
      await link.save()
    } catch (err) {
      if (err.code === 11000) throw new HttpError(409, 'This child is already linked to another therapist', 'already_linked')
      throw err
    }
    if (action === 'accept') {
      // the child now has her therapist: the other open requests are closed
      await TherapistAssignment.updateMany(
        { child: link.child, status: 'pending', _id: { $ne: link._id } },
        { status: 'cancelled', respondedAt: new Date() }
      )
    }
    await safeNotify({
      userId: link.parent,
      type: action === 'accept' ? 'link_accepted' : 'link_rejected',
      data: { ...data, therapistName: req.user.name },
    })
  } else if (action === 'cancel') {
    if (!isParent) throw new HttpError(403, 'Only the mother can cancel her request', 'forbidden')
    if (link.status !== 'pending') throw new HttpError(409, 'Only a pending request can be cancelled', 'not_pending')
    link.status = 'cancelled'
    link.respondedAt = new Date()
    await link.save()
  } else {
    if (link.status !== 'accepted') throw new HttpError(409, 'Only an active link can be ended', 'not_accepted')
    link.status = 'ended'
    link.respondedAt = new Date()
    await link.save()
    await safeNotify({
      userId: isParent ? link.therapist : link.parent,
      type: 'link_ended',
      data,
    })
  }

  res.json({ request: dto(await populate(TherapistAssignment.findById(link._id))) })
})
