export class HttpError extends Error {
  // code: short machine-readable text (e.g. "ai_unreachable"), details: extra data for the client
  constructor(status, message, code, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

// Lets us write async controllers without try/catch
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

export const EMAIL_RE = /^\S+@\S+\.\S+$/
