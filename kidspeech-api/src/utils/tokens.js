import crypto from 'node:crypto'

export const newToken = () => crypto.randomBytes(32).toString('hex')
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex')
