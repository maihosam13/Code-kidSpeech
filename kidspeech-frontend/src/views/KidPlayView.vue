<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import KidLayout from '../layouts/KidLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import YouTubePlayer from '../components/common/YouTubePlayer.vue'
import { api } from '../api'
import { mediaUrl } from '../api/client'
import { useRecorder } from '../composables/useRecorder'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'
import { blobToWav16k } from '../utils/audio'
import { kidText } from '../utils/kidText'
import { rewardsOf, starsFor } from '../utils/rewards'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const childStore = useChildStore()

const lang = computed(() => session.child?.language || 'en')
const t = computed(() => kidText(lang.value))
const age = computed(() => session.child?.age || 5)

const exercise = computed(() => childStore.data?.items.find((i) => i.id === route.params.id))
const rewards = computed(() => rewardsOf(childStore.data?.items || []))

async function load() {
  await childStore.load(session.child.id)
  if (childStore.data && (!exercise.value || exercise.value.status === 'locked')) router.replace('/kids')
}
onMounted(load)

watch(
  () => route.params.id,
  () => {
    result.value = null
    videoDone.value = false
    errorKey.value = ''
    errorDetail.value = ''
    attemptKey = newKey()
    load()
  }
)

const hasVideo = computed(() => !!(exercise.value?.youtube || exercise.value?.video))
const videoDone = ref(false)
const canRecord = computed(() => !hasVideo.value || videoDone.value)

const state = ref('idle') 
const result = ref(null)
const errorKey = ref('')
const errorDetail = ref('')

const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
let attemptKey = newKey()

const recorder = useRecorder({ maxSeconds: 8, onFinish: handleBlob })

async function toggle() {
  if (state.value === 'processing') return
  errorKey.value = ''
  errorDetail.value = ''
  if (recorder.recording.value) return recorder.stop()
  if (!canRecord.value) return (errorKey.value = 'watchFirst')
  if (!exercise.value.hasReference) return (errorKey.value = 'notReady')
  const ok = await recorder.start()
  if (!ok) errorKey.value = recorder.error.value === 'denied' ? 'micDenied' : 'noMic'
}

async function handleBlob(blob) {
  state.value = 'processing'
  try {
    const wav = await blobToWav16k(blob)
    const form = new FormData()
    form.append('audio', wav, 'recording.wav')
    form.append('exerciseId', exercise.value.id)
    form.append('childId', session.child.id)
    form.append('clientAttemptId', attemptKey)
    const r = await api.sendAttempt(form)
    attemptKey = newKey()
    result.value = {
      score: r.score,
      stars: starsFor(r.score),
      completed: r.completed,
      newlyCompleted: r.newlyCompleted,
      triesLeft: r.triesLeft,
      nextId: r.nextExerciseId,
    }
    childStore.load(session.child.id) // refresh the stars and the steps in the background
  } catch (e) {
    // a temporary problem keeps the same id for the next try
    if (!(e.status === 0 || e.details?.retryable)) attemptKey = newKey()
    errorKey.value = 'oops'
    errorDetail.value = e.message
  } finally {
    state.value = 'idle'
  }
}

function again() {
  result.value = null
  errorKey.value = ''
}
function goNext() {
  // the next step is open only after this one was completed
  if (result.value?.completed && result.value.nextId) router.push(`/kids/play/${result.value.nextId}`)
  else router.push('/kids')
}

// a little confetti for 3 stars
const confetti = Array.from({ length: 26 }, (_, i) => ({
  id: i,
  left: Math.random() * 100,
  delay: Math.random() * 1.5,
  size: 8 + Math.random() * 8,
  color: ['#7C5CFF', '#F4B860', '#4FD1A5', '#E76F51', '#5BB4F0'][i % 5],
}))
</script>

<template>
  <KidLayout back="/kids" :stars="childStore.data ? rewards.totalStars : null">
    <LoadState :ready="!!exercise" :error="childStore.error" @retry="load">
      <!-- RESULT -->
      <section v-if="result" class="kid-card result">
        <div v-if="result.stars === 3" class="confetti" aria-hidden="true">
          <span v-for="p in confetti" :key="p.id" :style="{ left: p.left + '%', width: p.size + 'px', height: p.size + 'px', background: p.color, animationDelay: p.delay + 's' }"></span>
        </div>

        <div class="big-stars" :aria-label="result.stars + ' / 3'">
          <i v-for="n in 3" :key="n" class="bi" :class="[n <= result.stars ? 'bi-star-fill on' : 'bi-star', 'pop-' + n]"></i>
        </div>
        <h2 class="msg" dir="auto">{{ t('s' + result.stars) }}</h2>

        <p v-if="age >= 6" class="similar">{{ t('similar', { score: result.score }) }}</p>

        <p v-if="result.newlyCompleted || (result.completed && !result.triesLeft && result.nextId)" class="step-done">
          <i class="bi bi-flag-fill"></i> {{ t('stepDone') }}
        </p>
        <p v-else-if="!result.completed && result.triesLeft > 0" class="more" dir="auto">
          {{ t('moreTries', { n: result.triesLeft }) }}
        </p>

        <div class="actions">
          <button type="button" class="kid-btn" @click="again"><i class="bi bi-arrow-repeat"></i> {{ t('again') }}</button>
          <button v-if="result.completed" type="button" class="kid-btn alt" @click="goNext">
            {{ t('next') }} <i class="bi" :class="lang === 'ar' ? 'bi-arrow-left' : 'bi-arrow-right'"></i>
          </button>
          <button v-else type="button" class="kid-btn alt" @click="router.push('/kids')"><i class="bi bi-house-fill"></i> {{ t('home') }}</button>
        </div>
      </section>

      <!-- WATCH + SAY -->
      <template v-else>
        <section class="kid-card">
          <h2 class="step-title">1. {{ t('watch') }}</h2>

          <YouTubePlayer
            v-if="exercise.youtube"
            :key="exercise.youtube.videoId"
            :video-id="exercise.youtube.videoId"
            @ended="videoDone = true"
            @error="videoDone = true"
          />
          <video
            v-else-if="exercise.video"
            :src="mediaUrl(exercise.video)"
            class="own-video"
            controls
            playsinline
            @ended="videoDone = true"
          ></video>
          <div v-else class="no-video" dir="auto">{{ exercise.say || exercise.title }}</div>

          <button v-if="hasVideo && !videoDone" type="button" class="skip" @click="videoDone = true">
            <i class="bi bi-check2-circle"></i> {{ t('iWatched') }}
          </button>
        </section>

        <section class="kid-card mt-3" :class="{ dim: !canRecord }">
          <h2 class="step-title">2. {{ t('sayIt') }}</h2>
          <div class="target" dir="auto">{{ exercise.say || exercise.title }}</div>

          <button
            type="button"
            class="mic"
            :class="{ rec: recorder.recording.value }"
            :disabled="state === 'processing'"
            :aria-label="t('tap')"
            @click="toggle"
          >
            <span v-if="state === 'processing'" class="spinner-border" aria-hidden="true"></span>
            <i v-else class="bi" :class="recorder.recording.value ? 'bi-stop-fill' : 'bi-mic-fill'"></i>
          </button>

          <p class="mic-label">
            <template v-if="state === 'processing'">{{ t('checking') }}</template>
            <template v-else-if="recorder.recording.value">{{ t('listening') }} {{ recorder.seconds.value }}</template>
            <template v-else-if="!canRecord">{{ t('watchFirst') }}</template>
            <template v-else>{{ t('tap') }}</template>
          </p>

          <p v-if="errorKey" class="err" dir="auto">
            {{ t(errorKey) }}
            <small v-if="errorDetail" class="d-block text-muted">{{ errorDetail }}</small>
          </p>
        </section>
      </template>
    </LoadState>
  </KidLayout>
</template>

<style scoped>
.kid-card { background: #fff; border-radius: 28px; box-shadow: var(--ks-shadow); padding: 1.3rem; text-align: center; position: relative; overflow: hidden; }
.kid-card.dim { opacity: 0.7; }
.step-title { font-size: 1.15rem; font-weight: 800; color: var(--ks-muted); margin-bottom: 0.8rem; }
.own-video { width: 100%; aspect-ratio: 16 / 9; border-radius: 22px; background: #000; }
.no-video {
  aspect-ratio: 16 / 9;
  border-radius: 22px;
  background: linear-gradient(160deg, #e3f6f3 0%, #eceaff 100%);
  display: grid;
  place-items: center;
  font-size: clamp(2.5rem, 12vw, 4.5rem);
  font-weight: 800;
  color: var(--ks-primary);
}
.skip {
  margin-top: 0.8rem;
  background: var(--ks-soft);
  color: var(--ks-primary);
  border: none;
  border-radius: 999px;
  padding: 0.5rem 1.3rem;
  font-weight: 800;
}

.target { font-size: clamp(2.4rem, 10vw, 4rem); font-weight: 800; color: var(--ks-primary); line-height: 1.15; margin-bottom: 1rem; }
.mic {
  width: 118px;
  height: 118px;
  border-radius: 50%;
  border: none;
  background: var(--ks-primary);
  color: #fff;
  font-size: 3.2rem;
  display: inline-grid;
  place-items: center;
  box-shadow: 0 12px 28px rgba(124, 92, 255, 0.45);
}
.mic:disabled { opacity: 0.8; }
.mic.rec { background: var(--ks-attention); animation: pulse 1.2s infinite; }
@keyframes pulse {
  0% { box-shadow: 0 0 0 0 rgba(231, 111, 81, 0.55); }
  70% { box-shadow: 0 0 0 26px rgba(231, 111, 81, 0); }
  100% { box-shadow: 0 0 0 0 rgba(231, 111, 81, 0); }
}
.mic-label { margin: 0.8rem 0 0; font-weight: 800; font-size: 1.15rem; color: var(--ks-muted); }
.err { margin: 0.8rem 0 0; font-weight: 800; color: var(--ks-attention); }

.result { padding: 2rem 1.3rem; }
.big-stars { font-size: clamp(3rem, 16vw, 5rem); color: #d1d5db; display: flex; justify-content: center; gap: 0.4rem; }
.big-stars .on { color: #f4b860; }
.big-stars i { animation: pop 0.5s both; }
.pop-1 { animation-delay: 0.1s !important; }
.pop-2 { animation-delay: 0.35s !important; }
.pop-3 { animation-delay: 0.6s !important; }
@keyframes pop {
  0% { transform: scale(0) rotate(-30deg); }
  70% { transform: scale(1.25) rotate(8deg); }
  100% { transform: scale(1) rotate(0); }
}
.msg { font-size: 2rem; font-weight: 800; color: var(--ks-primary); margin: 0.8rem 0 0.3rem; }
.similar { color: var(--ks-muted); font-weight: 700; margin: 0; }
.step-done { margin: 0.9rem 0 0; font-weight: 800; font-size: 1.2rem; color: #2fae86; }
.more { margin: 0.9rem 0 0; font-weight: 800; color: var(--ks-primary); }
.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.8rem; margin-top: 1.4rem; }
.kid-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--ks-primary);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-size: 1.25rem;
  font-weight: 800;
  padding: 0.65rem 1.7rem;
  box-shadow: 0 10px 24px rgba(124, 92, 255, 0.35);
}
.kid-btn.alt { background: #4fd1a5; box-shadow: 0 10px 24px rgba(79, 209, 165, 0.4); }

.confetti { position: absolute; inset: 0; pointer-events: none; }
.confetti span { position: absolute; top: -20px; border-radius: 3px; animation: fall 2.8s linear both; }
@keyframes fall {
  0% { transform: translateY(0) rotate(0); opacity: 1; }
  100% { transform: translateY(420px) rotate(520deg); opacity: 0.9; }
}
@media (prefers-reduced-motion: reduce) {
  .mic.rec, .big-stars i, .confetti span { animation: none; }
  .confetti { display: none; }
}
</style>
