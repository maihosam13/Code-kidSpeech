import { LIMITS } from '../constants.js'

// Reads the header of a WAV file (no libraries). Used to check recordings BEFORE they are
// sent to the AI service: type, size, duration, and a readable format.
export function parseWav(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 44) return { ok: false, error: 'too_small' }
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    return { ok: false, error: 'not_wav' }
  }

  let pos = 12
  let fmt = null
  let dataBytes = null

  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4)
    const size = buf.readUInt32LE(pos + 4)
    const start = pos + 8

    if (id === 'fmt ') {
      if (start + 16 > buf.length) return { ok: false, error: 'bad_fmt' }
      fmt = {
        format: buf.readUInt16LE(start),
        channels: buf.readUInt16LE(start + 2),
        sampleRate: buf.readUInt32LE(start + 4),
        bitsPerSample: buf.readUInt16LE(start + 14),
      }
    } else if (id === 'data') {
      const remaining = buf.length - start
      // some writers leave 0 or 0xFFFFFFFF here while streaming
      dataBytes = size === 0 || size === 0xffffffff || size > remaining ? remaining : size
      break
    }
    pos = start + size + (size % 2)
  }

  if (!fmt) return { ok: false, error: 'no_fmt' }
  if (dataBytes === null) return { ok: false, error: 'no_data' }
  if (![1, 3, 0xfffe].includes(fmt.format)) return { ok: false, error: 'unsupported_format' }
  if (!fmt.channels || !fmt.sampleRate || !fmt.bitsPerSample) return { ok: false, error: 'bad_fmt' }

  const bytesPerSecond = fmt.sampleRate * fmt.channels * (fmt.bitsPerSample / 8)
  return { ok: true, ...fmt, dataBytes, durationSec: dataBytes / bytesPerSecond }
}

const MESSAGES = {
  too_large: [413, 'The recording is too large'],
  too_small: [400, 'The file is not a valid WAV recording'],
  not_wav: [400, 'The file must be a WAV recording'],
  no_fmt: [400, 'The WAV file is damaged'],
  bad_fmt: [400, 'The WAV file is damaged'],
  no_data: [400, 'The recording is empty'],
  unsupported_format: [400, 'This audio format is not supported. Please use WAV'],
  too_short: [422, 'The recording is too short. Please try again and say the whole sound'],
  too_long: [422, 'The recording is too long. Please keep it short'],
}

// kind: "attempt" (the child's recording) or "reference" (the therapist's clean recording)
export function validateAudioBuffer(buf, kind = 'attempt') {
  const maxBytes = kind === 'reference' ? LIMITS.referenceMaxBytes : LIMITS.attemptMaxBytes
  const minSec = kind === 'reference' ? LIMITS.referenceMinSec : LIMITS.attemptMinSec
  const maxSec = kind === 'reference' ? LIMITS.referenceMaxSec : LIMITS.attemptMaxSec

  const fail = (code) => ({ ok: false, code, status: MESSAGES[code][0], message: MESSAGES[code][1] })

  if (!Buffer.isBuffer(buf) || buf.length === 0) return fail('too_small')
  if (buf.length > maxBytes) return fail('too_large')

  const info = parseWav(buf)
  if (!info.ok) return fail(info.error)
  if (info.durationSec < minSec) return fail('too_short')
  if (info.durationSec > maxSec) return fail('too_long')

  return {
    ok: true,
    meta: {
      durationSec: Math.round(info.durationSec * 100) / 100,
      sampleRate: info.sampleRate,
      channels: info.channels,
      sizeBytes: buf.length,
    },
  }
}
