import { computed, ref, watch, type Ref } from 'vue'
import type { Deck } from '../core/types'

/**
 * 浏览模式与演示模式共用的唯一导航状态机（ADR-0021）。
 * 两个模式只在外壳上不同，翻页/分步语义必须完全一致，否则会走偏。
 */
export function useDeckNavigation(deck: Ref<Deck | null>) {
  const index = ref(0)
  const step = ref(0)
  const direction = ref(1)

  const slide = computed(() => deck.value?.slides[index.value] ?? null)
  const total = computed(() => deck.value?.slides.length ?? 0)
  const totalSteps = computed(() => slide.value?.totalSteps ?? 0)
  const progress = computed(() => (total.value ? ((index.value + 1) / total.value) * 100 : 0))

  watch(total, () => {
    if (index.value > total.value - 1) index.value = Math.max(0, total.value - 1)
    if (step.value > totalSteps.value) step.value = totalSteps.value
  })

  /** 先把本页分步走完，再翻页 */
  function next(): void {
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
      step.value = deck.value?.slides[index.value]?.totalSteps ?? 0
    }
  }

  /** 跳转：默认展开到最后一步，避免"点进去一片空白" */
  function goTo(target: number, options: { reveal?: boolean } = {}): void {
    const reveal = options.reveal ?? true
    const clamped = Math.min(Math.max(0, target), Math.max(0, total.value - 1))
    direction.value = clamped >= index.value ? 1 : -1
    index.value = clamped
    step.value = reveal ? (deck.value?.slides[clamped]?.totalSteps ?? 0) : 0
  }

  let wheelLock = 0

  /** 滚轮翻页：阈值 + 节流，触控板惯性不会连跳多页 */
  function handleWheel(event: WheelEvent, threshold = 24): void {
    const now = Date.now()
    if (now - wheelLock < 380) return
    if (Math.abs(event.deltaY) < threshold) return
    wheelLock = now
    if (event.deltaY > 0) next()
    else previous()
  }

  return {
    index,
    step,
    direction,
    slide,
    total,
    totalSteps,
    progress,
    next,
    previous,
    goTo,
    handleWheel,
  }
}
