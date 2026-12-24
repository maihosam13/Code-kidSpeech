export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}`, code: 'not_found' })
}

// Must keep 4 parameters, that is how Express knows it is the error handler
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', '), code: 'validation_error' })
  }
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id', code: 'invalid_id' })
  if (err.code === 11000) return res.status(409).json({ message: 'This item already exists', code: 'duplicate' })
  if (err.name === 'MulterError') {
    const tooBig = err.code === 'LIMIT_FILE_SIZE'
    return res.status(tooBig ? 413 : 400).json({ message: tooBig ? 'The file is too large' : err.message, code: 'upload_error' })
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON', code: 'bad_json' })

  const status = err.status || 500
  if (status === 500) console.error(err)
  const body = { message: status === 500 ? 'Server error' : err.message, code: err.code && typeof err.code === 'string' ? err.code : undefined }
  if (err.details) body.details = err.details
  res.status(status).json(body)
}
