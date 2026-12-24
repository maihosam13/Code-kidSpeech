import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { config, paths } from '../config.js'
import { HttpError } from '../utils/http.js'

// Audio files are private: they are never served to the browser.
// "local"      -> uploads/<folder>/  on this server
// "cloudinary" -> "authenticated" assets (only reachable with a signed link made by this server)
const dirFor = (folder) => (folder === 'attempts' ? paths.attempts : paths.references)

async function cloud() {
  const { v2 } = await import('cloudinary') // loaded only when Cloudinary is used
  if (!config.cloudinary.url) {
    v2.config({
      cloud_name: config.cloudinary.cloudName,
      api_key: config.cloudinary.apiKey,
      api_secret: config.cloudinary.apiSecret,
      secure: true,
    })
  } else {
    v2.config({ secure: true }) // the SDK reads CLOUDINARY_URL by itself
  }
  return v2
}

// folder: "references" | "attempts"
export async function saveAudio({ buffer, folder, provider = config.storageProvider }) {
  if (provider === 'cloudinary') {
    const v2 = await cloud()
    const result = await new Promise((resolve, reject) => {
      const stream = v2.uploader.upload_stream(
        { resource_type: 'video', type: 'authenticated', folder: `kidspeech/${folder}`, unique_filename: true, overwrite: false },
        (err, res) => (err ? reject(err) : resolve(res))
      )
      stream.end(buffer)
    })
    return { provider: 'cloudinary', key: result.public_id, format: result.format || 'wav' }
  }

  const dir = dirFor(folder)
  await fs.mkdir(dir, { recursive: true })
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.wav`
  await fs.writeFile(path.join(dir, name), buffer)
  return { provider: 'local', key: name, format: 'wav' }
}

export async function readAudio(storage, folder = 'references') {
  if (storage.provider === 'cloudinary') {
    const v2 = await cloud()
    const url = v2.url(storage.key, {
      resource_type: 'video',
      type: 'authenticated',
      sign_url: true,
      secure: true,
      format: storage.format || 'wav',
    })
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) })
    if (!res.ok) throw new HttpError(500, 'A reference recording could not be read from storage', 'storage_error')
    return Buffer.from(await res.arrayBuffer())
  }
  // path.basename: a stored name can never point outside the folder
  return fs.readFile(path.join(dirFor(folder), path.basename(storage.key)))
}

export async function deleteAudio(storage, folder = 'references') {
  try {
    if (storage.provider === 'cloudinary') {
      const v2 = await cloud()
      await v2.uploader.destroy(storage.key, { resource_type: 'video', type: 'authenticated' })
    } else {
      await fs.unlink(path.join(dirFor(folder), path.basename(storage.key)))
    }
  } catch {
    /* already gone: nothing to do */
  }
}
