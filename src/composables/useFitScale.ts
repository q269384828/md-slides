import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** 计算"逻辑画布 → 容器"的等比缩放系数，并跟随容器尺寸变化重新计算。 */
export function useFitScale(
  host: Ref<HTMLElement | null>,
  width: Ref<number>,
  height: Ref<number>,
  padding = 0,
) {
  const scale = ref(1)
  let observer: ResizeObserver | null = null

  const measure = (): void => {
    const element = host.value
    if (!element) return
    const rect = element.getBoundingClientRect()
    const availableWidth = rect.width - padding * 2
    const availableHeight = rect.height - padding * 2
    if (availableWidth <= 0 || availableHeight <= 0) return
    const next = Math.min(availableWidth / width.value, availableHeight / height.value)
    scale.value = Math.min(next, 4)
  }

  onMounted(() => {
    measure()
    observer = new ResizeObserver(measure)
    if (host.value) observer.observe(host.value)
    window.addEventListener('resize', measure)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    window.removeEventListener('resize', measure)
  })

  watch([width, height], measure)

  return { scale, measure }
}
