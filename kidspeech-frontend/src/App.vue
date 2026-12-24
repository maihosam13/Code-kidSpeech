<script setup>
import { useSessionStore } from './stores/session'

const session = useSessionStore()
</script>

<template>
  <router-view :key="session.child?.id || 'none'" />
</template>
