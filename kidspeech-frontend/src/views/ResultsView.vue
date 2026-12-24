<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ProgressRing from '../components/common/ProgressRing.vue'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const childStore = useChildStore()

const q = route.query
const score = Number(q.score)
if (!Number.isFinite(score)) router.replace('/exercises')

const stepDone = q.done === '1' // decided by the backend from SEVERAL attempts
const triesLeft = Number(q.tries) || 0
const nextEx = q.next ? { id: String(q.next) } : null

const found = computed(() => childStore.data?.items.find((i) => i.id === q.ex))
const ex = computed(() => ({ id: q.ex, sound: found.value?.soundLabel || '' }))
onMounted(() => {
  if (!childStore.data && session.child) childStore.load(session.child.id)
})

const good = computed(() => score >= (found.value?.criteria?.avgScore ?? 75))

const result = computed(() => {
  if (!good.value) return { bubble: 'Good effort!', title: 'Nice try!', text: "Practice makes perfect. Let's try again!", color: '#7C5CFF' }
  if (score >= 90) return { bubble: 'Amazing!', title: 'You did it!', text: 'Your pronunciation is spot on!', color: '#F4B860' }
  return { bubble: 'Great job!', title: 'You did it!', text: 'Your pronunciation plan is on track!', color: '#4FD1A5' }
})

const colors = ['#7C5CFF', '#F4B860', '#4FD1A5', '#E76F51', '#9B8AF8', '#5BB4F0']
const pieces = Array.from({ length: 40 }, (_, i) => ({
  id: i,
  left: Math.random() * 100,
  delay: Math.random() * 3,
  duration: 3 + Math.random() * 3,
  size: 6 + Math.random() * 8,
  color: colors[i % colors.length],
  round: i % 3 === 0,
}))

const starSrc = '/images/star.png'
const starOk = ref(true)
const boySrc = '/images/boy.png'
const boyOk = ref(true)
</script>

<template>
  <div class="results-page">
    <!-- Confetti -->
    <div class="confetti" aria-hidden="true">
      <span
        v-for="p in pieces"
        :key="p.id"
        class="piece"
        :class="{ round: p.round }"
        :style="{
          left: p.left + '%',
          width: p.size + 'px',
          height: p.size * (p.round ? 1 : 1.6) + 'px',
          background: p.color,
          animationDelay: p.delay + 's',
          animationDuration: p.duration + 's',
        }"
      ></span>
    </div>

    <div class="results-card">
      <div class="star-wrap">
        <div class="star-bubble">{{ result.bubble }}</div>
        <img v-if="starOk" :src="starSrc" alt="Star" class="star-img" @error="starOk = false" />
        <span v-else class="star-emoji">⭐</span>
      </div>

      <h1 class="title">{{ result.title }}</h1>
      <p class="text-muted mb-4">{{ result.text }}</p>

      <ProgressRing :value="score" :size="110" :stroke="10" :color="result.color">
        <div class="ring-text">
          <strong>{{ score }}%</strong>
          <small>Score</small>
        </div>
      </ProgressRing>

      <p v-if="stepDone && !nextEx" class="small fw-bold text-success mt-3 mb-0">
        You finished every step of the {{ ex.sound }} sound!
      </p>
      <p v-else-if="stepDone" class="small fw-bold text-success mt-3 mb-0">
        Step complete! The next step is open.
      </p>
      <p v-else-if="triesLeft > 0" class="small fw-bold text-ks mt-3 mb-0">
        Keep going! {{ triesLeft }} more {{ triesLeft === 1 ? 'try' : 'tries' }} to finish this step.
      </p>
      <p v-else class="small fw-bold text-ks mt-3 mb-0">
        You are getting closer. Practice again to improve your average!
      </p>

      <div class="d-flex flex-wrap justify-content-center gap-3 mt-4">
        <template v-if="stepDone">
          <router-link v-if="nextEx" :to="`/exercises/${nextEx.id}`" class="btn btn-ks px-4">
            Next step
          </router-link>
          <router-link to="/exercises" class="btn px-4" :class="nextEx ? 'btn-ks-outline' : 'btn-ks'">
            Back to exercises
          </router-link>
        </template>
        <template v-else>
          <router-link :to="`/exercises/${ex.id}`" class="btn btn-ks px-4">Try Again</router-link>
          <router-link to="/exercises" class="btn btn-ks-outline px-4">Back to exercises</router-link>
        </template>
      </div>
    </div>

    <div class="boy-corner">
      <div class="boy-bubble">Great job!</div>
      <img v-if="boyOk" :src="boySrc" alt="Child mascot" class="boy-img" @error="boyOk = false" />
      <span v-else class="boy-emoji">🧒</span>
    </div>
  </div>
</template>

<style scoped>
.results-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  overflow: hidden;
  background: linear-gradient(180deg, #f3efff 0%, var(--ks-bg) 100%);
}

.results-card {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 460px;
  text-align: center;
  background: #fff;
  border-radius: var(--ks-radius-lg);
  box-shadow: var(--ks-shadow);
  padding: 2rem 2rem 2.25rem;
}

.star-wrap {
  position: relative;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  margin-bottom: 0.5rem;
}
.star-img { height: 130px; }
.star-emoji { font-size: 5.5rem; }
.star-bubble {
  position: absolute;
  top: -0.2rem;
  right: -3.2rem;
  background: #e0f0fd;
  color: #3b92d6;
  font-weight: 800;
  padding: 0.4rem 1rem;
  border-radius: 999px;
  box-shadow: var(--ks-shadow);
  white-space: nowrap;
}

.title { font-weight: 800; color: var(--ks-primary); margin-bottom: 0.25rem; }

.ring-text { display: flex; flex-direction: column; line-height: 1.1; }
.ring-text strong { font-size: 1.5rem; font-weight: 800; }
.ring-text small { font-size: 0.7rem; color: var(--ks-muted); }

.boy-corner {
  position: absolute;
  right: 1.5rem;
  bottom: 0;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  gap: 0.4rem;
}
.boy-img { height: 130px; }
.boy-emoji { font-size: 4rem; }
.boy-bubble {
  background: #fff;
  color: var(--ks-primary);
  font-weight: 800;
  font-size: 0.8rem;
  padding: 0.4rem 0.9rem;
  border-radius: 999px;
  box-shadow: var(--ks-shadow);
  margin-bottom: 4rem;
}
@media (max-width: 768px) {
  .boy-corner { display: none; }
  .star-bubble { right: -2rem; }
}

/* Confetti */
.confetti { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
.piece {
  position: absolute;
  top: -20px;
  opacity: 0;
  border-radius: 2px;
  animation-name: fall;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}
.piece.round { border-radius: 50%; }
@keyframes fall {
  0% { transform: translateY(0) rotate(0deg); opacity: 1; }
  100% { transform: translateY(110vh) rotate(540deg); opacity: 0.9; }
}
@media (prefers-reduced-motion: reduce) {
  .piece { animation: none; opacity: 0; }
}
</style>
