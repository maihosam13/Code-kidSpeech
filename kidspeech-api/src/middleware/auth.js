import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/User.js'
import { HttpError, asyncHandler } from '../utils/http.js'

export const signToken = (user) => jwt.sign({ id: String(user._id) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })

// Every protected route needs:  Authorization: Bearer <token>
export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) throw new HttpError(401, 'Please login first')

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch {
    throw new HttpError(401, 'Your session expired, please login again')
  }

  const user = await User.findById(payload.id)
  if (!user || user.isActive === false) throw new HttpError(401, 'This account no longer exists')
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    throw new HttpError(401, 'Your password was changed. Please login again')
  }
  req.user = user
  next()
})

export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : next(new HttpError(403, 'You are not allowed to do this'))
