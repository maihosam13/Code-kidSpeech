import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { signToken } from '../middleware/auth.js'
import { Child } from '../models/Child.js'
import { PasswordReset } from '../models/PasswordReset.js'
import { User } from '../models/User.js'
import { childDto } from '../services/access.js'
import { sendResetEmail } from '../services/mail.service.js'
import { HttpError, asyncHandler } from '../utils/http.js'
import { hashToken, newToken } from '../utils/tokens.js'

async function childrenOf(userId) {
  const list = await Child.find({ parent: userId }).sort({ createdAt: 1 })
  return list.map((c) => childDto(c))
}

const sessionPayload = async (user) => {
  const children = user.role === 'parent' ? await childrenOf(user._id) : []
  return { user, children, child: children[0] || null }
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'parent', language = 'en', childName, childAge, specialty } = req.body

  if (role === 'therapist' && !config.allowTherapistSignup) {
    throw new HttpError(403, 'Therapist accounts are created by the clinic', 'forbidden')
  }
  if (await User.exists({ email })) throw new HttpError(409, 'This email is already registered', 'email_taken')

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    language,
    ...(role === 'therapist' && specialty ? { profile: { specialty } } : {}),
  })

  if (role === 'parent') {
    await Child.create({
      parent: user._id,
      name: childName || (language === 'ar' ? 'طفلك' : 'Your child'),
      age: childAge ?? 5,
      language,
    })
  }

  res.status(201).json({ token: signToken(user), ...(await sessionPayload(user)) })
})

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body
  const user = await User.findOne({ email }).select('+passwordHash')
  const ok = user && user.isActive !== false && (await bcrypt.compare(password, user.passwordHash))
  if (!ok) throw new HttpError(401, 'Incorrect email or password', 'bad_credentials')

  res.json({ token: signToken(user), ...(await sessionPayload(user)) })
})

export const me = asyncHandler(async (req, res) => {
  res.json(await sessionPayload(req.user))
})

const GENERIC = 'If an account exists for this email, we sent a link to reset the password.'

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email })
  if (user) {
    await PasswordReset.deleteMany({ user: user._id }) 
    const token = newToken()
    await PasswordReset.create({
      user: user._id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + config.resetMinutes * 60 * 1000),
    })
    const link = `${config.clientUrl}/reset-password?token=${token}`
    // not awaited: the answer is just as fast whether the account exists or not
    sendResetEmail({ to: user.email, name: user.name, link }).catch((err) =>
      console.error('Could not send the reset email:', err.message)
    )
  }
  res.json({ message: GENERIC })
})

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body
  const invalid = new HttpError(400, 'This reset link is invalid or has expired. Please request a new one.', 'invalid_reset_link')

  const record = await PasswordReset.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } })
  if (!record) throw invalid

  const user = await User.findById(record.user).select('+passwordHash')
  if (!user) {
    await record.deleteOne()
    throw invalid
  }

  user.passwordHash = await bcrypt.hash(password, 10)
  user.passwordChangedAt = new Date() // every old login stops working
  await user.save()
  await PasswordReset.deleteMany({ user: user._id }) // the link works only once

  res.json({ message: 'Your password has been changed. You can login now.' })
})
