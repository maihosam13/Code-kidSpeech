import { config } from '../config.js'
import { HttpError } from '../utils/http.js'

// Sends the child's recording + the reference recordings to the Python AI service
// (wav2vec 2.0 + DTW). It only measures how SIMILAR the two sounds are.
// Errors are labelled so the attempt can be saved as "failed" and retried later.
export async function evaluateWithAI({ audio, references }) {
  const form = new FormData()
  form.append('audio', new Blob([audio], { type: 'audio/wav' }), 'recording.wav')
  for (const ref of references) {
    form.append('references', new Blob([ref.buffer], { type: 'audio/wav' }), ref.name)
  }

  let res
  try {
    res = await fetch(`${config.aiUrl}/evaluate`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(config.aiTimeoutMs),
    })
  } catch (err) {
    if (err.name === 'TimeoutError') {
      throw new HttpError(504, 'The analysis took too long. Please try again.', 'ai_timeout')
    }
    throw new HttpError(503, 'The analysis service is not available right now. Please try again later.', 'ai_unreachable')
  }

  let data = {}
  try {
    data = await res.json()
  } catch {
    /* not json */
  }

  if (!res.ok) {
    // 400 from the AI service = a bad recording (too short, silent...). Everything else = AI problem.
    if (res.status === 400) throw new HttpError(422, data.detail || 'The recording could not be analysed', 'ai_bad_audio')
    throw new HttpError(502, 'The analysis service failed. Please try again.', 'ai_error')
  }
  if (typeof data.score !== 'number') throw new HttpError(502, 'The analysis service returned an unexpected answer', 'ai_error')

  return { score: Math.max(0, Math.min(100, Math.round(data.score))), distance: data.distance, model: data.model }
}
