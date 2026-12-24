<script setup>
import { ref } from 'vue'
import AuthLayout from '../layouts/AuthLayout.vue'
import { api } from '../api'

const email = ref('')
const loading = ref(false)
const error = ref('')
const sent = ref(false)

async function submit() {
  error.value = ''
  if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) {
    error.value = 'Please enter a valid email address.'
    return
  }
  loading.value = true
  try {
    await api.forgotPassword(email.value.trim())
    sent.value = true
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout image="/images/login.png" bubble="No worries!">
    <h1 class="fw-bold mb-1">Forgot your password?</h1>
    <p class="text-muted mb-4">Enter your email and we will send you a link to choose a new one.</p>

    <div v-if="sent" class="notice">
      <i class="bi bi-envelope-check fs-1 text-ks"></i>
      <p class="fw-bold mb-1 mt-2">Check your email</p>
      <p class="small text-muted mb-3">
        If an account exists for <strong>{{ email }}</strong>, we sent a link to it. The link works for one hour
        and only once. Please check your spam folder too.
      </p>
      <router-link to="/login" class="btn btn-ks px-4">Back to login</router-link>
      <div>
        <button type="button" class="btn btn-link btn-sm text-decoration-none mt-2" @click="sent = false">
          Use a different email
        </button>
      </div>
    </div>

    <form v-else novalidate @submit.prevent="submit">
      <div class="mb-3">
        <label class="form-label ks-label" for="email">Email</label>
        <input
          id="email"
          v-model="email"
          type="email"
          class="form-control ks-input"
          placeholder="Enter your email"
          autocomplete="email"
        />
      </div>

      <p v-if="error" class="text-danger small fw-bold mb-3">{{ error }}</p>

      <button type="submit" class="btn btn-ks w-100 py-2" :disabled="loading">
        {{ loading ? 'Sending...' : 'Send reset link' }}
      </button>

      <p class="text-center small mt-4 mb-0">
        Remembered it?
        <router-link to="/login" class="fw-bold text-ks text-decoration-none">Login</router-link>
      </p>
    </form>
  </AuthLayout>
</template>

<style scoped>
.ks-label { font-weight: 700; font-size: 0.85rem; }
.ks-input {
  border-radius: 12px;
  padding: 0.65rem 0.9rem;
  border: 1.5px solid var(--ks-border);
  font-size: 0.9rem;
}
.ks-input:focus {
  border-color: var(--ks-primary);
  box-shadow: 0 0 0 3px rgba(124, 92, 255, 0.15);
}
.eye-btn {
  position: absolute;
  top: 50%;
  right: 0.75rem;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: var(--ks-muted);
}
.notice {
  background: var(--ks-soft);
  border-radius: var(--ks-radius);
  padding: 1.25rem;
  text-align: center;
}
</style>
