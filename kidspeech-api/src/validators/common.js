import { z } from 'zod'

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')
export const lang = z.enum(['ar', 'en'])
export const idParam = z.object({ id: objectId })

// multipart forms send everything as text: "" means "not sent", "true"/"false" are booleans
export const blankToUndefined = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema)
export const boolish = z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean())
