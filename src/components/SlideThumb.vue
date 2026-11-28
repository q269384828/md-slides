<script setup lang="ts">
import { computed } from 'vue'
import { canvasSize, type DeckConfig, type Slide } from '../core/types'
import SlideCanvas from './SlideCanvas.vue'

const props = withDefaults(
  defineProps<{
    slide: Slide
    config: DeckConfig
    width?: number
  }>(),
  { width: 168 },
)

const size = computed(() => canvasSize(props.config))
const scale = computed(() => props.width / size.value.width)
const boxStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${size.value.height * scale.value}px`,
}))
const canvasStyle = computed(() => ({
  width: `${size.value.width}px`,
  height: `${size.value.height}px`,
  transform: `scale(${scale.value})`,
}))
</script>

<template>
  <div class="thumb" :style="boxStyle">
    <div class="thumb__canvas" :style="canvasStyle">
      <SlideCanvas :slide="slide" :config="config" />
    </div>
    <span class="thumb__no">{{ slide.number }}</span>
  </div>
</template>
