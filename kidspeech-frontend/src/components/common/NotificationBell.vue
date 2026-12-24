<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import { useSessionStore } from '../../stores/session'

const router = useRouter()
const session = useSessionStore()
const unread = ref(0)
const items = ref([])
const loading = ref(false)
let timer = null

async function refreshCount() {
  try {
    unread.value = (await api.unreadCount()).unread
  } catch {
  }
}

async function load() {
  loading.value = true
  try {
    const d = await api.notifications()
    items.value = d.notifications
    unread.value = d.unread
  } catch {
  } finally {
    loading.value = false
  }
}

async function readAll() {
  await api.readAllNotifications().catch(() => {})
  items.value = items.value.map((n) => ({ ...n, read: true }))
  unread.value = 0
}

function target(n) {
  if (n.type === 'link_request') return '/therapist'
  if (n.type.startsWith('link_')) return '/settings'
  if (n.type === 'new_message') return '/messages'
  if (n.type === 'step_completed' || n.type === 'needs_attention') {
    return n.data?.childId ? `/therapist/patients/${n.data.childId}` : '/therapist'
  }
  return session.role === 'therapist' ? '/therapist' : '/exercises'
}

async function open(n) {
  if (!n.read) {
    api.readNotification(n.id).catch(() => {})
    n.read = true
    unread.value = Math.max(unread.value - 1, 0)
  }
  router.push(target(n))
}

function when(ts) {
  const d = new Date(ts)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

onMounted(() => {
  refreshCount()
  timer = setInterval(() => {
    if (!document.hidden) refreshCount()
  }, 30000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="dropdown">
    <button
      class="bell"
      type="button"
      data-bs-toggle="dropdown"
      data-bs-auto-close="outside"
      aria-expanded="false"
      aria-label="Notifications"
      @click="load"
    >
      <i class="bi bi-bell"></i>
      <span v-if="unread" class="count">{{ unread > 9 ? '9+' : unread }}</span>
    </button>

    <div class="dropdown-menu dropdown-menu-end shadow border-0 p-0 panel">
      <div class="panel-head">
        <strong>Notifications</strong>
        <button v-if="unread" type="button" class="btn btn-link btn-sm text-decoration-none p-0" @click="readAll">
          Mark all as read
        </button>
      </div>
      <div class="panel-body">
        <p v-if="loading && !items.length" class="small text-muted text-center my-3">Loading...</p>
        <p v-else-if="!items.length" class="small text-muted text-center my-3">No notifications yet.</p>
        <button
          v-for="n in items"
          :key="n.id"
          type="button"
          class="note"
          :class="{ unread: !n.read }"
          @click="open(n)"
        >
          <span class="fw-bold small d-block" dir="auto">{{ n.title }}</span>
          <span class="small text-muted d-block" dir="auto">{{ n.body }}</span>
          <span class="tiny text-muted">{{ when(n.createdAt) }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bell {
  position: relative;
  background: transparent;
  border: none;
  font-size: 1.25rem;
  color: var(--ks-text);
  padding: 0.25rem 0.5rem;
}
.count {
  position: absolute;
  top: -2px;
  right: -2px;
  min-width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--ks-attention);
  color: #fff;
  font-size: 0.65rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  padding: 0 4px;
}
.panel { width: min(360px, 92vw); border-radius: var(--ks-radius); overflow: hidden; }
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--ks-border);
}
.panel-body { max-height: 360px; overflow-y: auto; }
.note {
  width: 100%;
  display: block;
  text-align: start;
  background: #fff;
  border: none;
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--ks-border);
}
.note:hover { background: var(--ks-bg); }
.note.unread { background: var(--ks-soft); }
.tiny { font-size: 0.72rem; }
</style>
