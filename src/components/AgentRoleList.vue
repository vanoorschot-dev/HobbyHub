<template>
  <ul class="phone-roles">
    <template v-for="r in roles" :key="r.id">
      <li class="role-line" :class="r.state">
        <b>{{ r.name }}</b>
        <span class="role-status">{{ r.status }}</span>
      </li>
      <li v-if="r.id === SECRETARY_ID && held.length" class="held-row">
        <AgentHeldList :lines="held" />
      </li>
    </template>
  </ul>
</template>

<script setup>
// The phone's stand-in for the map and the flow: one line per role, on the
// desk and on the homepage card. The page that uses it decides when it shows
// (display) and its margin.
import { computed } from 'vue'
import AgentHeldList from './AgentHeldList.vue'
import { SECRETARY_ID, roleLines } from '../agent-desk/live'

const props = defineProps({
  map: { type: Object, required: true },
  waiting: { type: Number, default: 0 },
  // The Secretary's held lines (heldLines), drawn under her line as the flow
  // does on a wide screen; only the desk passes them, and only with the
  // owner feed.
  held: { type: Array, default: () => [] }
})

const roles = computed(() => roleLines(props.map, props.waiting))
</script>

<style scoped>
.phone-roles {
  padding: 0.25rem 1rem;
  list-style: none;
  background: var(--terminal-bg);
  border: 1px solid var(--line);
  border-radius: 12px;
}

.role-line {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 0;
  border-top: 1px solid var(--border);
  font-size: 0.75rem;
}

.role-line:first-child {
  border-top: 0;
}

.role-status {
  min-width: 0;
  text-align: right;
  color: var(--text-muted);
  overflow-wrap: anywhere;
}

.role-line.working .role-status {
  color: var(--accent-2);
}

.role-line.waiting .role-status,
.role-line.stale .role-status {
  color: var(--waiting);
}

/* belongs to the Secretary's line above it: no border between them */
.held-row {
  padding: 0 0 0.75rem 1rem;
}
</style>
