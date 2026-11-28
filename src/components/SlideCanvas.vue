<script setup lang="ts">
import { computed } from 'vue'
import { canvasSize, type DeckConfig, type Slide } from '../core/types'

const props = defineProps<{
  slide: Slide
  config: DeckConfig
}>()

const size = computed(() => canvasSize(props.config))

const themeVars = computed<Record<string, string>>(() => {
  const vars: Record<string, string> = {}
  for (const [key, value] of Object.entries(props.config.themeConfig ?? {})) {
    vars[`--theme-${key}`] = value
  }
  return vars
})

const slideStyle = computed<Record<string, string>>(() => {
  const directives = props.slide.directives
  const style: Record<string, string> = {
    ...themeVars.value,
    ...props.slide.layoutVars,
    '--canvas-w': `${size.value.width}px`,
    '--canvas-h': `${size.value.height}px`,
    '--animate-delay': `${props.config.animateDelay}ms`,
    '--transition-duration': `${props.config.transitionDuration}ms`,
  }

  if (directives.background) {
    style['--slide-image'] = `url("${directives.background.replaceAll('"', '%22')}")`
    style['--slide-image-opacity'] = String(directives.backgroundOpacity)
    style['--slide-image-size'] = directives.backgroundSize ?? 'cover'
  }

  return style
})

const hasBackground = computed(() => Boolean(props.slide.directives.background))
const extraClasses = computed(() =>
  (props.slide.directives.class ?? '').split(/\s+/).filter(Boolean),
)

function slotClass(key: string, align?: 'start' | 'center' | 'end'): string[] {
  const classes = [`slot--${key}`]
  if (align) classes.push(`is-${align}`)
  return classes
}
</script>

<template>
  <div
    class="slide"
    :class="extraClasses"
    :data-theme="config.theme"
    :data-layout="slide.layoutName"
    :data-animate="slide.directives.animate"
    :data-has-bg="hasBackground ? 'true' : 'false'"
    :style="slideStyle"
  >
    <div v-if="hasBackground" class="slide__bg" />

    <div v-if="slide.directives.header" class="slide-header">
      {{ slide.directives.header }}
    </div>

    <div class="slide-grid" :style="slide.gridStyle">
      <div
        v-for="slot in slide.slots"
        :key="slot.key"
        class="slot"
        :class="slotClass(slot.key, slot.align)"
        :style="{ gridArea: slot.area }"
        v-html="slot.html"
      />
    </div>

    <div v-if="slide.directives.footer" class="slide-footer">
      {{ slide.directives.footer }}
    </div>
    <div v-if="slide.pageNumber !== null" class="slide-page">
      {{ String(slide.pageNumber).padStart(2, '0') }}
    </div>
  </div>
</template>
