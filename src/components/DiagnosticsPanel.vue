<script setup lang="ts">
import { computed } from 'vue'
import type { Diagnostic } from '../core/diagnostics'
import type { AutoSplitInfo, SeparatorInfo } from '../core/types'

const props = defineProps<{
  diagnostics: Diagnostic[]
  separators: SeparatorInfo[]
  autoSplits: AutoSplitInfo[]
}>()

const emit = defineEmits<{ (event: 'select-slide', index: number): void }>()

const counts = computed(() => {
  const result = { error: 0, warning: 0, info: 0 }
  for (const item of props.diagnostics) result[item.level] += 1
  return result
})

function verdict(separator: SeparatorInfo): string {
  if (separator.used) return '切页'
  switch (separator.reason) {
    case 'in-fence':
      return '代码块内'
    case 'in-comment':
      return '注释内'
    case 'frontmatter':
      return 'frontmatter'
    case 'trailing':
      return '末尾空页'
    default:
      return '忽略'
  }
}

function jump(slide: number | undefined): void {
  if (slide && slide > 0) emit('select-slide', slide - 1)
}
</script>

<template>
  <div class="diag">
    <section>
      <h3>
        <span>分页判定</span>
        <span>{{ separators.length + autoSplits.length }}</span>
      </h3>
      <ul class="diag__seps">
        <li
          v-for="separator in separators"
          :key="`sep-${separator.line}-${separator.kind}`"
          :class="separator.used ? 'is-used' : 'is-skipped'"
        >
          <span class="diag__line">L{{ separator.line }}</span>
          <code>{{ separator.text.trim().slice(0, 22) || '—' }}</code>
          <span class="diag__verdict">{{ verdict(separator) }}</span>
        </li>
        <li v-for="auto in autoSplits" :key="`auto-${auto.line}`" class="is-used">
          <span class="diag__line">L{{ auto.line }}</span>
          <code>{{ '#'.repeat(auto.level) }} {{ auto.text.slice(0, 18) }}</code>
          <span class="diag__verdict">按标题</span>
        </li>
        <li v-if="separators.length === 0 && autoSplits.length === 0" class="is-info">
          <span class="diag__line">—</span>
          <span>没有分页符，整份文档只有一页</span>
        </li>
      </ul>
    </section>

    <section>
      <h3>
        <span>编译诊断</span>
        <span>{{ diagnostics.length }}</span>
      </h3>
      <ul>
        <li v-for="(item, index) in diagnostics" :key="index" :class="`is-${item.level}`">
          <span class="diag__line">
            {{ item.slide ? `P${item.slide}` : item.line ? `L${item.line}` : '—' }}
          </span>
          <span style="flex: 1">{{ item.message }}</span>
          <button v-if="item.slide" class="link" type="button" @click="jump(item.slide)">
            定位
          </button>
        </li>
        <li v-if="diagnostics.length === 0" class="is-info">
          <span class="diag__line">—</span>
          <span>没有发现问题</span>
        </li>
      </ul>
    </section>

    <footer class="hint">
      错误 {{ counts.error }} · 警告 {{ counts.warning }} · 提示 {{ counts.info }}
    </footer>
  </div>
</template>
