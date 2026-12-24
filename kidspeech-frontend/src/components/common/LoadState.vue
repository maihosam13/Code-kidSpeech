<script setup>
defineProps({
  ready: { type: Boolean, default: false },
  error: { type: String, default: '' },
})
defineEmits(['retry'])
</script>

<template>
  <div v-if="error" class="state">
    <i class="bi bi-wifi-off fs-1 text-muted"></i>
    <p class="mb-2 fw-bold">{{ error }}</p>
    <button type="button" class="btn btn-ks btn-sm px-4" @click="$emit('retry')">Try again</button>
  </div>
  <div v-else-if="!ready" class="state">
    <div class="spinner-border text-ks" role="status" aria-hidden="true"></div>
    <span class="text-muted">Loading...</span>
  </div>
  <slot v-else />
</template>

<style scoped>
.state {
  min-height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  text-align: center;
}
</style>
