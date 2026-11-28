<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Deck } from '../core/types'
import DiagnosticsPanel from './DiagnosticsPanel.vue'

const props = defineProps<{
  deck: Deck
  current: number
}>()

const emit = defineEmits<{ (event: 'select', index: number): void }>()

const tab = ref<'structure' | 'report'>('structure')

const problemCount = computed(
  () => props.deck.diagnostics.filter((item) => item.level !== 'info').length,
)
</script>

<template>
  <aside class="outline">
    <div class="outline__tabs">
      <button
        type="button"
        :class="{ 'is-active': tab === 'structure' }"
        @click="tab = 'structure'"
      >
        结构<span>{{ deck.slides.length }}</span>
      </button>
      <button type="button" :class="{ 'is-active': tab === 'report' }" @click="tab = 'report'">
        诊断<span :class="{ 'chip--warn': problemCount > 0 }">{{ problemCount }}</span>
      </button>
    </div>

    <div v-if="tab === 'structure'" class="outline__list">
      <button
        v-for="(slide, index) in deck.slides"
        :key="slide.number"
        type="button"
        class="outline__item"
        :class="{ 'is-active': index === current }"
        @click="emit('select', index)"
      >
        <span class="outline__index">{{ String(slide.number).padStart(2, '0') }}</span>
        <span class="outline__main">
          <span class="outline__title">{{ slide.title }}</span>
          <span class="outline__meta">
            {{ slide.layoutLabel }} · L{{ slide.startLine }}–{{ slide.endLine }}
            <template v-if="slide.directives.hide"> · 已隐藏</template>
          </span>
        </span>
        <span v-if="slide.diagnostics.length" class="outline__flag">
          {{ slide.diagnostics.length }}
        </span>
      </button>

      <p v-if="deck.slides.length === 0" class="hint">没有可展示的页面。</p>
    </div>

    <div v-else class="outline__list">
      <DiagnosticsPanel
        :diagnostics="deck.diagnostics"
        :separators="deck.split.separators"
        :auto-splits="deck.split.autoSplits"
        @select-slide="emit('select', $event)"
      />
    </div>

    <footer class="outline__footer">
      <span>
        {{ deck.stats.lines }} 行 · {{ deck.stats.slides }} 页
        <template v-if="deck.stats.hidden"> · 隐藏 {{ deck.stats.hidden }}</template>
      </span>
      <span>{{ deck.stats.compileMs }}ms</span>
    </footer>
  </aside>
</template>
