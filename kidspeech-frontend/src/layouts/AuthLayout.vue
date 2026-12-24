<script setup>
import { ref } from 'vue'

defineProps({
  image: { type: String, default: '' },
  bubble: { type: String, default: '' },
})

const imgOk = ref(true)
</script>

<template>
  <div class="auth-page">
    <div class="auth-card">
      <div class="auth-form-side">
        <router-link to="/" class="back-link">
          <i class="bi bi-chevron-left"></i> Back to home
        </router-link>
        <slot />
      </div>

      <div class="auth-art-side d-none d-lg-flex">
        <div v-if="bubble" class="art-bubble">{{ bubble }}</div>
        <img
          v-if="image && imgOk"
          :src="image"
          alt="KidSpeech illustration"
          class="art-img"
          @error="imgOk = false"
        />
        <div v-else class="art-placeholder">
          <i class="bi bi-image"></i>
          <span>Add the illustration in public/images</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: linear-gradient(180deg, #f3efff 0%, var(--ks-bg) 100%);
}
.auth-card {
  width: 100%;
  max-width: 980px;
  background: var(--ks-surface);
  border-radius: var(--ks-radius-lg);
  box-shadow: var(--ks-shadow);
  display: grid;
  grid-template-columns: 1fr;
  overflow: hidden;
}
@media (min-width: 992px) {
  .auth-card { grid-template-columns: 1fr 1fr; }
}
.auth-form-side { padding: 2rem 2.5rem 2.5rem; }
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ks-muted);
  text-decoration: none;
  margin-bottom: 1.5rem;
}
.back-link:hover { color: var(--ks-primary); }

.auth-art-side {
  position: relative;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  background: linear-gradient(160deg, #e3f6f3 0%, #eceaff 100%);
}
.art-img { max-width: 100%; max-height: 420px; object-fit: contain; }
.art-bubble {
  position: absolute;
  top: 2rem;
  right: 2rem;
  background: #fff;
  color: var(--ks-primary);
  font-weight: 800;
  padding: 0.5rem 1.1rem;
  border-radius: 999px;
  box-shadow: var(--ks-shadow);
}
.art-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  color: var(--ks-secondary);
  font-weight: 600;
  text-align: center;
}
.art-placeholder i { font-size: 2.5rem; }
</style>
