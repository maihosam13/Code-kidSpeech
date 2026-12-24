import { onBeforeUnmount, ref } from 'vue'

export function useRecorder({ maxSeconds = 10, onFinish } = {}) {
  const recording = ref(false)
  const seconds = ref(0)
  const error = ref('')

  let recorder = null
  let stream = null
  let chunks = []
  let timer = null

  async function start() {
    error.value = ''
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      error.value = 'unsupported'
      return false
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      error.value = 'denied'
      return false
    }
    chunks = []
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    recorder.onstop = () => {
      stream?.getTracks().forEach((t) => t.stop())
      onFinish?.(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
    }
    recorder.start()
    recording.value = true
    seconds.value = 0
    timer = setInterval(() => {
      seconds.value++
      if (seconds.value >= maxSeconds) stop()
    }, 1000)
    return true
  }

  function stop() {
    clearInterval(timer)
    recording.value = false
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }

  function dispose() {
    clearInterval(timer)
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    stream?.getTracks().forEach((t) => t.stop())
    recording.value = false
  }
  onBeforeUnmount(dispose)

  return { recording, seconds, error, start, stop, dispose }
}
