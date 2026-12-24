import { config } from '../config.js'
import { HttpError } from '../utils/http.js'
import { canonicalUrl, embedUrl, parseYouTubeId } from '../utils/youtube.js'

// Checks that a YouTube link is valid and that the video can be embedded (YouTube oEmbed).
// Returns the data to save. Throws 400 for a bad link and 422 for a private / removed / not embeddable video.
export async function resolveYouTube(input) {
  const videoId = parseYouTubeId(input)
  if (!videoId) throw new HttpError(400, 'This is not a valid YouTube link', 'invalid_youtube_url')

  const data = { url: canonicalUrl(videoId), videoId, embedUrl: embedUrl(videoId), embedVerified: false }
  if (!config.youtubeVerify) return { data, warning: null }

  let res
  try {
    res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(data.url)}&format=json`, {
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    // no internet: the link is valid but could not be checked right now
    return { data, warning: 'The video could not be verified right now. Please check that it plays.' }
  }

  if (res.ok) {
    const info = await res.json().catch(() => ({}))
    return { data: { ...data, embedVerified: true, title: info.title }, warning: null }
  }
  if ([401, 403, 404].includes(res.status)) {
    throw new HttpError(422, 'This YouTube video is private, removed, or does not allow embedding', 'youtube_not_embeddable')
  }
  return { data, warning: 'The video could not be verified right now. Please check that it plays.' }
}
