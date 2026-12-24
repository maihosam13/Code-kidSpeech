import { Child } from '../models/Child.js'
import { Message } from '../models/Message.js'
import { TherapistAssignment } from '../models/TherapistAssignment.js'
import { acceptedLink, getAccessibleChild, idOf, linkedChildIds } from '../services/access.js'
import { safeNotify } from '../services/notification.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'

const msgDto = (m) => ({ id: String(m._id), from: m.senderRole, text: m.text, at: m.createdAt })

// One conversation per child: the mother and the therapist who follows the child.
export const listThreads = asyncHandler(async (req, res) => {
  const kids =
    req.user.role === 'therapist'
      ? await Child.find({ _id: { $in: await linkedChildIds(req.user._id) } }).populate('parent', 'name').sort({ createdAt: 1 })
      : await Child.find({ parent: req.user._id }).populate('parent', 'name').sort({ createdAt: 1 })

  const links = await TherapistAssignment.find({ child: { $in: kids.map((k) => k._id) }, status: 'accepted' }).lean()
  const linked = new Set(links.map((l) => String(l.child)))

  const threads = await Promise.all(
    kids.map(async (c) => {
      const last = await Message.findOne({ child: c._id }).sort({ createdAt: -1 }).lean()
      return {
        childId: String(c._id),
        childName: c.name,
        parentName: c.parent?.name || '',
        canMessage: linked.has(String(c._id)),
        last: last ? msgDto(last) : null,
      }
    })
  )
  res.json({ threads })
})

export const getThread = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.childId)
  const messages = await Message.find({ child: child._id }).sort({ createdAt: 1 }).limit(300).lean()
  res.json({
    childId: String(child._id),
    childName: child.name,
    parentName: child.parent?.name || '',
    messages: messages.map(msgDto),
  })
})

export const sendMessage = asyncHandler(async (req, res) => {
  const child = await getAccessibleChild(req.user, req.params.childId)
  const link = await acceptedLink(child._id)
  if (!link) throw new HttpError(409, 'Link a therapist to this child first, then you can send messages', 'link_required')

  const message = await Message.create({
    child: child._id,
    sender: req.user._id,
    senderRole: req.user.role,
    text: req.body.text,
  })

  const toParent = req.user.role === 'therapist'
  await safeNotify({
    userId: toParent ? idOf(child.parent) : idOf(link.therapist),
    type: 'new_message',
    data: { childId: String(child._id), childName: child.name, fromName: req.user.name },
    pref: 'notifyMessages',
  })
  res.status(201).json({ message: msgDto(message) })
})
