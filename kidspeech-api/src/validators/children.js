import { z } from 'zod'
import { LIMITS } from '../constants.js'
import { lang, objectId } from './common.js'

const age = z.coerce
  .number()
  .int()
  .min(LIMITS.childAgeMin, `The child's age must be between ${LIMITS.childAgeMin} and ${LIMITS.childAgeMax}`)
  .max(LIMITS.childAgeMax, `The child's age must be between ${LIMITS.childAgeMin} and ${LIMITS.childAgeMax}`)

const name = z.string().trim().min(1, "Please enter the child's name").max(60)
const notes = z.string().trim().max(500)

export const createChild = z.object({ name, age, language: lang.optional(), observedDifficulties: notes.optional() })

export const updateChild = z.object({
  name: name.optional(),
  age: age.optional(),
  language: lang.optional(),
  observedDifficulties: notes.optional(),
  // therapist only: "assign these sounds" (all their active exercises)
  sounds: z.array(z.string().trim().min(1).max(10)).min(1).max(20).optional(),
})

export const assignmentParams = z.object({ id: objectId, exerciseId: objectId })

export const reportQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) })

export const createLinkRequest = z.object({
  therapistId: objectId,
  message: z.string().trim().max(300).optional(),
})

export const respondLink = z.object({ action: z.enum(['accept', 'reject', 'cancel', 'end']) })

export const listLinksQuery = z.object({
  status: z.enum(['pending', 'accepted', 'rejected', 'cancelled', 'ended']).optional(),
})

export const therapistsQuery = z.object({ q: z.string().trim().max(60).optional() })

export const createAssignments = z
  .object({
    exerciseIds: z.array(objectId).min(1).max(50).optional(),
    sound: z.string().trim().min(1).max(10).optional(),
    maxAttempts: z.coerce.number().int().min(1).max(100).nullable().optional(),
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.exerciseIds || v.sound, { message: 'Send exerciseIds or a sound' })
