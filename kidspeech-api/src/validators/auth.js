import { z } from 'zod'
import { LIMITS } from '../constants.js'
import { lang } from './common.js'

const email = z.string().trim().toLowerCase().email('Please enter a valid email').max(120)

export const register = z.object({
  name: z.string().trim().min(1, 'Please enter your name').max(80),
  email,
  password: z.string().min(6, 'The password must be at least 6 characters').max(100),
  role: z.enum(['parent', 'therapist']).optional(),
  language: lang.optional(),
  childName: z.string().trim().min(1).max(60).optional(),
  childAge: z.coerce
    .number()
    .int()
    .min(LIMITS.childAgeMin, `The child's age must be between ${LIMITS.childAgeMin} and ${LIMITS.childAgeMax}`)
    .max(LIMITS.childAgeMax, `The child's age must be between ${LIMITS.childAgeMin} and ${LIMITS.childAgeMax}`)
    .optional(),
  specialty: z.string().trim().max(100).optional(),
})

export const login = z.object({
  email,
  password: z.string().min(1, 'Please enter your password').max(100),
})

export const forgotPassword = z.object({ email })

export const resetPassword = z.object({
  token: z.string().min(10).max(200),
  password: z.string().min(6, 'The password must be at least 6 characters').max(100),
})

export const updateMe = z.object({
  name: z.string().trim().min(1, 'Please enter your name').max(80).optional(),
  email: email.optional(),
  language: lang.optional(),
  prefs: z
    .object({
      notifyMessages: z.boolean().optional(),
      notifyReminders: z.boolean().optional(),
      notifyReports: z.boolean().optional(),
    })
    .optional(),
  profile: z
    .object({ specialty: z.string().trim().max(100).optional(), bio: z.string().trim().max(500).optional() })
    .optional(),
})

export const changePassword = z.object({
  currentPassword: z.string().min(1, 'Please enter your current password').max(100),
  newPassword: z.string().min(6, 'The new password must be at least 6 characters').max(100),
})
