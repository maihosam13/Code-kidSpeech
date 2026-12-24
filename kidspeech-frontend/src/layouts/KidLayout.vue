<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { kidText } from '../utils/kidText'

const props = defineProps({
  stars: { type: Number, default: null }, 
  back: { type: String, default: '' }, 
})

const router = useRouter()
const session = useSessionStore()
const lang = computed(() => session.child?.language || 'en')
const t = computed(() => kidText(lang.value))

const gate = ref(false)
const a = ref(0)
const b = ref(0)
const answer = ref('')
const wrong = ref(false)

function openGate() {
  a.value = 3 + Math.floor(Math.random() * 6)
  b.value = 3 + Math.floor(Math.random() * 6)
  answer.value = ''
  wrong.value = false
  gate.value = true
}

function check() {
  if (Number(answer.value) === a.value + b.value) {
    router.push('/dashboard')
  } else {
    wrong.value = true
    answer.value = ''
  }
}
</script>

<template>
  <div class="kid-shell" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
    <header class="kid-top">
      <button v-if="props.back" type="button" class="round-btn" :aria-label="t('back')" @click="router.push(props.back)">
        <i class="bi" :class="lang === 'ar' ? 'bi-arrow-right' : 'bi-arrow-left'"></i>
      </button>
      <div v-else class="who">
        <span class="avatar">{{ session.child?.name?.charAt(0).toUpperCase() }}</span>
        <span class="name" dir="auto">{{ session.child?.name }}</span>
      </div>

      <div class="right">
        <span v-if="props.stars !== null" class="stars-chip" :aria-label="t('stars')">
          <i class="bi bi-star-fill"></i> {{ props.stars }}
        </span>
        <button type="button" class="grown" @click="openGate">
          <i class="bi bi-lock-fill"></i> {{ t('grownups') }}
        </button>
      </div>
    </header>

    <main class="kid-main"><slot /></main>


    <div v-if="gate" class="gate" @click.self="gate = false">
      <form class="gate-box" @submit.prevent="check">
        <h3>{{ t('gateTitle') }}</h3>
        <p class="ask">{{ t('gateAsk', { a, b }) }}</p>
        <input v-model="answer" type="number" inputmode="numeric" autofocus class="form-control form-control-lg text-center" aria-label="answer" />
        <p v-if="wrong" class="text-danger small fw-bold mt-2 mb-0">{{ t('gateWrong') }}</p>
        <div class="d-flex gap-2 mt-3">
          <button type="submit" class="btn btn-ks flex-grow-1">{{ t('open') }}</button>
          <button type="button" class="btn btn-ks-outline" @click="gate = false">{{ t('cancel') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.kid-shell {
  min-height: 100vh;
  background: linear-gradient(180deg, #fff6e0 0%, #f3efff 45%, #e3f6f3 100%);
  padding-bottom: 3rem;
}
.kid-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem 1.1rem;
  gap: 0.8rem;
}
.who { display: flex; align-items: center; gap: 0.6rem; }
.avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--ks-primary);
  color: #fff;
  font-weight: 800;
  font-size: 1.4rem;
  display: grid;
  place-items: center;
}
.name { font-weight: 800; font-size: 1.25rem; }
.right { display: flex; align-items: center; gap: 0.6rem; }
.stars-chip {
  background: #fff;
  border-radius: 999px;
  padding: 0.35rem 0.95rem;
  font-weight: 800;
  font-size: 1.15rem;
  color: #d9951b;
  box-shadow: var(--ks-shadow);
}
.round-btn {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: none;
  background: #fff;
  box-shadow: var(--ks-shadow);
  font-size: 1.3rem;
  color: var(--ks-primary);
}
.grown {
  background: transparent;
  border: 1.5px solid var(--ks-border);
  color: var(--ks-muted);
  border-radius: 999px;
  padding: 0.3rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 700;
}
.kid-main { max-width: 760px; margin: 0 auto; padding: 0 1.1rem; }

.gate {
  position: fixed;
  inset: 0;
  background: rgba(31, 41, 55, 0.45);
  display: grid;
  place-items: center;
  padding: 1rem;
  z-index: 50;
}
.gate-box {
  background: #fff;
  border-radius: var(--ks-radius-lg);
  padding: 1.5rem;
  width: min(340px, 100%);
  text-align: center;
}
.gate-box h3 { font-weight: 800; font-size: 1.2rem; }
.ask { font-size: 1.6rem; font-weight: 800; margin: 0.6rem 0; }
</style>
