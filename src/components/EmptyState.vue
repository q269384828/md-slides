<script setup lang="ts">
const emit = defineEmits<{
  (event: 'open'): void
  (event: 'sample'): void
}>()
</script>

<template>
  <div class="empty">
    <div class="empty__mark">◈</div>
    <h1>把 Markdown 变成幻灯片</h1>
    <p>
      拖入一个 <code>.md</code> 文件（可选一份 <code>deck.config.json</code>），
      浏览器里直接编译、预览、演示。文件不会上传到任何服务器。
    </p>

    <div class="empty__actions">
      <button type="button" class="btn btn--primary" @click="emit('open')">选择文件</button>
      <button type="button" class="btn" @click="emit('sample')">先看示例</button>
    </div>

    <div class="empty__hints">
      <code>--- 分页</code>
      <code>&lt;!-- layout: center --&gt;</code>
      <code>::right:: 分栏</code>
      <code>::: notes 备注</code>
      <code>headingDivider: 2</code>
    </div>
  </div>
</template>
