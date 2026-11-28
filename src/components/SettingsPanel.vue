<script setup lang="ts">
import {
  THEME_LIST,
  type AspectRatio,
  type DeckConfig,
  type ThemeName,
} from '../core/types'

defineProps<{ config: DeckConfig }>()

const emit = defineEmits<{
  (event: 'update', patch: Partial<DeckConfig>): void
  (event: 'reset'): void
}>()

const ratios: AspectRatio[] = ['16/9', '4/3', '16/10']
const transitions = ['none', 'fade', 'slide', 'zoom'] as const
const animates = ['none', 'fade', 'fade-up', 'fade-left'] as const

function setTheme(theme: ThemeName): void {
  emit('update', { theme })
}

function setRatio(aspectRatio: AspectRatio): void {
  emit('update', { aspectRatio })
}

function onText(event: Event): string {
  return (event.target as HTMLInputElement).value
}

function onNumber(event: Event): number {
  return Number((event.target as HTMLInputElement).value)
}

function onChecked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked
}
</script>

<template>
  <aside class="settings">
    <h2>幻灯片设置</h2>

    <section>
      <h3>主题</h3>
      <div class="theme-grid">
        <button
          v-for="theme in THEME_LIST"
          :key="theme.name"
          type="button"
          class="theme-chip"
          :class="{ 'is-active': config.theme === theme.name }"
          @click="setTheme(theme.name)"
        >
          <span class="theme-chip__dot" :style="{ background: theme.preview }" />
          {{ theme.label }}
        </button>
      </div>
    </section>

    <section>
      <h3>画布</h3>
      <div class="segmented" style="margin-bottom: 10px">
        <button
          v-for="ratio in ratios"
          :key="ratio"
          type="button"
          :class="{ 'is-active': config.aspectRatio === ratio }"
          @click="setRatio(ratio)"
        >
          {{ ratio }}
        </button>
      </div>
      <div class="field">
        <label class="field__label">
          <span>逻辑宽度</span>
          <span>{{ config.canvasWidth }}px</span>
        </label>
        <input
          type="range"
          min="960"
          max="1920"
          step="40"
          :value="config.canvasWidth"
          @input="emit('update', { canvasWidth: onNumber($event) })"
        />
        <p class="hint">宽度越小，字号相对越大；最终都会等比缩放到窗口。</p>
      </div>
    </section>

    <section>
      <h3>页码与页脚</h3>
      <label class="switch" style="margin-bottom: 10px">
        <input
          type="checkbox"
          :checked="config.paginate"
          @change="emit('update', { paginate: onChecked($event) })"
        />
        显示页码
      </label>
      <div class="field">
        <label class="field__label"><span>页脚文字</span></label>
        <input
          class="input"
          :value="config.footer"
          placeholder="留空则不显示"
          @input="emit('update', { footer: onText($event) })"
        />
      </div>
    </section>

    <section>
      <h3>转场</h3>
      <div class="field">
        <label class="field__label"><span>效果</span></label>
        <select
          class="select"
          :value="config.transition"
          @change="emit('update', { transition: onText($event) as DeckConfig['transition'] })"
        >
          <option v-for="item in transitions" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <div class="field">
        <label class="field__label">
          <span>时长</span>
          <span>{{ config.transitionDuration }}ms</span>
        </label>
        <input
          type="range"
          min="0"
          max="800"
          step="20"
          :value="config.transitionDuration"
          @input="emit('update', { transitionDuration: onNumber($event) })"
        />
      </div>
    </section>

    <section>
      <h3>入场动画</h3>
      <div class="field">
        <label class="field__label"><span>效果</span></label>
        <select
          class="select"
          :value="config.animate"
          @change="emit('update', { animate: onText($event) as DeckConfig['animate'] })"
        >
          <option v-for="item in animates" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <div class="field">
        <label class="field__label">
          <span>逐块延迟</span>
          <span>{{ config.animateDelay }}ms</span>
        </label>
        <input
          type="range"
          min="0"
          max="300"
          step="10"
          :value="config.animateDelay"
          @input="emit('update', { animateDelay: onNumber($event) })"
        />
      </div>
    </section>

    <section>
      <h3>自动分页</h3>
      <div class="field">
        <label class="field__label"><span>遇到标题就切页</span></label>
        <select
          class="select"
          :value="config.headingDivider[0] ?? 0"
          @change="emit('update', { headingDivider: [onNumber($event)].filter(Boolean) })"
        >
          <option :value="0">关闭</option>
          <option :value="1">H1</option>
          <option :value="2">H1 + H2</option>
          <option :value="3">H1 ~ H3</option>
        </select>
        <p class="hint">适合把一篇普通 Markdown 直接变成幻灯片。</p>
      </div>
    </section>

    <button type="button" class="btn btn--ghost" style="width: 100%" @click="emit('reset')">
      恢复文件配置
    </button>
  </aside>
</template>
