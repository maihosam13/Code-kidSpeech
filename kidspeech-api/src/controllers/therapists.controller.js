import { User } from '../models/User.js'
import { asyncHandler } from '../utils/http.js'

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Mothers look for a therapist to send a link request to
export const listTherapists = asyncHandler(async (req, res) => {
  const filter = { role: 'therapist', isActive: { $ne: false } }
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), 'i')
  const list = await User.find(filter).sort({ name: 1 }).limit(50).lean()
  res.json({
    therapists: list.map((t) => ({
      id: String(t._id),
      name: t.name,
      specialty: t.profile?.specialty || '',
      bio: t.profile?.bio || '',
    })),
  })
})
