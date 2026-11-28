<script setup lang="ts">
import type { Deck } from '../core/types'

defineProps<{
  deck: Deck | null
  compiling: boolean
}>()

const emit = defineEmits<{
  (event: 'open'): void
  (event: 'sample'): void
  (event: 'print'): void
  (event: 'present'): void
  (event: 'settings'): void
}>()
</script>

<template>
  <header class="toolbar">
    <div class="toolbar__brand">
      <span class="toolbar__mark">◈</span>
      <span>MD Slides</span>
    </div>

    <div v-if="deck" class="toolbar__meta">
      <span class="toolbar__title">{{ deck.meta.title }}</span>
      <span class="toolbar__sub">
        {{ deck.meta.fileLabel || '示例' }} · {{ deck.stats.slides }} 页 ·
        {{ deck.stats.compileMs }}ms
        <template v-if="compiling"> · 编译中…</template>
      </span>
    </div>
    <div v-else class="toolbar__meta">
      <span class="toolbar__title">Markdown → 幻灯片</span>
      <span class="toolbar__sub">纯前端编译，文件不出浏览器</span>
    </div>

    <div class="toolbar__spacer" />

    <div class="toolbar__group">
      <button type="button" class="btn" @click="emit('open')">打开文件</button>
      <button type="button" class="btn btn--ghost" @click="emit('sample')">示例</button>
      <button type="button" class="btn" :disabled="!deck" @click="emit('print')">打印 / PDF</button>
      <button type="button" class="btn btn--icon" title="设置" @click="emit('settings')">⚙</button>
      <button type="button" class="btn btn--primary" :disabled="!deck" @click="emit('present')">
        ▶ 演示
      </button>
    </div>
  </header>
</template>
