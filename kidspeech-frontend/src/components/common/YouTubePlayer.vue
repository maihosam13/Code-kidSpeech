<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({ videoId: { type: String, required: true } })
const emit = defineEmits(['ended', 'error'])

const host = ref(null)
let player = null

function loadApi() {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT)
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT)
    }
    if (!document.getElementById('yt-iframe-api')) {
      const s = document.createElement('script')
      s.id = 'yt-iframe-api'
      s.src = 'https://www.youtube.com/iframe_api'
      s.onerror = () => resolve(null)
      document.head.appendChild(s)
    }
    setTimeout(() => resolve(window.YT?.Player ? window.YT : null), 8000)
  })
}

onMounted(async () => {
  const YT = await loadApi()
  if (!YT) return emit('error')
  player = new YT.Player(host.value, {
    videoId: props.videoId,
    host: 'https://www.youtube-nocookie.com',
    playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
    events: {
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.ENDED) emit('ended')
      },
      onError: () => emit('error'),
    },
  })
})

onBeforeUnmount(() => {
  try {
    player?.destroy()
  } catch {

  }
})
</script>

<template>
  <div class="yt-box"><div ref="host"></div></div>
</template>

<style scoped>
.yt-box {
  aspect-ratio: 16 / 9;
  border-radius: var(--ks-radius-lg);
  overflow: hidden;
  background: #000;
  box-shadow: var(--ks-shadow);
}
.yt-box :deep(iframe) {
  width: 100%;
  height: 100%;
  border: 0;
}
</style>
