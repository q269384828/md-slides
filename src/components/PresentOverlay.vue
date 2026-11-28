<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Deck } from '../core/types'
import SlideStage from './SlideStage.vue'
import SlideThumb from './SlideThumb.vue'

const props = defineProps<{
  deck: Deck
  startIndex: number
}>()

const emit = defineEmits<{ (event: 'close', index: number): void }>()

const index = ref(Math.min(props.startIndex, Math.max(0, props.deck.slides.length - 1)))
const step = ref(0)
const direction = ref(1)
const showNotes = ref(false)
const showOverview = ref(false)
const showHelp = ref(false)
const elapsed = ref(0)

const total = computed(() => props.deck.slides.length)
const slide = computed(() => props.deck.slides[index.value])
const totalSteps = computed(() => slide.value?.totalSteps ?? 0)
const transition = computed(() => slide.value?.directives.transition ?? 'fade')
const progress = computed(() => (total.value ? ((index.value + 1) / total.value) * 100 : 0))
const nextSlide = computed(() => props.deck.slides[index.value + 1] ?? null)

let tick: number | undefined

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function next(): void {
  // 先把本页的分步消费完，再翻页（与 Slidev 的 click 机制一致）
  if (step.value < totalSteps.value) {
    step.value += 1
    return
  }
  if (index.value < total.value - 1) {
    direction.value = 1
    index.value += 1
    step.value = 0
  }
}

function previous(): void {
  if (step.value > 0) {
    step.value -= 1
    return
  }
  if (index.value > 0) {
    direction.value = -1
    index.value -= 1
    step.value = props.deck.slides[index.value]?.totalSteps ?? 0
  }
}

function goTo(target: number): void {
  direction.value = target >= index.value ? 1 : -1
  index.value = target
  step.value = props.deck.slides[target]?.totalSteps ?? 0
  showOverview.value = false
}

function close(): void {
  emit('close', index.value)
}

let wheelLock = 0

/** 滚轮翻页：节流 + 阈值，避免触控板惯性一次跳好几页 */
function onWheel(event: WheelEvent): void {
  if (showOverview.value) return
  const now = Date.now()
  if (now - wheelLock < 380) return
  if (Math.abs(event.deltaY) < 24) return
  wheelLock = now
  if (event.deltaY > 0) next()
  else previous()
}

function onKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
    case 'PageDown':
    case ' ':
      event.preventDefault()
      next()
      break
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'PageUp':
      event.preventDefault()
      previous()
      break
    case 'Home':
      index.value = 0
      step.value = 0
      break
    case 'End':
      index.value = total.value - 1
      step.value = props.deck.slides[index.value]?.totalSteps ?? 0
      break
    case 's':
    case 'S':
      showNotes.value = !showNotes.value
      break
    case 'o':
    case 'O':
      showOverview.value = !showOverview.value
      break
    case '?':
      showHelp.value = !showHelp.value
      break
    case 'Escape':
      if (showOverview.value) showOverview.value = false
      else if (showNotes.value) showNotes.value = false
      else if (showHelp.value) showHelp.value = false
      else close()
      break
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  tick = window.setInterval(() => {
    elapsed.value += 1
  }, 1000)
  const root = document.documentElement
  if (root.requestFullscreen) root.requestFullscreen().catch(() => undefined)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.clearInterval(tick)
  if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="present"
      :style="{ '--transition-duration': `${deck.config.transitionDuration}ms` }"
    >
      <div class="present__stage" :style="{ '--dir': direction }" @click.self="next" @wheel.prevent="onWheel">
        <Transition :name="`md-${transition}`">
          <div v-if="slide" :key="slide.number" class="present__slide">
            <SlideStage :slide="slide" :config="deck.config" :step="step" />
          </div>
        </Transition>
      </div>

      <div class="present__progress"><i :style="{ width: `${progress}%` }" /></div>

      <div class="present__hud">
        <span>{{ index + 1 }} / {{ total }}</span>
        <span>{{ formatTime(elapsed) }}</span>
        <span v-if="totalSteps > 0">分步 {{ step }} / {{ totalSteps }}</span>
        <span>{{ slide?.layoutLabel }}</span>
        <span style="flex: 1" />
        <button type="button" class="btn btn--ghost" @click="showNotes = !showNotes">
          备注 S
        </button>
        <button type="button" class="btn btn--ghost" @click="showOverview = !showOverview">
          总览 O
        </button>
        <button type="button" class="btn btn--ghost" @click="showHelp = !showHelp">?</button>
        <button type="button" class="btn btn--ghost" @click="close">退出 Esc</button>
      </div>

      <aside v-if="showNotes" class="present__notes">
        <h3>演讲者备注</h3>
        <div v-if="slide?.notesHtml" class="present__notes-body" v-html="slide.notesHtml" />
        <p v-else class="present__notes-empty">这一页没有备注。</p>

        <template v-if="nextSlide">
          <p class="present__next-label">下一页</p>
          <p style="margin: 0 0 8px; font-size: 13px; color: #c7d4e3">
            {{ nextSlide.title }}
          </p>
          <SlideThumb :slide="nextSlide" :config="deck.config" :width="220" />
        </template>
      </aside>

      <div v-if="showOverview" class="present__overview">
        <button
          v-for="(item, itemIndex) in deck.slides"
          :key="item.number"
          type="button"
          :class="{ 'is-active': itemIndex === index }"
          @click="goTo(itemIndex)"
        >
          <SlideThumb :slide="item" :config="deck.config" :width="300" />
        </button>
      </div>

      <aside v-if="showHelp" class="present__notes">
        <h3>快捷键</h3>
        <div class="present__notes-body">
          → / Space：下一页
          ←：上一页
          Home / End：首页 / 末页
          S：演讲者备注
          O：总览
          Esc：退出
        </div>
      </aside>
    </div>
  </Teleport>
</template>
