// We only EMBED YouTube videos (an iframe). We never download or re-upload them.
const HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
  'youtu.be', 'www.youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com',
])
const ID_RE = /^[A-Za-z0-9_-]{11}$/

export function parseYouTubeId(input) {
  let url
  try {
    url = new URL(String(input).trim())
  } catch {
    return null
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null
  const host = url.hostname.toLowerCase()
  if (!HOSTS.has(host)) return null

  let id = null
  if (host.endsWith('youtu.be')) {
    id = url.pathname.slice(1).split('/')[0]
  } else if (url.pathname === '/watch') {
    id = url.searchParams.get('v')
  } else {
    const m = url.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/)
    if (m) id = m[2]
  }
  return id && ID_RE.test(id) ? id : null
}

export const canonicalUrl = (id) => `https://www.youtube.com/watch?v=${id}`
export const embedUrl = (id) => `https://www.youtube-nocookie.com/embed/${id}`
