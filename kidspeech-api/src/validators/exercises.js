import { z } from 'zod'
import { DIFFICULTIES } from '../constants.js'
import { blankToUndefined, boolish, lang, objectId } from './common.js'

const int = (min, max) => blankToUndefined(z.coerce.number().int().min(min).max(max).optional())
const text = (max) => z.string().trim().max(max).optional()

// every field is optional here; "create" checks the required ones below
const fields = {
  key: z.string().trim().regex(/^[a-z0-9-]+$/i, 'Use letters, numbers and dashes only').max(40),
  lang,
  sound: z.string().trim().min(1).max(10),
  soundLabel: z.string().trim().min(1).max(10),
  targetText: text(80),
  level: int(1, 20),
  levelName: text(60),
  difficulty: z.enum(DIFFICULTIES),
  order: int(1, 100),
  title: z.string().trim().min(1).max(120),
  desc: text(500),
  say: text(80),
  color: z.string().trim().regex(/^#[0-9a-f]{6}$/i, 'Use a color like #7C5CFF'),
  isActive: boolish,
  youtubeUrl: z.string().trim().max(300), // "" removes the video
  minAttempts: int(1, 20),
  window: int(1, 20),
  avgScore: int(1, 100),
}

export const updateExercise = z.object(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()])))

export const createExercise = z.object({
  ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()])),
  key: fields.key,
  lang: fields.lang,
  sound: fields.sound,
  soundLabel: fields.soundLabel,
  title: fields.title,
  level: z.coerce.number().int().min(1).max(20),
  order: z.coerce.number().int().min(1).max(100),
})

export const listExercisesQuery = z.object({
  lang: lang.optional(),
  sound: z.string().trim().max(10).optional(),
  active: boolish.optional(),
})

export const addReference = z.object({
  targetText: blankToUndefined(z.string().trim().min(1).max(80).optional()),
  label: text(80),
  lang: lang.optional(),
})

export const refParams = z.object({ id: objectId, refId: objectId })
