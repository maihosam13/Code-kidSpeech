<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import KidLayout from '../layouts/KidLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { useChildStore } from '../stores/child'
import { useSessionStore } from '../stores/session'
import { kidText } from '../utils/kidText'
import { rewardsOf } from '../utils/rewards'

const router = useRouter()
const session = useSessionStore()
const childStore = useChildStore()

const lang = computed(() => session.child?.language || 'en')
const t = computed(() => kidText(lang.value))

const reload = () => childStore.load(session.child.id)
onMounted(reload)

const items = computed(() => childStore.data?.items || [])
const rewards = computed(() => rewardsOf(items.value))

const next = computed(
  () => items.value.find((i) => i.status === 'pending' && i.hasReference) || items.value.find((i) => i.status === 'pending')
)
const allDone = computed(() => items.value.length > 0 && items.value.every((i) => i.status === 'completed'))

function open(item) {
  if (item.status === 'locked' || !item.hasReference) return
  router.push(`/kids/play/${item.id}`)
}

const boySrc = '/images/boy.png'
const boyOk = ref(true)
</script>

<template>
  <KidLayout :stars="childStore.data ? rewards.totalStars : null">
    <LoadState :ready="!!childStore.data" :error="childStore.error" @retry="reload">
      <section class="hello">
        <img v-if="boyOk" :src="boySrc" alt="" class="mascot" @error="boyOk = false" />
        <span v-else class="mascot-emoji">🧒</span>
        <div class="bubble" dir="auto">{{ t('hi', { name: session.child.name }) }}</div>
      </section>

      <!-- today -->
      <section class="kid-card today">
        <h2>{{ t('today') }}</h2>
        <template v-if="next">
          <div class="say" dir="auto">{{ next.say || next.title }}</div>
          <p class="sub" dir="auto">{{ next.title }}</p>
          <button v-if="next.hasReference" type="button" class="kid-btn" @click="open(next)">
            <i class="bi bi-play-fill"></i> {{ t('play') }}
          </button>
          <p v-else class="muted">{{ t('notReady') }}</p>
        </template>
        <p v-else-if="allDone" class="big-msg">🎉 {{ t('allDone') }}</p>
        <p v-else class="muted">{{ t('noExercises') }}</p>
      </section>

      <section class="row g-3 mt-1">
        <div class="col-7">
          <div class="kid-card small-card">
            <div class="label">{{ t('stars') }}</div>
            <div class="value"><i class="bi bi-star-fill"></i> {{ rewards.totalStars }}<span class="of"> / {{ rewards.maxStars }}</span></div>
            <div class="bar"><div class="fill" :style="{ width: (rewards.maxStars ? (rewards.totalStars / rewards.maxStars) * 100 : 0) + '%' }"></div></div>
          </div>
        </div>
        <div class="col-5">
          <div class="kid-card small-card">
            <div class="label">&nbsp;</div>
            <div class="value fire"><i class="bi bi-fire"></i> {{ rewards.streak }}</div>
            <div class="label">{{ t('streak') }}</div>
          </div>
        </div>
      </section>

      <section class="mt-4">
        <h3 class="section-title">{{ t('badges') }}</h3>
        <div class="badges">
          <div v-for="b in rewards.badges" :key="b.key" class="badge-tile" :class="{ off: !b.earned }">
            <span class="icon" :style="b.earned ? { background: b.color } : {}"><i class="bi" :class="b.earned ? b.icon : 'bi-lock-fill'"></i></span>
            <strong dir="auto">{{ b[lang][0] }}</strong>
            <small v-if="!b.earned" dir="auto">{{ b[lang][1] }}</small>
          </div>
        </div>
      </section>

      <section v-if="items.length" class="mt-4">
        <h3 class="section-title">{{ t('adventures') }}</h3>
        <div class="d-grid gap-2">
          <button
            v-for="i in items"
            :key="i.id"
            type="button"
            class="adventure"
            :class="{ locked: i.status === 'locked' || !i.hasReference }"
            :disabled="i.status === 'locked' || !i.hasReference"
            @click="open(i)"
          >
            <span class="dot" :style="{ background: i.color }">
              <i v-if="i.status === 'locked'" class="bi bi-lock-fill"></i>
              <i v-else-if="i.status === 'completed'" class="bi bi-check-lg"></i>
              <template v-else>{{ i.soundLabel }}</template>
            </span>
            <span class="text" dir="auto">{{ i.say || i.title }}</span>
            <span class="stars">
              <i v-for="n in 3" :key="n" class="bi" :class="n <= rewards.stars[i.id] ? 'bi-star-fill on' : 'bi-star'"></i>
            </span>
          </button>
        </div>
      </section>
    </LoadState>
  </KidLayout>
</template>

<style scoped>
.hello { display: flex; align-items: flex-end; gap: 1rem; margin: 0.5rem 0 1rem; }
.mascot { height: 120px; }
.mascot-emoji { font-size: 5rem; }
.bubble {
  background: #fff;
  border-radius: 24px;
  padding: 0.7rem 1.2rem;
  font-weight: 800;
  font-size: 1.5rem;
  color: var(--ks-primary);
  box-shadow: var(--ks-shadow);
  margin-bottom: 1.8rem;
}

.kid-card { background: #fff; border-radius: 28px; box-shadow: var(--ks-shadow); padding: 1.3rem; text-align: center; }
.today h2 { font-size: 1.25rem; font-weight: 800; color: var(--ks-muted); margin-bottom: 0.6rem; }
.say { font-size: clamp(2.2rem, 9vw, 3.6rem); font-weight: 800; color: var(--ks-primary); line-height: 1.15; }
.sub { color: var(--ks-muted); margin: 0.2rem 0 1rem; }
.big-msg { font-size: 1.4rem; font-weight: 800; margin: 0; }
.muted { color: var(--ks-muted); margin: 0; }

.kid-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--ks-primary);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-size: 1.6rem;
  font-weight: 800;
  padding: 0.7rem 2.4rem;
  box-shadow: 0 10px 24px rgba(124, 92, 255, 0.4);
}
.kid-btn:active { transform: scale(0.97); }

.small-card { padding: 1rem; }
.small-card .label { font-size: 0.85rem; font-weight: 700; color: var(--ks-muted); }
.small-card .value { font-size: 2rem; font-weight: 800; color: #d9951b; line-height: 1.2; }
.small-card .value.fire { color: var(--ks-attention); }
.small-card .of { font-size: 1rem; color: var(--ks-muted); }
.bar { height: 10px; border-radius: 99px; background: #eef0f6; overflow: hidden; margin-top: 0.5rem; }
.fill { height: 100%; background: #f4b860; border-radius: 99px; }

.section-title { font-weight: 800; font-size: 1.15rem; margin-bottom: 0.7rem; }
.badges { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.7rem; }
.badge-tile {
  background: #fff;
  border-radius: 22px;
  padding: 0.9rem 0.4rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  box-shadow: var(--ks-shadow);
  font-size: 0.85rem;
}
.badge-tile .icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #e5e7eb;
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 1.5rem;
}
.badge-tile.off { opacity: 0.75; }
.badge-tile small { color: var(--ks-muted); font-size: 0.7rem; }

.adventure {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  background: #fff;
  border: none;
  border-radius: 22px;
  padding: 0.8rem 1rem;
  box-shadow: var(--ks-shadow);
  text-align: start;
}
.adventure.locked { opacity: 0.55; }
.adventure .dot {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  color: #fff;
  font-weight: 800;
  font-size: 1.3rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.adventure .text { flex: 1; font-weight: 800; font-size: 1.2rem; }
.adventure .stars { color: #d1d5db; font-size: 1.15rem; white-space: nowrap; }
.adventure .stars .on { color: #f4b860; }
</style>
