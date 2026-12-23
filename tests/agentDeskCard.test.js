import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import AgentDeskCard from '../src/components/AgentDeskCard.vue'
import { mockFeed } from '../src/agent-desk/mock'
import { deskState, resetDesk } from '../src/agent-desk/useAgentDesk'

// The homepage card renders on the server here (no browser in the tests); the
// shared feed is set by hand, as the stream would.

// Stand-in for vue-router's link: the whole card is one link to /agents.
const RouterLink = {
  props: ['to'],
  setup(props, { slots }) {
    return () => h('a', { href: props.to }, slots.default?.())
  }
}

async function render(feed) {
  deskState.feed.value = feed
  deskState.state.value = 'ok'
  const app = createSSRApp(AgentDeskCard)
  app.component('RouterLink', RouterLink)
  // Without the scoped-style attributes, so the tests read like the template.
  return (await renderToString(app)).replace(/ data-v-[0-9a-f]+/g, '')
}

const count = (html, text) => html.split(text).length - 1

// The flow row: from the row's start up to the phone list after it.
const flowRow = (html) => html.slice(html.indexOf('class="flow-row'), html.indexOf('class="phone-roles'))

// The role cards in the flow row: name and state class, in any class order.
function roleCards(html) {
  return [...flowRow(html).matchAll(/<li class="([^"]+)"><div class="role-head"><b>([^<]+)<\/b>/g)].map((m) => ({
    name: m[2],
    state: m[1].split(' ').find((c) => c !== 'role')
  }))
}

const roleState = (html, name) => roleCards(html).find((c) => c.name === name)?.state

function withWorker(feed, changes) {
  const agents = feed.map.agents.map((a) => (a.id === 'worker' ? { ...a, ...changes } : a))
  return { ...feed, map: { ...feed.map, agents } }
}

beforeEach(resetDesk)

describe('the homepage card', () => {
  it('stays hidden until a feed has loaded', async () => {
    const app = createSSRApp(AgentDeskCard)
    app.component('RouterLink', RouterLink)
    expect(await renderToString(app)).not.toContain('Agent desk')
  })

  it('keeps the title, tagline, status, latest line and the way to the dashboard', async () => {
    const feed = mockFeed('public')
    const html = await render(feed)
    expect(html).toContain('<h2>Agent desk</h2>')
    expect(html).toContain('my home server, working')
    expect(html).toContain('class="status-pill working"')
    expect(html).toContain(feed.status.text)
    expect(html).toContain(feed.latest.text)
    expect(html).toContain('Open dashboard →')
  })

  it('draws no held lines: the card is one link, with nothing else to click', async () => {
    const feed = mockFeed('owner')
    expect(feed.held.length).toBeGreaterThan(0)
    const html = await render(feed)
    expect(html).not.toContain('class="held')
    expect(html).not.toContain(feed.held[0].text)
  })

  it('draws the flow: one card per role, in the order of the feed', async () => {
    const html = await render(mockFeed('public'))
    expect(roleCards(html).map((c) => c.name)).toEqual(['Sebastiaan', 'Secretary', 'Worker', 'Reviewer', 'Security', 'Builder'])
    expect(html).toContain('class="flow-row compact card-flow"')
    expect(roleState(html, 'Sebastiaan')).toBe('waiting')
    expect(roleState(html, 'Worker')).toBe('working')
  })

  it('has the phone list too, one line per role, with the full status', async () => {
    const feed = mockFeed('public', 'quiet')
    const html = await render(feed)
    expect(html).toContain('class="phone-roles card-roles"')
    expect(count(html, ' role-line"')).toBe(feed.map.agents.length)
    expect(html).toContain('No news')
  })

  it('still draws the flow from an older feed without map.flow', async () => {
    const feed = mockFeed('public')
    const { flow: _flow, ...map } = feed.map
    const html = await render({ ...feed, map })
    expect(roleCards(html).map((c) => c.name)).toEqual(['Sebastiaan', 'Secretary', 'Worker', 'Reviewer', 'Security', 'Builder'])
  })

  it('follows a new feed from the stream: a role card changes its state', async () => {
    const feed = mockFeed('public')
    expect(roleState(await render(feed), 'Worker')).toBe('working')

    const html = await render(withWorker(feed, { state: 'idle', status: 'idle 3 min' }))
    expect(roleState(html, 'Worker')).toBe('idle')
    expect(html).toContain('idle 3 min')
  })

  it('shows no tiles and no usage numbers, whatever the feed sends', async () => {
    const owner = mockFeed('owner')
    const usage = {
      ...owner.usage,
      days: [{ date: '2026-12-01', tokens: 7654321 }],
      sessions: 4321,
      tokens: 9876543,
      limits: { fiveHour: { usedPct: 87, resetsAt: owner.generatedAt }, sevenDay: null, asOf: owner.generatedAt }
    }
    const html = await render({ ...owner, usage, stats: { ...owner.stats, tasksDone7d: 6543, prsMerged7d: 5432, uptime30d: 98.7 } })
    for (const gone of ['7654321', '7,654,321', '4321', '9876543', '87%', '6543', '5432', '98.7', 'tasks done', 'PRs merged', 'uptime', 'tokens', 'limit']) {
      expect(html, gone).not.toContain(gone)
    }
  })

  it('is one link to the desk, with nothing else to click inside it', async () => {
    const html = await render(mockFeed('public'))
    expect(count(html, '<a ')).toBe(1)
    expect(html).toContain('<a href="/agents"')
    expect(html).not.toContain('<button')
  })
})

describe('the card’s layout', () => {
  const card = readFileSync(new URL('../src/components/AgentDeskCard.vue', import.meta.url), 'utf8')

  it('never reads the usage part of the feed', () => {
    expect(card).not.toMatch(/\.usage\b/)
  })

  it('swaps the flow for the phone list up to 760 px, as the desk does', () => {
    const phone = card.slice(card.indexOf('@media (max-width: 760px)'))
    expect(phone).toMatch(/\.card-flow \{\s*display: none/)
    expect(phone).toMatch(/\.card-roles \{\s*display: block/)
  })
})
