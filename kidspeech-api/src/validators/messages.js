import { z } from 'zod'
import { blankToUndefined, boolish, objectId } from './common.js'

export const sendMessage = z.object({ text: z.string().trim().min(1, 'The message is empty').max(500, 'The message is too long') })
export const childIdParam = z.object({ childId: objectId })
export const notificationsQuery = z.object({
  unread: boolish.optional(),
  limit: blankToUndefined(z.coerce.number().int().min(1).max(100).default(30)),
})
