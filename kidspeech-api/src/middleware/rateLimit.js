import { config } from '../config.js'
import { HttpError } from '../utils/http.js'

// Small in-memory limiter (per IP). Enough to stop someone from spamming the reset endpoints.
export function rateLimit({ windowMs, max, message = 'Too many attempts. Please try again in a few minutes.', key: keyOf }) {
  const hits = new Map()

  return (req, res, next) => {
    if (config.env === 'test') return next() // the automatic tests send many requests on purpose
    const now = Date.now()
    const key = keyOf ? keyOf(req) : req.ip
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs)

    if (recent.length >= max) {
      res.set('Retry-After', String(Math.ceil((windowMs - (now - recent[0])) / 1000)))
      return next(new HttpError(429, message))
    }

    recent.push(now)
    hits.set(key, recent)

    if (hits.size > 5000) {
      for (const [k, list] of hits) if (!list.some((t) => now - t < windowMs)) hits.delete(k)
    }
    next()
  }
}
