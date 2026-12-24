import { HttpError } from '../utils/http.js'

// validate({ params, query, body }) with zod schemas. Bad input -> 400 with the list of problems.
// The cleaned values (trimmed, converted to numbers...) replace the originals.
export const validate = (schemas) => (req, res, next) => {
  for (const key of ['params', 'query', 'body']) {
    if (!schemas[key]) continue
    const result = schemas[key].safeParse(req[key] ?? {})
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      const first = issues[0]
      return next(
        new HttpError(400, first.path ? `${first.path}: ${first.message}` : first.message, 'validation_error', { issues })
      )
    }
    req[key] = result.data
  }
  next()
}
