import bcrypt from 'bcryptjs'
import { signToken } from '../middleware/auth.js'
import { Child } from '../models/Child.js'
import { User } from '../models/User.js'
import { HttpError, asyncHandler } from '../utils/http.js'

export const updateMe = asyncHandler(async (req, res) => {
  const { name, email, language, prefs, profile } = req.body
  const user = req.user

  if (name !== undefined) user.name = name
  if (email !== undefined && email !== user.email) {
    if (await User.exists({ email })) throw new HttpError(409, 'This email is used by another account', 'email_taken')
    user.email = email
  }
  if (language !== undefined) {
    user.language = language
    // the children follow the account language (exercises, videos and recordings are per language)
    if (user.role === 'parent') await Child.updateMany({ parent: user._id }, { language })
  }
  if (prefs) {
    for (const key of ['notifyMessages', 'notifyReminders', 'notifyReports']) {
      if (typeof prefs[key] === 'boolean') user.prefs[key] = prefs[key]
    }
  }
  if (profile && user.role === 'therapist') {
    user.profile = { ...(user.profile?.toObject?.() || {}), ...profile }
  }

  await user.save()
  res.json({ user })
})

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body

  const user = await User.findById(req.user._id).select('+passwordHash')
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(401, 'The current password is incorrect', 'bad_credentials')
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10)
  user.passwordChangedAt = new Date() // old logins (other devices) stop working
  await user.save()
  res.json({ message: 'Password changed', token: signToken(user) }) // this device gets a fresh login
})
