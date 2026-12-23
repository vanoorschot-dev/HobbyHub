<template>
  <div class="desk">
    <header class="desk-top">
      <div class="top-line">
        <router-link to="/" class="back">← sebaslive</router-link>
        <div v-if="feed" class="pills">
          <span class="live-pill" :class="{ live: pill.live }">
            <span class="status-dot" aria-hidden="true"></span>{{ pill.text }}
          </span>
          <!-- Not a router-link: another container serves the docs. The owner's /docs/ is the private
               system docs, only on ops.sebaslive.xyz; the public address is absolute, because this
               page is also served there. -->
          <a :href="owner ? '/docs/' : 'https://sebaslive.xyz/docs/'" class="docs-button">
            <span class="material-symbols-outlined" aria-hidden="true">menu_book</span>System docs
          </a>
          <span v-if="owner" class="owner-pill">
            <span class="material-symbols-outlined" aria-hidden="true">lock</span>Sebastiaan · via Cloudflare Access
          </span>
        </div>
      </div>
      <div v-if="limits" class="limits" role="group" aria-label="Plan limits">
        <div v-for="b in limits.bars" :key="b.key" class="limit" :class="b.level">
          <span class="limit-name">{{ b.label }}</span>
          <span class="limit-track" aria-hidden="true"><span class="limit-fill" :style="{ width: b.pct + '%' }"></span></span>
          <b class="limit-pct">{{ b.pct }}%</b>
          <span class="limit-reset">resets {{ dayClock(b.resetsAt) }}</span>
        </div>
        <span v-if="limits.asOf" class="as-of">as of {{ dayClock(limits.asOf) }}</span>
      </div>
    </header>

    <h1 class="title">Agent desk<span v-if="owner" class="your-view"> · your view</span></h1>

    <!-- Before the feed arrives, or when it can't be reached -->
    <section v-if="!feed" class="panel terminal-panel">
      <h2 class="legend">STATUS</h2>
      <p><span class="glyph">$</span> curl {{ FEED_URL }}</p>
      <p v-if="state === 'error'" class="muted">
        <span class="glyph">&gt;</span> The agent desk is offline right now. Try again in a minute.
      </p>
      <p v-else class="muted"><span class="glyph">&gt;</span> loading<span class="cursor" aria-hidden="true"></span></p>
    </section>

    <template v-else>
      <section class="health" aria-label="Server">
        <div v-for="h in feed.health" :key="h.name" class="health-card">
          <div class="health-name">
            <span class="dot" :class="{ bad: !h.ok }" aria-hidden="true"></span>
            <b>{{ h.name }}</b>
            <span class="sr-only">{{ h.ok ? 'ok' : 'problem' }}</span>
          </div>
          <span class="health-text">{{ h.text }}</span>
        </div>
      </section>

      <section v-if="owner && steps.length" class="next-steps" aria-labelledby="next-step-heading">
        <h2 id="next-step-heading">Your next step</h2>
        <div v-for="s in steps" :key="s.key" class="step" :class="s.kind">
          <div class="step-text">
            <div class="step-title">{{ s.title }}</div>
            <div class="step-meta">{{ stepMeta(s) }}</div>
          </div>
          <div v-if="s.button || s.look" class="step-actions">
            <a v-if="s.look" :href="s.look.url" class="step-action look" target="_blank" rel="noopener noreferrer">{{ s.look.label }}</a>
            <a v-if="s.button" :href="s.button.url" class="step-action" target="_blank" rel="noopener noreferrer">{{ s.button.label }}</a>
          </div>
        </div>
      </section>

      <section class="overview wide-only" aria-label="Overview">
        <AgentMap :map="feed.map" :waiting="feed.stats.waiting" :recent="feed.recent ?? []" />
      </section>
      <!-- On a phone the map is too wide: one line per role instead. -->
      <AgentRoleList :map="feed.map" :waiting="feed.stats.waiting" :held="held" aria-label="Overview" />

      <!-- Left out on a phone: the role list above says the same.
           No visible heading: the cards speak for themselves; the label names it for screen readers. -->
      <section class="block wide-only" aria-label="The flow">
        <AgentFlow :map="feed.map" :waiting="feed.stats.waiting" :held="held" />
      </section>

      <section class="stats" aria-label="Numbers">
        <div v-for="s in stats" :key="s.label" class="stat">
          <span class="stat-value" :class="{ 'is-waiting': s.waiting }">{{ s.value }}</span>
          <span class="stat-label">{{ s.label }}</span>
        </div>
      </section>

      <div class="split">
        <section class="panel terminal-panel activity">
          <h2 class="legend">ACTIVITY</h2>
          <p class="cmd"><span class="glyph">$</span> tail -f activity.log <span class="faint">· last 24 hours</span></p>
          <ul class="log">
            <li v-for="(e, i) in feed.activity" :key="i">
              <span class="glyph">&gt;</span>
              <time :datetime="e.at" class="faint">{{ clock(e.at) }}</time>
              <span class="who" :class="e.role">{{ e.who }}</span>
              <span class="what">{{ e.text }}</span>
            </li>
          </ul>
          <span class="cursor" aria-hidden="true"></span>
        </section>

        <section v-if="days" class="panel tokens">
          <h2 class="legend">TOKENS PER DAY</h2>
          <p class="scope">agent VM only · last {{ days.length }} days</p>
          <p class="muted small">Chats in the Claude app and sessions on the PC are not counted.</p>
          <div class="bars" role="img" :aria-label="`Tokens per day, highest ${fmt(maxTokens)}`">
            <span
              v-for="(d, i) in days"
              :key="d.date"
              class="bar"
              :class="{ today: i === days.length - 1 }"
              :style="{ height: Math.max(2, (d.tokens / maxTokens) * 100) + '%' }"
              :title="`${d.date}: ${fmt(d.tokens)} tokens`"
            ></span>
          </div>
          <div class="bar-axis faint"><span>{{ shortDate(days[0]?.date) }}</span><span>today</span></div>
        </section>
      </div>

      <p class="footnote">
        <template v-if="owner">Full feed, served only on ops.sebaslive.xyz behind Cloudflare Access.</template>
        <template v-else>Private repos, task content and server details are hidden on this public page.</template>
        Updated {{ ago(feed.generatedAt) }}.
      </p>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import AgentFlow from '../components/AgentFlow.vue'
import AgentMap from '../components/AgentMap.vue'
import AgentRoleList from '../components/AgentRoleList.vue'
import { limitLine } from '../agent-desk/limits'
import { heldLines, nextStepRows } from '../agent-desk/nextSteps'
import { useNow } from '../agent-desk/now'
import { FEED_URL, ago, clock, dayClock, livePill, percent, useAgentDesk } from '../agent-desk/useAgentDesk'

const { feed, state, connection } = useAgentDesk()

const owner = computed(() => feed.value?.viewer === 'owner')
const pill = computed(() => livePill(connection.value))
const now = useNow()
// The server decides: the public feed has no `usage` (so no limits line and no
// tokens panel are drawn); only the owner feed sends it.
const usage = computed(() => feed.value?.usage ?? null)
// Checked again every minute, so a limit past its reset goes without a new feed.
const limits = computed(() => (usage.value ? limitLine(usage.value.limits, now.value) : null))
const steps = computed(() => nextStepRows(feed.value.waiting))
// The Secretary's held lines, for the owner only: the public feed sends `[]`,
// and should it ever send lines, they are still not drawn.
const held = computed(() => (owner.value ? heldLines(feed.value.held) : []))
// null leaves the tokens panel out.
const days = computed(() => (usage.value ? (usage.value.days ?? []) : null))

const stats = computed(() => {
  const s = feed.value.stats
  return [
    { value: s.tasksDone7d, label: 'tasks done · 7 days' },
    { value: s.prsMerged7d, label: 'PRs merged · 7 days' },
    { value: s.waiting, label: 'waiting on Sebastiaan', waiting: s.waiting > 0 },
    { value: s.roles, label: 'agent roles' },
    { value: percent(s.uptime30d), label: 'uptime · 30 days' }
  ]
})

const maxTokens = computed(() => Math.max(1, ...(days.value ?? []).map((d) => d.tokens)))

function stepMeta(step) {
  return [step.meta, step.at && ago(step.at)].filter(Boolean).join(' · ')
}

function fmt(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`
  if (n >= 1_000) return `${Math.round(n / 1_000)} k`
  return String(n)
}

function shortDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
</script>

<style scoped>
.desk {
  max-width: 1172px;
  margin: 0 auto;
  padding: 0 1.5rem 3rem;
}

/* stays at the top while scrolling; covers the page's side padding too */
.desk-top {
  position: sticky;
  top: 0;
  z-index: 5;
  margin: 0 -1.5rem;
  padding: 1rem 1.5rem 0.75rem;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}

.top-line {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
}

.back {
  color: var(--text-strong);
  font-weight: 700;
  text-decoration: none;
}

.back:hover {
  color: var(--accent);
}

.pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.live-pill,
.owner-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  font-size: 0.72rem;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-subtle);
}

.live .status-dot {
  background: var(--accent);
  animation: pulse 2s ease-in-out infinite;
}

/* grey while the stream is down, green and pulsing while it delivers */
.live-pill {
  color: var(--text-muted);
  border: 1px solid var(--border);
  letter-spacing: 1px;
}

.live-pill.live {
  color: var(--accent-3);
  border-color: var(--line);
  font-weight: 700;
}

.owner-pill {
  color: #fde68a;
  background: #2a2210;
  border: 1px solid var(--waiting-line);
}

.owner-pill .material-symbols-outlined,
.docs-button .material-symbols-outlined {
  font-size: 0.9rem;
}

.docs-button {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.8rem;
  border: 1px solid var(--accent);
  border-radius: 6px;
  color: var(--accent-3);
  font-size: 0.72rem;
  font-weight: 700;
  text-decoration: none;
}

.docs-button:hover,
.docs-button:focus-visible {
  background: var(--accent);
  color: var(--terminal-bg);
}

/* large enough to tap */
@media (pointer: coarse) {
  .docs-button {
    min-height: 44px;
  }
}

/* plan limits: green, amber from 80 % */
.limits {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  margin-top: 0.75rem;
  font-size: 0.7rem;
}

.limit {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.limit-name,
.limit-reset,
.as-of {
  white-space: nowrap;
}

.limit-track {
  flex: 1 1 40px;
  min-width: 24px;
  height: 6px;
  background: var(--terminal-bg);
  border: 1px solid var(--border);
  border-radius: 4px;
  overflow: hidden;
}

.limit-fill {
  display: block;
  height: 100%;
  background: var(--accent);
}

.limit-pct {
  color: var(--text-strong);
}

.limit.high .limit-fill {
  background: var(--waiting);
}

.limit.high .limit-pct {
  color: var(--waiting);
}

.limit-reset,
.as-of {
  color: var(--text-muted);
}

.title {
  padding: 1.75rem 0 1.25rem;
  font-size: 2rem;
  color: var(--text-heading);
  letter-spacing: -0.02em;
}

.your-view {
  font-size: 0.9rem;
  font-weight: 400;
  color: var(--waiting);
  letter-spacing: 0;
}

.glyph {
  color: var(--accent);
  font-weight: 700;
}

.muted {
  color: var(--text-muted);
}

.faint {
  color: var(--text-subtle);
}

.small {
  font-size: 0.7rem;
}

.cursor {
  display: inline-block;
  width: 0.55em;
  height: 1em;
  margin-left: 0.15em;
  background: var(--accent);
  vertical-align: text-bottom;
  animation: blink 1s step-start infinite;
}

/* panels with their name on the border, like SecretShare's fields */
.panel {
  position: relative;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 1.5rem 1.25rem 1.1rem;
  background: var(--surface);
}

.terminal-panel {
  background: var(--terminal-bg);
  font-size: 0.75rem;
  line-height: 1.6;
}

.legend {
  position: absolute;
  top: -9px;
  left: 16px;
  padding: 0 8px;
  background: var(--bg);
  border-left: 1px solid var(--line);
  border-right: 1px solid var(--line);
  font-size: 0.62rem;
  font-weight: 400;
  line-height: 16px;
  letter-spacing: 3px;
  color: var(--accent-3);
}

.block {
  margin-top: 1.25rem;
}

/* server: small blocks on one line */
.health {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.health-card {
  flex: 1 1 8.5rem;
  min-width: 0;
  padding: 0.55rem 0.7rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.health-name {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.7rem;
}

.health-name b {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.health-text {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.62rem;
  color: var(--text-muted);
  overflow-wrap: anywhere;
}

.dot {
  flex: 0 0 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 6px var(--accent);
}

.dot.bad {
  background: #f87171;
  box-shadow: 0 0 6px #f87171;
}

/* your next step (owner view only) */
.next-steps {
  margin-top: 1.25rem;
  padding: 1rem 1.25rem 0.25rem;
  background: var(--waiting-bg);
  border: 1px solid var(--waiting-line);
  border-radius: 12px;
}

.next-steps h2 {
  margin-bottom: 0.5rem;
  font-size: 0.85rem;
  color: #fde68a;
}

.step {
  display: flex;
  gap: 0.9rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 0;
  border-top: 1px dashed #3d3112;
}

.step-text {
  min-width: 0;
}

.step-title {
  font-size: 0.82rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.step-meta {
  margin-top: 0.25rem;
  font-size: 0.68rem;
  line-height: 1.5;
  color: #b6a77a;
  overflow-wrap: anywhere;
}

/* the step's own button, with "Look first" before it when there is a picture */
.step-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
}

.step-action {
  flex: 0 0 6.5rem;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--waiting);
  border-radius: 6px;
  color: var(--waiting);
  font-size: 0.75rem;
  font-weight: 700;
  text-decoration: none;
}

.step-action:hover,
.step-action:focus-visible {
  background: #2a2210;
}

/* looking is not the step itself: quieter than the step's own button */
.step-action.look {
  border-color: var(--waiting-line);
}

/* a card to drag is a suggestion: it doesn't count as waiting */
.step.drag .step-title {
  font-weight: 400;
}

.step.drag .step-action {
  border-color: var(--waiting-line);
}

/* the overview: the map on a wide screen, a list of roles on a phone */
.overview {
  margin-top: 1.25rem;
}

.phone-roles {
  display: none;
  margin-top: 1.25rem;
}

/* stat tiles */
.stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1rem 1.1rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
}

.stat-value {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--text-strong);
}

.stat-value.is-waiting {
  color: var(--waiting);
}

.stat-label {
  font-size: 0.68rem;
  color: var(--text-muted);
}

/* activity + tokens, side by side */
.split {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 2.25rem;
}

.activity {
  flex: 2 1 340px;
  min-width: 0;
}

.tokens {
  flex: 1 1 300px;
  min-width: 0;
}

.cmd {
  color: var(--text-strong);
}

.log {
  list-style: none;
  margin: 0.5rem 0 0.6rem;
}

.log li {
  display: flex;
  gap: 0.9rem;
  padding: 0.45rem 0;
  border-bottom: 1px dashed #18212d;
}

.log time {
  flex: 0 0 3rem;
}

.log .who {
  flex: 0 0 6.5rem;
}

.log .what {
  min-width: 0;
  color: #c9d4de;
}

.who.me {
  color: var(--waiting);
}

.who.pa {
  color: var(--accent);
}

.who.assistant {
  color: var(--accent-2);
}

.who.reviewer,
.who.builder {
  color: var(--accent-3);
}

.who.server {
  color: var(--text-muted);
}

.scope {
  font-size: 0.75rem;
  color: var(--text-strong);
}

.tokens .small {
  margin-top: 0.35rem;
  line-height: 1.5;
}

.bars {
  display: flex;
  align-items: flex-end;
  gap: 5px;
  height: 120px;
  margin-top: 1.1rem;
  border-bottom: 1px solid var(--border);
}

.bar {
  flex: 1;
  background: var(--line);
  border-radius: 3px 3px 0 0;
}

.bar.today {
  background: var(--accent);
}

.bar-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 0.35rem;
  font-size: 0.62rem;
}

.footnote {
  margin-top: 2.5rem;
  font-size: 0.68rem;
  color: var(--text-subtle);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

@keyframes pulse {
  50% {
    opacity: 0.35;
  }
}

/* phone */
@media (max-width: 760px) {
  .wide-only,
  .owner-pill,
  .limit-reset {
    display: none;
  }

  .phone-roles {
    display: block;
  }

  .health,
  .stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .limits {
    gap: 1rem;
  }

  .log li {
    flex-wrap: wrap;
    gap: 0.25rem 0.75rem;
  }

  .log .what {
    flex-basis: 100%;
    padding-left: 1.4rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cursor,
  .live .status-dot {
    animation: none;
  }
}
</style>
