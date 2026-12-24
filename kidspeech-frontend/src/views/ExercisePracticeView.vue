<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import ProgressRing from '../components/common/ProgressRing.vue'
import YouTubePlayer from '../components/common/YouTubePlayer.vue'
import { api } from '../api'
import { mediaUrl } from '../api/client'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'
import { blobToWav16k } from '../utils/audio'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const childStore = useChildStore()

const exercise = computed(() => childStore.data?.items.find((i) => i.id === route.params.id))

async function load() {
  await childStore.load(session.child.id)
  // not assigned to this child, or still locked: back to the list
  if (childStore.data && (!exercise.value || exercise.value.status === 'locked')) {
    router.replace('/exercises')
  }
}
onMounted(load)

const MAX_SECONDS = 10

const state = ref('idle') 
const seconds = ref(0)
const score = ref(null)
const lastResult = ref(null)
const audioUrl = ref('')
const errorMsg = ref('')

const videoDone = ref(false)

const videoFailed = ref(false)

const hasVideo = computed(() => !!(exercise.value?.youtube || exercise.value?.video))
const canRecord = computed(() => !hasVideo.value || videoDone.value)

const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
let attemptKey = newKey()

let recorder = null
let stream = null
let chunks = []
let timer = null

const good = computed(
  () => score.value !== null && !!exercise.value && score.value >= exercise.value.criteria.avgScore
)

const level = computed(() => {
  if (score.value === null || !exercise.value) return 'low'
  if (score.value >= exercise.value.criteria.avgScore) return 'great'
  if (score.value >= 50) return 'close'
  return 'low'
})
const feedback = computed(
  () =>
    ({
      great: { title: 'Great try!', text: 'Your pronunciation is getting better. You can do it!' },
      close: { title: 'Good effort!', text: 'You are getting closer. Watch the video and say it again!' },
      low: { title: 'Not quite yet', text: "That didn't sound like the word. Watch the video and try again!" },
    })[level.value]
)

const robotSrc = '/images/robot.png'
const robotOk = ref(true)
const starSrc = '/images/star.png'
const starOk = ref(true)

async function startRecording() {
  errorMsg.value = ''

  if (!canRecord.value) {
    errorMsg.value = 'Watch the video first, then record your voice.'
    return
  }
  if (!exercise.value.hasReference) {
    errorMsg.value = 'This exercise is not ready yet. Please ask your therapist.'
    return
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    errorMsg.value = 'Your browser does not support voice recording.'
    return
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    errorMsg.value = 'Please allow microphone access to record.'
    return
  }

  chunks = []
  recorder = new MediaRecorder(stream)
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  recorder.onstop = handleStop
  recorder.start()

  state.value = 'recording'
  seconds.value = 0
  timer = setInterval(() => {
    seconds.value++
    if (seconds.value >= MAX_SECONDS) stopRecording()
  }, 1000)
}

function stopRecording() {
  clearInterval(timer)
  if (recorder && recorder.state !== 'inactive') recorder.stop()
}

async function handleStop() {
  stream?.getTracks().forEach((t) => t.stop())

  const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
  audioUrl.value = URL.createObjectURL(blob)

  state.value = 'processing'
  const result = await evaluate(blob)
  if (!result) {
    state.value = 'idle'
    return
  }

  lastResult.value = result
  score.value = result.score
  state.value = 'done'
  childStore.load(session.child.id) 
}

async function evaluate(blob) {
  try {
    const wav = await blobToWav16k(blob)
    const form = new FormData()
    form.append('audio', wav, 'recording.wav')
    form.append('exerciseId', exercise.value.id)
    form.append('childId', session.child.id)
    form.append('clientAttemptId', attemptKey)
    const result = await api.sendAttempt(form)
    attemptKey = newKey() 
    return result
  } catch (e) {
    if (!(e.status === 0 || e.details?.retryable)) attemptKey = newKey()
    errorMsg.value = e.message
    return null
  }
}

function toggleRecording() {
  if (state.value === 'processing') return
  if (state.value === 'recording') stopRecording()
  else startRecording()
}

function goNext() {
  const r = lastResult.value
  router.push({
    path: '/results',
    query: {
      score: r.score,
      ex: exercise.value.id,
      done: r.completed ? 1 : 0,
      tries: r.triesLeft,
      next: r.nextExerciseId || '',
    },
  })
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (recorder && recorder.state !== 'inactive') recorder.stop()
  stream?.getTracks().forEach((t) => t.stop())
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
})
</script>

<template>
  <AppLayout>
    <LoadState :ready="!!exercise" :error="childStore.error" @retry="load">
    <router-link to="/exercises" class="back-link">
      <i class="bi bi-chevron-left"></i> Back to exercises
    </router-link>

    <h1 class="fw-bold mt-2 mb-1">{{ exercise.title }}</h1>
    <p class="text-muted mb-4">{{ exercise.desc }}</p>

    <div class="row g-4">
      <!-- Video -->
      <div class="col-lg-7">
        <YouTubePlayer
          v-if="exercise.youtube"
          :video-id="exercise.youtube.videoId"
          @ended="videoDone = true"
          @error="videoFailed = true"
        />
        <video
          v-else-if="exercise.video"
          :src="mediaUrl(exercise.video)"
          class="video-el"
          controls
          playsinline
          @ended="videoDone = true"
          @error="videoFailed = true"
        ></video>
        <div v-else class="video-box">
          <div class="video-letter" :style="{ color: exercise.color }">{{ exercise.soundLabel }}</div>
          <button type="button" class="play-btn" aria-label="Play video">
            <i class="bi bi-play-fill"></i>
          </button>
          <span class="video-note">Video will appear here</span>
        </div>
        <div v-if="hasVideo && !videoDone && videoFailed" class="text-center mt-2">
          <p class="small text-danger mb-1">The video could not be loaded.</p>
          <button type="button" class="skip-link" @click="videoDone = true">
            Continue without the video
          </button>
        </div>
      </div>

      <!-- Say it -->
      <div class="col-lg-5">
        <div class="ks-card say-card h-100">
          <h6 class="fw-bold mb-3"><i class="bi bi-chat-heart text-ks me-1"></i> Say it!</h6>

          <div class="robot-wrap">
            <div class="robot-bubble">{{ exercise.say }}</div>
            <img v-if="robotOk" :src="robotSrc" alt="Robot" class="robot" @error="robotOk = false" />
            <span v-else class="robot-emoji">🤖</span>
          </div>

          <button
            type="button"
            class="mic-btn"
            :class="{ recording: state === 'recording' }"
            :disabled="state === 'processing' || !canRecord"
            @click="toggleRecording"
          >
            <i class="bi" :class="state === 'recording' ? 'bi-stop-fill' : 'bi-mic-fill'"></i>
          </button>

          <p class="mic-label">
            <template v-if="state === 'recording'">Recording... {{ seconds }}s (tap to stop)</template>
            <template v-else-if="state === 'processing'">Checking your voice...</template>
            <template v-else-if="!canRecord">Watch the video first</template>
            <template v-else>Tap to record</template>
          </p>

          <p v-if="errorMsg" class="text-danger small text-center mb-2">{{ errorMsg }}</p>

          <audio v-if="audioUrl" :src="audioUrl" controls class="w-100 mt-2"></audio>

          <p class="attempts">Attempts so far: {{ exercise.count }}</p>
        </div>
      </div>
    </div>

    <!-- Feedback -->
    <div class="feedback mt-4" :class="{ empty: state !== 'done' }">
      <template v-if="state === 'done'">
        <div class="d-flex align-items-center gap-3">
          <img v-if="starOk" :src="starSrc" alt="Star" class="fb-star" @error="starOk = false" />
          <span v-else class="fb-emoji">⭐</span>
                   <div>
            <h5 class="fw-bold mb-1">{{ feedback.title }}</h5>
            <p class="small text-muted mb-0">{{ feedback.text }}</p>
          </div>
        </div>
        <ProgressRing :value="score" :size="76" :stroke="8" color="#4FD1A5" />
      </template>
      <p v-else class="mb-0 text-muted small">
        <i class="bi bi-info-circle me-1"></i> Record your voice to see your feedback here.
      </p>
    </div>

    <div class="text-end mt-4">
      <button type="button" class="btn btn-ks px-5" :disabled="state !== 'done'" @click="goNext">
        Next
      </button>
    </div>
  </LoadState>
  </AppLayout>
</template>

<style scoped>
.back-link {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ks-muted);
  text-decoration: none;
}
.back-link:hover { color: var(--ks-primary); }

.skip-link {
  display: block;
  margin: 0.6rem auto 0;
  background: none;
  border: none;
  color: var(--ks-muted);
  font-size: 0.8rem;
  text-decoration: underline;
}
.video-box {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: var(--ks-radius-lg);
  background: linear-gradient(160deg, #e3f6f3 0%, #eceaff 100%);
  box-shadow: var(--ks-shadow);
  display: grid;
  place-items: center;
  overflow: hidden;
}
.video-el {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: var(--ks-radius-lg);
  background: #000;
  object-fit: contain;
  box-shadow: var(--ks-shadow);
}
.video-letter {
  position: absolute;
  right: 12%;
  top: 50%;
  transform: translateY(-50%);
  font-size: clamp(4rem, 12vw, 7rem);
  font-weight: 800;
  opacity: 0.9;
}
.play-btn {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  border: none;
  background: var(--ks-primary);
  color: #fff;
  font-size: 2rem;
  display: grid;
  place-items: center;
  box-shadow: 0 8px 24px rgba(124, 92, 255, 0.4);
}
.video-note {
  position: absolute;
  bottom: 0.7rem;
  left: 1rem;
  font-size: 0.75rem;
  color: var(--ks-muted);
}

.say-card { display: flex; flex-direction: column; align-items: center; }
.robot-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 130px;
  margin-bottom: 0.5rem;
}
.robot { height: 120px; }
.robot-emoji { font-size: 5rem; }
.robot-bubble {
  position: absolute;
  top: 0;
  right: -1.2rem;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 800;
  padding: 0.3rem 0.9rem;
  border-radius: 999px;
}

.mic-btn {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  border: none;
  background: var(--ks-primary);
  color: #fff;
  font-size: 1.9rem;
  display: grid;
  place-items: center;
  box-shadow: 0 8px 24px rgba(124, 92, 255, 0.4);
  transition: transform 0.2s, background 0.2s;
}
.mic-btn:hover:not(:disabled) { transform: scale(1.06); }
.mic-btn:disabled { opacity: 0.5; }
.mic-btn.recording {
  background: var(--ks-attention);
  animation: pulse 1.2s infinite;
}
@keyframes pulse {
  0% { box-shadow: 0 0 0 0 rgba(231, 111, 81, 0.5); }
  70% { box-shadow: 0 0 0 18px rgba(231, 111, 81, 0); }
  100% { box-shadow: 0 0 0 0 rgba(231, 111, 81, 0); }
}
.mic-label {
  margin: 0.6rem 0 0;
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--ks-muted);
}
.attempts {
  margin: auto 0 0;
  padding-top: 0.75rem;
  font-size: 0.75rem;
  color: var(--ks-muted);
}

.feedback {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  background: #fdeef0;
  border-radius: var(--ks-radius-lg);
  padding: 1.1rem 1.5rem;
}
.feedback.empty { background: #fff; border: 1.5px dashed var(--ks-border); }
.fb-star { height: 56px; }
.fb-emoji { font-size: 2.5rem; }
</style>