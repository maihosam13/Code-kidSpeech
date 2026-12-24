<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '../../api'
import { blobToWav16k } from '../../utils/audio'

const props = defineProps({ exercise: { type: Object, required: true } })
const emit = defineEmits(['changed', 'close'])

const refs = ref(null)
const error = ref('')
const msg = ref('')
const busy = ref(false)
const targetText = ref(props.exercise.targetText || props.exercise.say || '')
const label = ref('')
const fileInput = ref(null)

const MAX_SECONDS = 10
const recording = ref(false)
const seconds = ref(0)
let recorder = null
let stream = null
let chunks = []
let timer = null
let player = null

async function load() {
  error.value = ''
  try {
    refs.value = (await api.references(props.exercise.id)).references
  } catch (e) {
    error.value = e.message
  }
}
onMounted(load)

async function upload(blob) {
  busy.value = true
  error.value = ''
  msg.value = ''
  try {
    const form = new FormData()
    form.append('audio', blob, 'reference.wav')
    if (targetText.value.trim()) form.append('targetText', targetText.value.trim())
    if (label.value.trim()) form.append('label', label.value.trim())
    await api.uploadReference(props.exercise.id, form)
    msg.value = 'The reference recording was saved.'
    label.value = ''
    await load()
    emit('changed')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}

async function onFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!/\.wav$/i.test(file.name)) {
    error.value = 'Please choose a WAV file. (You can also record it here with the microphone.)'
    return
  }
  await upload(file)
}

async function startRecording() {
  error.value = ''
  msg.value = ''
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    error.value = 'Your browser does not support recording.'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    error.value = 'Please allow microphone access.'
    return
  }
  chunks = []
  recorder = new MediaRecorder(stream)
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  recorder.onstop = async () => {
    stream?.getTracks().forEach((t) => t.stop())
    try {
      const wav = await blobToWav16k(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
      await upload(wav)
    } catch {
      error.value = 'The recording could not be converted. Please try again.'
    }
  }
  recorder.start()
  recording.value = true
  seconds.value = 0
  timer = setInterval(() => {
    seconds.value++
    if (seconds.value >= MAX_SECONDS) stopRecording()
  }, 1000)
}

function stopRecording() {
  clearInterval(timer)
  recording.value = false
  if (recorder && recorder.state !== 'inactive') recorder.stop()
}

async function listen(r) {
  error.value = ''
  try {
    const blob = await api.referenceAudio(props.exercise.id, r.id)
    const url = URL.createObjectURL(blob)
    player?.pause()
    player = new Audio(url)
    player.onended = () => URL.revokeObjectURL(url)
    await player.play()
  } catch (e) {
    error.value = e.message
  }
}

async function remove(r) {
  if (!confirm('Delete this reference recording?')) return
  try {
    await api.deleteReference(props.exercise.id, r.id)
    await load()
    emit('changed')
  } catch (e) {
    error.value = e.message
  }
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (recorder && recorder.state !== 'inactive') recorder.stop()
  stream?.getTracks().forEach((t) => t.stop())
  player?.pause()
})
</script>

<template>
  <div class="ks-card">
    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
      <div>
        <h6 class="fw-bold mb-0">Reference recordings</h6>
        <div class="small text-muted" dir="auto">{{ exercise.title }}</div>
      </div>
      <button type="button" class="btn btn-sm text-muted" @click="emit('close')">Close</button>
    </div>

    <p class="small text-muted">
      Only the letter or word, clean, with no music and no other speech. The recording must be in the language of the
      exercise ({{ exercise.lang === 'ar' ? 'Arabic' : 'English' }}). Children never receive these files.
    </p>

    <p v-if="refs === null && !error" class="small text-muted">Loading...</p>
    <p v-else-if="refs && !refs.length" class="small text-danger fw-bold">
      No reference yet: children cannot practise this exercise until you add one.
    </p>

    <div v-for="r in refs || []" :key="r.id" class="ref-row">
      <div class="flex-grow-1">
        <div class="fw-bold small" dir="auto">{{ r.label || r.targetText }}</div>
        <div class="tiny text-muted">
          <span dir="auto">{{ r.targetText }}</span> · {{ r.durationSec }}s · {{ r.sampleRate }} Hz
        </div>
      </div>
      <button type="button" class="btn btn-ks-outline btn-sm px-3" @click="listen(r)"><i class="bi bi-play-fill"></i> Listen</button>
      <button type="button" class="btn btn-sm text-danger" aria-label="Delete" @click="remove(r)"><i class="bi bi-trash"></i></button>
    </div>

    <hr />

    <div class="row g-2 align-items-end">
      <div class="col-md-5">
        <label class="form-label small fw-bold mb-1" for="refText">What is said in the recording</label>
        <input id="refText" v-model="targetText" class="form-control" dir="auto" maxlength="80" placeholder="The letter or word" />
      </div>
      <div class="col-md-3">
        <label class="form-label small fw-bold mb-1" for="refLabel">Note (optional)</label>
        <input id="refLabel" v-model="label" class="form-control" maxlength="80" />
      </div>
      <div class="col-md-4 d-flex gap-2">
        <input ref="fileInput" type="file" accept=".wav,audio/wav" class="d-none" @change="onFile" />
        <button type="button" class="btn btn-ks-outline btn-sm flex-grow-1" :disabled="busy || recording" @click="fileInput.click()">
          <i class="bi bi-upload"></i> WAV file
        </button>
        <button
          v-if="!recording"
          type="button"
          class="btn btn-ks btn-sm flex-grow-1"
          :disabled="busy"
          @click="startRecording"
        >
          <i class="bi bi-mic-fill"></i> Record
        </button>
        <button v-else type="button" class="btn btn-danger btn-sm flex-grow-1" @click="stopRecording">
          <i class="bi bi-stop-fill"></i> Stop ({{ seconds }}s)
        </button>
      </div>
    </div>

    <p v-if="busy" class="small text-muted mt-2 mb-0">Saving...</p>
    <p v-if="error" class="small text-danger fw-bold mt-2 mb-0">{{ error }}</p>
    <p v-if="msg" class="small text-success fw-bold mt-2 mb-0">{{ msg }}</p>
  </div>
</template>

<style scoped>
.ref-row { display: flex; align-items: center; gap: 0.6rem; padding: 0.55rem 0; border-top: 1px solid var(--ks-border); }
.tiny { font-size: 0.75rem; }
</style>
