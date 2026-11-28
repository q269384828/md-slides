<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDeckNavigation } from '../composables/useDeckNavigation'
import type { Deck } from '../core/types'
import SlideStage from './SlideStage.vue'
import SlideThumb from './SlideThumb.vue'

const props = defineProps<{
  deck: Deck
  startIndex: number
}>()

const emit = defineEmits<{ (event: 'close', index: number): void }>()

// 演示模式与浏览模式共用同一个导航状态机，只在外壳上不同
const nav = useDeckNavigation(computed(() => props.deck))
const { index, step, direction, slide, total, totalSteps, progress } = nav
const next = nav.next

const showNotes = ref(false)
const showOverview = ref(false)
const showHelp = ref(false)
const elapsed = ref(0)

const transition = computed(() => slide.value?.directives.transition ?? 'fade')
const nextSlide = computed(() => props.deck.slides[index.value + 1] ?? null)

let tick: number | undefined

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function close(): void {
  emit('close', index.value)
}

function onWheel(event: WheelEvent): void {
  if (showOverview.value) return
  nav.handleWheel(event)
}

function goToSlide(target: number): void {
  nav.goTo(target)
  showOverview.value = false
}

function onKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
    case 'PageDown':
    case ' ':
      event.preventDefault()
      nav.next()
      break
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'PageUp':
      event.preventDefault()
      nav.previous()
      break
    case 'Home':
      nav.goTo(0, { reveal: false })
      break
    case 'End':
      nav.goTo(total.value - 1)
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
  nav.goTo(props.startIndex, { reveal: false })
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
      <div
        class="present__stage"
        :style="{ '--dir': direction }"
        @click.self="next"
        @wheel.prevent="onWheel"
      >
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
          @click="goToSlide(itemIndex)"
        >
          <SlideThumb :slide="item" :config="deck.config" :width="300" />
        </button>
      </div>

      <aside v-if="showHelp" class="present__notes">
        <h3>快捷键</h3>
        <div class="present__notes-body">
          → / ↓ / Space / 滚轮下：下一页（先走完本页分步）
          ← / ↑ / 滚轮上：上一页
          Home / End：首页 / 末页
          S：演讲者备注
          O：总览
          Esc：退出
        </div>
      </aside>
    </div>
  </Teleport>
</template>
