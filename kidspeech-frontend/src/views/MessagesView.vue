<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppLayout from '../layouts/AppLayout.vue'
import LoadState from '../components/common/LoadState.vue'
import { api } from '../api'
import { useSessionStore } from '../stores/session'

const session = useSessionStore()
const role = computed(() => session.role)

const threads = ref(null) 
const error = ref('')
const activeId = ref(null)
const messages = ref([])
const mobileChat = ref(false) 
const text = ref('')
const sending = ref(false)
const sendError = ref('')
const box = ref(null)
let timer = null

const active = computed(() => threads.value?.find((t) => t.childId === activeId.value))

// The therapist sees one conversation per child. A mother sees only the one about HER child.
function titleOf(t) {
  return role.value === 'therapist' ? t.parentName || 'Parent' : 'Your therapist'
}
function subtitleOf(t) {
  return role.value === 'therapist' ? `Parent of ${t.childName}` : 'Speech therapist'
}
function initialOf(t) {
  return titleOf(t).charAt(0).toUpperCase()
}
function fmt(ts) {
  const d = new Date(ts)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}
function preview(t) {
  if (!t.last) return 'No messages yet'
  return (t.last.from === role.value ? 'You: ' : '') + t.last.text
}

function scrollDown() {
  nextTick(() => {
    if (box.value) box.value.scrollTop = box.value.scrollHeight
  })
}

async function loadThreads() {
  try {
    threads.value = (await api.threads()).threads
    error.value = ''
    if (!activeId.value && threads.value.length) {
      activeId.value = threads.value[0].childId
      mobileChat.value = threads.value.length === 1
    }
  } catch (e) {
    if (!threads.value) error.value = e.message
  }
}

async function loadMessages() {
  if (!activeId.value) return
  try {
    const d = await api.thread(activeId.value)
    const lastOld = messages.value[messages.value.length - 1]?.id
    const lastNew = d.messages[d.messages.length - 1]?.id
    messages.value = d.messages
    if (lastOld !== lastNew) scrollDown()
  } catch {

  }
}

async function start() {
  await loadThreads()
  await loadMessages()
}

function open(id) {
  activeId.value = id
  messages.value = []
  mobileChat.value = true
  loadMessages()
}

async function send() {
  const v = text.value.trim()
  if (!v || !activeId.value || sending.value) return
  sending.value = true
  sendError.value = ''
  try {
    const { message } = await api.sendMessage(activeId.value, v)
    messages.value.push(message)
    text.value = ''
    scrollDown()
    loadThreads()
  } catch (e) {
    sendError.value = e.message
  } finally {
    sending.value = false
  }
}

onMounted(() => {
  start()
  timer = setInterval(() => {
    if (!document.hidden) {
      loadThreads()
      loadMessages()
    }
  }, 8000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <AppLayout>
    <h1 class="fw-bold mb-1">Messages</h1>
    <p class="text-muted mb-4">
      {{ role === 'therapist' ? 'Chat with the parents of your patients.' : "Talk with your child's therapist." }}
    </p>

    <LoadState :ready="!!threads" :error="error" @retry="start">
      <div class="chat-card">
        <!-- Conversations -->
        <aside class="list" :class="{ 'd-none d-md-flex': mobileChat }">
          <div class="list-title">All Messages</div>
          <p v-if="!threads.length" class="small text-muted p-3 mb-0">No conversations yet.</p>
          <button
            v-for="t in threads"
            :key="t.childId"
            type="button"
            class="conv"
            :class="{ active: t.childId === activeId }"
            @click="open(t.childId)"
          >
            <span class="avatar">{{ initialOf(t) }}</span>
            <span class="conv-text">
              <span class="d-flex justify-content-between gap-2">
                <span class="fw-bold small text-truncate">{{ titleOf(t) }}</span>
                <span v-if="t.last" class="tiny text-muted flex-shrink-0">{{ fmt(t.last.at) }}</span>
              </span>
              <span class="tiny text-muted text-truncate d-block" dir="auto">{{ preview(t) }}</span>
            </span>
          </button>
        </aside>

        <!-- Conversation -->
        <section v-if="active" class="chat" :class="{ 'd-none d-md-flex': !mobileChat }">
          <header class="chat-head">
            <button
              v-if="threads.length > 1"
              type="button"
              class="back d-md-none"
              aria-label="Back to conversations"
              @click="mobileChat = false"
            >
              <i class="bi bi-chevron-left"></i>
            </button>
            <span class="avatar">{{ initialOf(active) }}</span>
            <div>
              <div class="fw-bold">{{ titleOf(active) }}</div>
              <div class="tiny text-muted">{{ subtitleOf(active) }}</div>
            </div>
          </header>

          <div ref="box" class="messages">
            <p v-if="!messages.length" class="text-center text-muted small my-auto">
              No messages yet. Say hello!
            </p>
            <div
              v-for="m in messages"
              :key="m.id"
              class="row-msg"
              :class="m.from === role ? 'mine' : 'theirs'"
            >
              <div class="bubble" dir="auto">{{ m.text }}</div>
              <span class="time">{{ fmt(m.at) }}</span>
            </div>
          </div>

          <p v-if="active.canMessage === false" class="small text-muted px-3 mt-2 mb-0">
            Link a therapist to this child first (Settings → My Therapist), then you can send messages.
          </p>
          <p v-if="sendError" class="text-danger small fw-bold px-3 mb-0">{{ sendError }}</p>
          <form class="composer" @submit.prevent="send">
            <input
              v-model="text"
              type="text"
              dir="auto"
              maxlength="500"
              placeholder="Type a message..."
              aria-label="Type a message"
            />
            <button type="submit" class="send" :disabled="!text.trim() || sending" aria-label="Send">
              <i class="bi bi-send-fill"></i>
            </button>
          </form>
        </section>

        <section v-else class="chat empty-state">
          <div class="text-center text-muted">
            <i class="bi bi-chat-dots fs-1"></i>
            <p class="mb-0">Pick a conversation.</p>
          </div>
        </section>
      </div>
    </LoadState>
  </AppLayout>
</template>

<style scoped>
.chat-card {
  display: flex;
  min-height: 480px;
  height: calc(100vh - 260px);
  max-height: 640px;
  background: #fff;
  border-radius: var(--ks-radius-lg);
  box-shadow: var(--ks-shadow);
  overflow: hidden;
}

.list {
  width: 100%;
  flex-direction: column;
  display: flex;
  border-right: 1px solid var(--ks-border);
  overflow-y: auto;
}
@media (min-width: 768px) {
  .list { width: 300px; flex-shrink: 0; }
}
.list-title { padding: 1rem 1.1rem; font-weight: 800; border-bottom: 1px solid var(--ks-border); }
.conv {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  width: 100%;
  padding: 0.8rem 1.1rem;
  background: transparent;
  border: none;
  text-align: left;
}
.conv:hover { background: var(--ks-bg); }
.conv.active { background: var(--ks-soft); }
.conv-text { min-width: 0; flex: 1; display: block; }

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--ks-soft);
  color: var(--ks-primary);
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.conv.active .avatar { background: #fff; }

.chat { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.chat-head {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.8rem 1.1rem;
  border-bottom: 1px solid var(--ks-border);
}
.back { background: none; border: none; font-size: 1.2rem; color: var(--ks-muted); padding: 0; }

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  background: var(--ks-bg);
}
.row-msg { display: flex; flex-direction: column; max-width: 78%; }
.row-msg.mine { align-self: flex-end; align-items: flex-end; }
.row-msg.theirs { align-self: flex-start; align-items: flex-start; }
.bubble {
  padding: 0.6rem 0.95rem;
  border-radius: 18px;
  font-size: 0.9rem;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.mine .bubble { background: var(--ks-primary); color: #fff; border-bottom-right-radius: 6px; }
.theirs .bubble { background: #fff; color: var(--ks-text); border-bottom-left-radius: 6px; box-shadow: var(--ks-shadow); }
.time { font-size: 0.7rem; color: var(--ks-muted); margin-top: 0.2rem; }

.composer {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.8rem 1.1rem;
  border-top: 1px solid var(--ks-border);
}
.composer input {
  flex: 1;
  border: 1.5px solid var(--ks-border);
  border-radius: 999px;
  padding: 0.6rem 1rem;
  font-size: 0.9rem;
  outline: none;
}
.composer input:focus { border-color: var(--ks-primary); box-shadow: 0 0 0 3px rgba(124, 92, 255, 0.15); }
.send {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: none;
  background: var(--ks-primary);
  color: #fff;
  display: grid;
  place-items: center;
}
.send:disabled { opacity: 0.45; }

.empty-state { align-items: center; justify-content: center; }
.tiny { font-size: 0.75rem; }
</style>
