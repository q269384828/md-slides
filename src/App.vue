<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppToolbar from './components/AppToolbar.vue'
import DeckOutline from './components/DeckOutline.vue'
import EmptyState from './components/EmptyState.vue'
import PresentOverlay from './components/PresentOverlay.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import SlideCanvas from './components/SlideCanvas.vue'
import SlideStage from './components/SlideStage.vue'
import SlideThumb from './components/SlideThumb.vue'
import { compileDeck } from './core/compile'
import { canvasSize, type Deck, type DeckConfig } from './core/types'
import { DEMO_MARKDOWN } from './samples'

const source = ref('')
const fileLabel = ref('')
const fileConfig = ref<Record<string, unknown> | null>(null)
const overrides = reactive<Record<string, unknown>>({})
const deck = ref<Deck | null>(null)
const compiling = ref(false)
const fatal = ref('')
const current = ref(0)
const step = ref(0)
const presenting = ref(false)
const showSettings = ref(true)
const printing = ref(false)
const toast = ref('')
const dragging = ref(false)
const overflow = ref(false)

const fileInput = ref<HTMLInputElement | null>(null)

const currentSlide = computed(() => deck.value?.slides[current.value] ?? null)

let compileSeq = 0
let debounceTimer: number | undefined
let toastTimer: number | undefined
let dragDepth = 0

function notify(message: string): void {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2400)
}

async function runCompile(): Promise<void> {
  if (source.value.trim() === '') {
    deck.value = null
    return
  }
  const seq = ++compileSeq
  compiling.value = true
  fatal.value = ''
  try {
    const result = await compileDeck(source.value, {
      fileConfig: fileConfig.value,
      overrides: { ...overrides } as Partial<DeckConfig>,
      fileLabel: fileLabel.value,
    })
    if (seq !== compileSeq) return
    deck.value = result
    if (current.value > result.slides.length - 1) {
      current.value = Math.max(0, result.slides.length - 1)
    }
    step.value = result.slides[current.value]?.totalSteps ?? 0
    document.title = `${result.meta.title} · MD Slides`
  } catch (error) {
    if (seq !== compileSeq) return
    fatal.value = error instanceof Error ? (error.stack ?? error.message) : String(error)
  } finally {
    if (seq === compileSeq) compiling.value = false
  }
}

function scheduleCompile(delay = 120): void {
  window.clearTimeout(debounceTimer)
  debounceTimer = window.setTimeout(() => void runCompile(), delay)
}

watch(source, () => scheduleCompile(0))
watch(fileConfig, () => scheduleCompile(0), { deep: true })
watch(overrides, () => scheduleCompile(80), { deep: true })
watch(current, () => {
  overflow.value = false
})

function updateConfig(patch: Partial<DeckConfig>): void {
  if (patch.themeConfig) {
    const existing = (overrides.themeConfig as Record<string, string> | undefined) ?? {}
    Object.assign(overrides, patch, { themeConfig: { ...existing, ...patch.themeConfig } })
    return
  }
  Object.assign(overrides, patch)
}

function resetOverrides(silent = false): void {
  for (const key of Object.keys(overrides)) delete overrides[key]
  if (!silent) notify('已恢复文件配置')
}

function loadSample(): void {
  source.value = DEMO_MARKDOWN
  fileLabel.value = 'demo.md'
  fileConfig.value = null
  resetOverrides(true)
  current.value = 0
  void runCompile()
}

function openPicker(): void {
  fileInput.value?.click()
}

async function handleFiles(files: FileList | File[]): Promise<void> {
  for (const file of Array.from(files)) {
    const text = await file.text()
    if (/\.json$/i.test(file.name)) {
      try {
        fileConfig.value = JSON.parse(text) as Record<string, unknown>
        notify(`已载入配置 ${file.name}`)
      } catch {
        fatal.value = `配置文件 ${file.name} 不是合法 JSON`
      }
      continue
    }
    source.value = text
    fileLabel.value = file.name
    current.value = 0
    notify(`已载入 ${file.name}`)
  }
}

function onFileChange(event: Event): void {
  const input = event.target as HTMLInputElement
  if (input.files) void handleFiles(input.files)
  input.value = ''
}

function onDragEnter(event: DragEvent): void {
  if (!event.dataTransfer?.types.includes('Files')) return
  dragDepth += 1
  dragging.value = true
}

function onDragLeave(): void {
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}

function onDrop(event: DragEvent): void {
  dragDepth = 0
  dragging.value = false
  const files = event.dataTransfer?.files
  if (files && files.length > 0) void handleFiles(files)
}

function selectSlide(index: number): void {
  const total = deck.value?.slides.length ?? 1
  current.value = Math.min(Math.max(0, index), Math.max(0, total - 1))
  // 直接跳转时展示最终状态，避免"点进去是一片空白"
  step.value = deck.value?.slides[current.value]?.totalSteps ?? 0
}

/** 与演示模式一致的语义：先把本页分步走完，再翻页 */
function nextSlide(): void {
  const totalSteps = deck.value?.slides[current.value]?.totalSteps ?? 0
  if (step.value < totalSteps) {
    step.value += 1
    return
  }
  if (current.value < (deck.value?.slides.length ?? 0) - 1) {
    current.value += 1
    step.value = 0
  }
}

function previousSlide(): void {
  if (step.value > 0) {
    step.value -= 1
    return
  }
  if (current.value > 0) {
    current.value -= 1
    step.value = deck.value?.slides[current.value]?.totalSteps ?? 0
  }
}

let wheelLock = 0

/** 滚轮翻页：节流 + 阈值，避免触控板惯性一次跳好几页 */
function onStageWheel(event: WheelEvent): void {
  if (presenting.value) return
  const now = Date.now()
  if (now - wheelLock < 380) return
  if (Math.abs(event.deltaY) < 24) return
  wheelLock = now
  if (event.deltaY > 0) nextSlide()
  else previousSlide()
}

function startPresent(): void {
  if (!deck.value || deck.value.slides.length === 0) return
  presenting.value = true
}

function onPresentClose(index: number): void {
  current.value = index
  step.value = deck.value?.slides[index]?.totalSteps ?? 0
  presenting.value = false
}

async function printPdf(): Promise<void> {
  if (!deck.value) return
  const size = canvasSize(deck.value.config)
  let style = document.getElementById('md-print-page-size') as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = 'md-print-page-size'
    document.head.append(style)
  }
  style.textContent = `@page { size: ${size.width}px ${size.height}px; margin: 0; }`
  printing.value = true
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 160))
  window.print()
  window.setTimeout(() => {
    printing.value = false
  }, 400)
}

function onKeydown(event: KeyboardEvent): void {
  if (presenting.value) return
  const target = event.target as HTMLElement | null
  if (target && /input|textarea|select/i.test(target.tagName)) return

  const total = deck.value?.slides.length ?? 0
  switch (event.key) {
    case 'F5':
      event.preventDefault()
      startPresent()
      break
    case 'ArrowRight':
    case 'PageDown':
    case ' ':
      if (total > 0) {
        event.preventDefault()
        nextSlide()
      }
      break
    case 'ArrowLeft':
    case 'PageUp':
      if (total > 0) {
        event.preventDefault()
        previousSlide()
      }
      break
    case 'Home':
      selectSlide(0)
      break
    case 'End':
      selectSlide(total - 1)
      break
    default:
      break
  }
}

function setOverflow(value: boolean): void {
  overflow.value = value
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  loadSample()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.clearTimeout(debounceTimer)
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <div
    class="app"
    :class="{ 'is-dragging': dragging, 'is-printing': printing }"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onDrop"
  >
    <AppToolbar
      :deck="deck"
      :compiling="compiling"
      @open="openPicker"
      @sample="loadSample"
      @print="printPdf"
      @present="startPresent"
      @settings="showSettings = !showSettings"
    />

    <main class="app__body">
      <DeckOutline
        v-if="deck"
        :deck="deck"
        :current="current"
        @select="selectSlide"
      />

      <section class="app__stage" @wheel.prevent="onStageWheel">
        <SlideStage
          v-if="deck && currentSlide"
          :key="`${currentSlide.number}-${currentSlide.layoutName}-${deck.config.theme}`"
          :slide="currentSlide"
          :config="deck.config"
          :step="step"
          @overflow="setOverflow"
        />
        <EmptyState v-else-if="!compiling" @open="openPicker" @sample="loadSample" />
        <div v-else class="stage"><p class="hint">正在编译…</p></div>

        <div v-if="deck && currentSlide" class="stage__overlay">
          <span v-if="overflow" class="chip chip--warn">内容可能溢出</span>
          <span v-if="currentSlide.totalSteps > 0" class="chip">
            分步 {{ step }} / {{ currentSlide.totalSteps }}
          </span>
          <span class="chip">{{ current + 1 }} / {{ deck.slides.length }}</span>
        </div>

        <button
          v-if="deck && current > 0"
          type="button"
          class="stage__nav stage__nav--prev"
          aria-label="上一页"
          @click="previousSlide"
        >
          ‹
        </button>
        <button
          v-if="deck && current < deck.slides.length - 1"
          type="button"
          class="stage__nav stage__nav--next"
          aria-label="下一页"
          @click="nextSlide"
        >
          ›
        </button>
      </section>

      <SettingsPanel
        v-if="deck && showSettings"
        :config="deck.config"
        @update="updateConfig"
        @reset="resetOverrides()"
      />
    </main>

    <div v-if="deck && deck.slides.length > 0" class="filmstrip">
      <button
        v-for="(slide, index) in deck.slides"
        :key="slide.number"
        type="button"
        class="filmstrip__item"
        :class="{ 'is-active': index === current }"
        @click="selectSlide(index)"
      >
        <SlideThumb :slide="slide" :config="deck.config" :width="150" />
      </button>
    </div>

    <div v-if="fatal" class="fatal">{{ fatal }}</div>
    <div v-if="toast" class="toast">{{ toast }}</div>

    <PresentOverlay
      v-if="presenting && deck"
      :deck="deck"
      :start-index="current"
      @close="onPresentClose"
    />

    <input
      ref="fileInput"
      type="file"
      accept=".md,.markdown,.txt,.json"
      hidden
      @change="onFileChange"
    />

    <div v-if="printing && deck" class="print-root">
      <div v-for="slide in deck.slides" :key="`print-${slide.number}`" class="print-page">
        <SlideCanvas :slide="slide" :config="deck.config" />
      </div>
    </div>
  </div>
</template>
