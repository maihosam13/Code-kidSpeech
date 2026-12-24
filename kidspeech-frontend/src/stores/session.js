import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api'
import { getToken, setToken } from '../api/client'
import { useChildStore } from './child'

const CHILD_KEY = 'kidspeech-active-child'
const readActive = () => {
  try {
    return localStorage.getItem(CHILD_KEY)
  } catch {
    return null
  }
}
const writeActive = (id) => {
  try {
    if (id) localStorage.setItem(CHILD_KEY, id)
    else localStorage.removeItem(CHILD_KEY)
  } catch {  }
}

export const useSessionStore = defineStore('session', () => {
  const user = ref(null)
  const children = ref([])
  const activeChildId = ref(readActive())

  const child = computed(
    () => children.value.find((c) => c.id === activeChildId.value) || children.value[0] || null
  )
  const loggedIn = computed(() => !!user.value)
  const role = computed(() => user.value?.role ?? null)

  function setFrom(d) {
    user.value = d.user
    children.value = d.children || (d.child ? [d.child] : [])
  }

  let initPromise = null
  function init() {
    if (!initPromise) {
      initPromise = (async () => {
        if (getToken()) {
          try {
            setFrom(await api.me())
          } catch {}
        }
      })()
    }
    return initPromise
  }

  function applyAuth(d) {
    setToken(d.token)
    setFrom(d)
    useChildStore().clear()
  }

  async function login(email, password) {
    applyAuth(await api.login({ email, password }))
  }

  async function register(payload) {
    applyAuth(await api.register(payload))
  }

  function logout() {
    setToken(null)
    user.value = null
    children.value = []
    useChildStore().clear()
  }

  async function refreshMe() {
    setFrom(await api.me())
  }

  async function saveProfile(payload) {
    const d = await api.updateMe(payload)
    user.value = d.user
    if (payload.language !== undefined) {
      await refreshMe() 
      useChildStore().clear()
    }
  }

  async function changePassword(currentPassword, newPassword) {
    const d = await api.changePassword({ currentPassword, newPassword })
    if (d.token) setToken(d.token)
  }

  function selectChild(id) {
    if (id === child.value?.id) return
    activeChildId.value = id
    writeActive(id)
    useChildStore().clear()
  }

  async function addChild(payload, select = true) {
    const d = await api.createChild(payload)
    children.value = [...children.value, d.child]
    if (select) selectChild(d.child.id)
    return d.child
  }

  async function saveChild(payload) {
    const d = await api.updateChild(child.value.id, payload)
    children.value = children.value.map((c) => (c.id === d.child.id ? { ...c, ...d.child } : c))
    useChildStore().clear()
  }

  return {
    user, children, child, loggedIn, role,
    init, login, register, logout, refreshMe, saveProfile, changePassword, selectChild, addChild, saveChild,
  }
})
