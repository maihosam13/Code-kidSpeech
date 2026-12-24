import mongoose from 'mongoose'

export const objectIdOrNull = (v) => (mongoose.isValidObjectId(v) ? v : null)
