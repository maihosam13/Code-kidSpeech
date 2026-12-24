<script setup>
import { useSessionStore } from '../../stores/session'

const session = useSessionStore()
</script>

<template>
  <div v-if="session.children.length > 1" class="dropdown">
    <button class="switch" type="button" data-bs-toggle="dropdown" aria-expanded="false">
      <i class="bi bi-person-hearts"></i>
      <span>{{ session.child?.name }}</span>
      <i class="bi bi-chevron-down small"></i>
    </button>
    <ul class="dropdown-menu dropdown-menu-end shadow border-0">
      <li v-for="c in session.children" :key="c.id">
        <button
          type="button"
          class="dropdown-item"
          :class="{ active: c.id === session.child?.id }"
          @click="session.selectChild(c.id)"
        >
          {{ c.name }} <small class="opacity-75">· {{ c.age }}</small>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.switch {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: var(--ks-soft);
  color: var(--ks-primary);
  border: none;
  border-radius: 999px;
  padding: 0.35rem 0.9rem;
  font-weight: 700;
  font-size: 0.85rem;
}
.dropdown-item.active { background: var(--ks-primary); }
</style>
