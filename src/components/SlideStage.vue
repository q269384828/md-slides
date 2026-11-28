<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useFitScale } from '../composables/useFitScale'
import { useMermaid } from '../composables/useMermaid'
import { canvasSize, type DeckConfig, type Slide } from '../core/types'
import SlideCanvas from './SlideCanvas.vue'

const props = defineProps<{
  slide: Slide
  config: DeckConfig
  step?: number
}>()

const emit = defineEmits<{ (event: 'overflow', value: boolean): void }>()

const host = ref<HTMLElement | null>(null)
const canvasHost = ref<HTMLElement | null>(null)
const size = computed(() => canvasSize(props.config))
const width = computed(() => size.value.width)
const height = computed(() => size.value.height)
const { scale } = useFitScale(host, width, height)
const { renderAll } = useMermaid()

const innerStyle = computed(() => ({
  width: `${width.value * scale.value}px`,
  height: `${height.value * scale.value}px`,
}))

const canvasStyle = computed(() => ({
  width: `${width.value}px`,
  height: `${height.value}px`,
  transform: `scale(${scale.value})`,
}))

async function enhance(): Promise<void> {
  await nextTick()
  await renderAll(host.value)
  const grid = canvasHost.value?.querySelector<HTMLElement>('.slide-grid')
  if (grid) emit('overflow', grid.scrollHeight > grid.clientHeight + 2)
}

watch(() => props.slide, enhance, { flush: 'post' })
onMounted(enhance)
</script>

<template>
  <div ref="host" class="stage">
    <div class="stage__inner" :style="innerStyle">
      <div ref="canvasHost" class="stage__canvas" :style="canvasStyle">
        <SlideCanvas :slide="slide" :config="config" :step="step" />
      </div>
    </div>
  </div>
</template>
