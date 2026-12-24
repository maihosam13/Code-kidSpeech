import { z } from 'zod'
import { objectId } from './common.js'

export const createAttempt = z.object({
  childId: objectId.optional(),
  exerciseId: objectId,
  // made by the browser for every recording: sending it again never creates a second attempt
  clientAttemptId: z
    .string()
    .trim()
    .min(8)
    .max(80)
    .regex(/^[\w-]+$/, 'Invalid attempt id')
    .optional(),
})

export const historyQuery = z.object({
  exerciseId: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
})
