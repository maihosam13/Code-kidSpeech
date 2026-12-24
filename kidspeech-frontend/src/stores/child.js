import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../api'

export const useChildStore = defineStore('child', () => {
  const data = ref(null)
  const loading = ref(false)
  const error = ref('')

  async function load(id) {
    error.value = ''
    if (data.value && data.value.child.id !== String(id)) data.value = null
    loading.value = !data.value
    try {
      data.value = await api.child(id)
    } catch (e) {
      error.value = e.message
      data.value = null
    } finally {
      loading.value = false
    }
  }

  function clear() {
    data.value = null
    error.value = ''
  }

  return { data, loading, error, load, clear }
})
