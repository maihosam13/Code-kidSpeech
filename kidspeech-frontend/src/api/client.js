// The only place that talks to the backend (fetch + token).
const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '')
export const API_ORIGIN = BASE.replace(/\/api(\/v1)?$/, '')

const TOKEN_KEY = 'kidspeech-token'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
   
  }
}

export class ApiError extends Error {
  
  constructor(message, status, code, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function request(method, path, { body, form } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let payload
  if (form) {
    payload = form 
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: payload })
  } catch {
    throw new ApiError('Cannot reach the server. Please check that the backend is running.', 0)
  }

  let data = {}
  try {
    data = await res.json()
  } catch {
   
  }

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized() // expired or invalid session
    throw new ApiError(data.message || 'Something went wrong', res.status, data.code, data.details)
  }
  return data
}


export async function requestBlob(path) {
  const token = getToken()
  let res
  try {
    res = await fetch(BASE + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  } catch {
    throw new ApiError('Cannot reach the server. Please check that the backend is running.', 0)
  }
  if (!res.ok) {
    let data = {}
    try {
      data = await res.json()
    } catch {
     
    }
    throw new ApiError(data.message || 'Something went wrong', res.status, data.code)
  }
  return res.blob()
}

// Teaching videos are served by the backend: "/uploads/videos/x.mp4" -> full address
export const mediaUrl = (p) => (!p ? '' : p.startsWith('http') ? p : API_ORIGIN + p)
