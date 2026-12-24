import { Notification } from '../models/Notification.js'
import { HttpError, asyncHandler } from '../utils/http.js'

const dto = (n) => ({
  id: String(n._id),
  type: n.type,
  title: n.title,
  body: n.body,
  data: n.data || {},
  read: !!n.readAt,
  createdAt: n.createdAt,
})

export const listNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id }
  if (req.query.unread) filter.readAt = { $exists: false }
  const [list, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(req.query.limit).lean(),
    Notification.countDocuments({ user: req.user._id, readAt: { $exists: false } }),
  ])
  res.json({ notifications: list.map(dto), unread })
})

export const unreadCount = asyncHandler(async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ user: req.user._id, readAt: { $exists: false } }) })
})

// Only your own notifications can be marked as read
export const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  )
  if (!n) throw new HttpError(404, 'Notification not found', 'not_found')
  res.json({ notification: dto(n) })
})

export const markAllRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ user: req.user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } })
  res.json({ updated: r.modifiedCount })
})
