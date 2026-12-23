<template>
  <div class="held">
    <span class="held-label" aria-hidden="true">ON HOLD</span>
    <ul aria-label="On hold: steps that would be yours but have to wait">
      <li v-for="h in lines" :key="h.key" class="held-line">
        <a v-if="h.url" :href="h.url" class="held-text" target="_blank" rel="noopener noreferrer">{{ h.text }}</a>
        <span v-else class="held-text">{{ h.text }}</span>
        <time v-if="h.at" :datetime="h.at" class="held-wait">{{ ago(h.at) }}</time>
      </li>
    </ul>
  </div>
</template>

<script setup>
// The Secretary's held lines, under her card in the flow and under her line
// in the phone list. It draws what it gets: the page passes lines only with
// the owner feed (see heldLines in nextSteps.js for the link rule).
import { ago } from '../agent-desk/useAgentDesk'

defineProps({
  lines: { type: Array, required: true }
})
</script>

<style scoped>
/* waiting, not Sebastiaan's step: quiet, no amber */
.held {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding-top: 0.45rem;
  border-top: 1px dashed var(--border);
}

.held-label {
  font-size: 0.58rem;
  letter-spacing: 2px;
  color: var(--text-subtle);
}

.held ul {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  list-style: none;
}

.held-line {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.66rem;
  line-height: 1.4;
}

.held-text {
  color: var(--text-muted);
  overflow-wrap: anywhere;
}

a.held-text {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}

a.held-text:hover,
a.held-text:focus-visible {
  color: var(--accent-3);
}

/* small text, but large enough to tap; unchanged with a mouse */
@media (pointer: coarse) {
  a.held-text {
    display: flex;
    align-items: center;
    min-height: 44px;
  }
}

.held-wait {
  font-size: 0.6rem;
  color: var(--text-subtle);
}
</style>
