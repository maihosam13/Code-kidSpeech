
import { config } from '../src/config.js'
import { deleteAudio, readAudio, saveAudio } from '../src/services/storage.service.js'

function tinyWav() {
  const sampleRate = 16000
  const data = Buffer.alloc(sampleRate * 2) // 1 second of silence
  const buf = Buffer.alloc(44 + data.length)
  buf.write('RIFF', 0, 'ascii'); buf.writeUInt32LE(36 + data.length, 4); buf.write('WAVE', 8, 'ascii')
  buf.write('fmt ', 12, 'ascii'); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 'ascii'); buf.writeUInt32LE(data.length, 40)
  return buf
}

console.log(`Storage provider: ${config.storageProvider}`)
try {
  const wav = tinyWav()
  const saved = await saveAudio({ buffer: wav, folder: 'references' })
  console.log('  uploaded      OK ->', saved.key)
  const back = await readAudio(saved, 'references')
  console.log('  read back     ', back.length === wav.length ? 'OK' : `FAIL (size ${back.length} instead of ${wav.length})`)
  await deleteAudio(saved, 'references')
  console.log('  deleted       OK')
  console.log('Storage works.')
} catch (err) {
  console.error('Storage check FAILED:', err.message)
  process.exit(1)
}
