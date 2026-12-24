<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthLayout from '../layouts/AuthLayout.vue'
import { useSessionStore } from '../stores/session'

const router = useRouter()
const session = useSessionStore()
const signupImg = '/images/signup.png'

const role = ref('parent')
const form = ref({ name: '', email: '', password: '', language: 'en', childName: '', childAge: 5 })
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  const { name, email, password, language, childName, childAge } = form.value

  if (!name.trim() || !email.trim() || !password) {
    error.value = 'Please fill in all the fields.'
    return
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    error.value = 'Please enter a valid email address.'
    return
  }
  if (password.length < 6) {
    error.value = 'Password must be at least 6 characters.'
    return
  }
  if (role.value === 'parent') {
    if (!childName.trim()) {
      error.value = "Please enter your child's name."
      return
    }
    const age = Number(childAge)
    if (!Number.isInteger(age) || age < 3 || age > 10) {
      error.value = "Please enter an age between 3 and 10."
      return
    }
  }

  loading.value = true
  try {
    await session.register({
      name,
      email,
      password,
      role: role.value,
      language,
      ...(role.value === 'parent' ? { childName, childAge: Number(childAge) } : {}),
    })
    router.push(session.role === 'therapist' ? '/therapist' : '/dashboard')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout :image="signupImg" bubble="Welcome to KidSpeech!">
    <h1 class="fw-bold mb-1">Create Your Account</h1>
    <p class="text-muted mb-4">
      Join KidSpeech and start your child's speech therapy journey.
    </p>

    <!-- Role toggle -->
    <div class="role-toggle mb-4" role="tablist">
      <button
        type="button"
        class="role-btn"
        :class="{ active: role === 'parent' }"
        @click="role = 'parent'"
      >
        <i class="bi bi-people me-1"></i> Parent
      </button>
      <button
        type="button"
        class="role-btn"
        :class="{ active: role === 'therapist' }"
        @click="role = 'therapist'"
      >
        <i class="bi bi-person-heart me-1"></i> Therapist
      </button>
    </div>

    <form @submit.prevent="submit" novalidate>
      <div class="mb-3">
        <label class="form-label ks-label" for="name">Full Name</label>
        <input
          id="name"
          v-model="form.name"
          type="text"
          class="form-control ks-input"
          placeholder="Enter your full name"
          autocomplete="name"
        />
      </div>

      <div class="mb-3">
        <label class="form-label ks-label" for="email">Email Address</label>
        <input
          id="email"
          v-model="form.email"
          type="email"
          class="form-control ks-input"
          placeholder="Enter your email"
          autocomplete="email"
        />
      </div>

      <div class="mb-3">
        <label class="form-label ks-label" for="password">Password</label>
        <div class="position-relative">
          <input
            id="password"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            class="form-control ks-input pe-5"
            placeholder="Create a password"
            autocomplete="new-password"
          />
          <button
            type="button"
            class="eye-btn"
            aria-label="Show or hide password"
            @click="showPassword = !showPassword"
          >
            <i class="bi" :class="showPassword ? 'bi-eye-slash' : 'bi-eye'"></i>
          </button>
        </div>
      </div>

      <div class="mb-3">
        <label class="form-label ks-label">Language</label>
        <div class="role-toggle">
          <button type="button" class="role-btn" :class="{ active: form.language === 'en' }" @click="form.language = 'en'">
            English
          </button>
          <button type="button" class="role-btn" :class="{ active: form.language === 'ar' }" @click="form.language = 'ar'">
            العربية
          </button>
        </div>
      </div>

      <div v-if="role === 'parent'" class="row g-3 mb-3">
        <div class="col-8">
          <label class="form-label ks-label" for="childName">Child's name</label>
          <input id="childName" v-model="form.childName" type="text" class="form-control ks-input" placeholder="Your child's name" />
        </div>
        <div class="col-4">
          <label class="form-label ks-label" for="childAge">Age</label>
          <input id="childAge" v-model="form.childAge" type="number" min="3" max="10" class="form-control ks-input" />
        </div>
      </div>

      <p v-if="error" class="text-danger small mb-3">{{ error }}</p>

      <button type="submit" class="btn btn-ks w-100 py-2" :disabled="loading">
        {{ loading ? 'Please wait...' : 'Register' }}
      </button>

      <p class="text-center small mt-4 mb-0">
        Already have an account?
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

.role-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: var(--ks-bg);
  border: 1.5px solid var(--ks-border);
  border-radius: 999px;
  padding: 4px;
}
.role-btn {
  border: none;
  background: transparent;
  border-radius: 999px;
  padding: 0.5rem 0;
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--ks-muted);
  transition: all 0.2s;
}
.role-btn.active {
  background: var(--ks-primary);
  color: #fff;
  box-shadow: 0 4px 12px rgba(124, 92, 255, 0.3);
}
</style>
