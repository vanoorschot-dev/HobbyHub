import { describe, expect, it } from 'vitest'
import { LIMIT_WARN_PCT, limitLevel, limitLine } from '../src/agent-desk/limits'
import { displayName, flowCards, liveState, roleLines, workerRepoName } from '../src/agent-desk/live'
import { mockFeed } from '../src/agent-desk/mock'
import { heldLines, lookFirstLink, nextStepRows, safeLink } from '../src/agent-desk/nextSteps'

describe('liveState', () => {
  it('keeps the states the page knows', () => {
    for (const state of ['working', 'idle', 'stale', 'empty']) expect(liveState({ state })).toBe(state)
  })
  it('shows waiting only when something waits', () => {
    expect(liveState({ state: 'waiting' }, 2)).toBe('waiting')
    expect(liveState({ state: 'waiting' }, 0)).toBe('idle')
  })
  it('draws an unknown or missing agent as idle', () => {
    expect(liveState({ state: 'dancing' })).toBe('idle')
    expect(liveState(undefined)).toBe('idle')
  })
})

describe('displayName', () => {
  it('uses the page names for the Secretary and the security officer, and leaves other names alone', () => {
    expect(displayName({ id: 'assistant', name: 'Assistant' })).toBe('Secretary')
    expect(displayName({ id: 'security-officer', name: 'Security officer' })).toBe('Security')
    expect(displayName({ id: 'pa', name: 'PA' })).toBe('PA')
  })
})

describe('flowCards', () => {
  it('shows the roles in the order of the feed’s flow, the security officer included', () => {
    const cards = flowCards(mockFeed().map, 3)
    expect(cards.map((c) => c.name)).toEqual(['Sebastiaan', 'Secretary', 'Worker', 'Reviewer', 'Security', 'Builder'])
  })

  it('shows a new role from the feed by itself', () => {
    const map = { flow: ['me', 'tester'], agents: [{ id: 'tester', name: 'Tester', note: 'subagent', state: 'working', status: 'testing' }] }
    const [, tester] = flowCards(map)
    expect(tester).toMatchObject({ name: 'Tester', where: 'subagent', state: 'working', doing: 'testing', fedIn: true })
  })

  it('uses its own list for an older feed without a flow, and skips ids nobody knows', () => {
    const { flow: _flow, ...older } = mockFeed().map
    expect(flowCards(older).map((c) => c.id)).toEqual(['me', 'assistant', 'worker', 'reviewer', 'security-officer', 'builder'])
    expect(flowCards({ flow: ['me', 'ghost'], agents: [] }).map((c) => c.id)).toEqual(['me'])
  })

  it('labels each state and feeds the connector into working roles', () => {
    const byId = Object.fromEntries(flowCards(mockFeed().map, 3).map((c) => [c.id, c]))
    expect(byId.me).toMatchObject({ state: 'waiting', label: 'WAITING', fedIn: false, doing: '3 waiting' })
    expect(byId.assistant).toMatchObject({ state: 'working', label: 'WORKING', fedIn: true })
    expect(byId.builder).toMatchObject({ state: 'idle', label: 'IDLE', fedIn: false })
  })

  it('shows a stale role, the full status sentence and nothing waiting in the quiet scene', () => {
    const quiet = mockFeed('public', 'quiet')
    const byId = Object.fromEntries(flowCards(quiet.map, quiet.stats.waiting).map((c) => [c.id, c]))
    expect(byId.me.state).toBe('idle')
    expect(byId.reviewer).toMatchObject({ state: 'stale', label: 'STALE?', fedIn: false, doing: 'No sign of life for 24 min' })
    expect(byId.assistant.doing).toBe('No news')
    expect(byId.builder.fedIn).toBe(true)
  })

  it('shows a role missing from the feed as idle', () => {
    const [me, secretary] = flowCards({ agents: [] })
    expect(me).toMatchObject({ state: 'idle', doing: 'idle', since: null })
    expect(secretary.fedIn).toBe(false)
  })
})

describe('roleLines', () => {
  it('lists the flow first, then the other agents, one line each', () => {
    const feed = mockFeed()
    const lines = roleLines(feed.map, feed.stats.waiting)
    expect(lines.map((l) => l.name)).toEqual(['Sebastiaan', 'Secretary', 'Worker', 'Reviewer', 'Security', 'Builder', 'PA'])
    expect(lines.find((l) => l.id === 'pa')).toMatchObject({ state: 'idle', status: 'idle 8 min' })
    expect(lines.find((l) => l.id === 'me')).toMatchObject({ state: 'waiting', status: '3 waiting' })
  })
})

describe('workerRepoName', () => {
  it('reads the repo from the worker’s last event', () => {
    expect(workerRepoName(mockFeed().recent)).toBe('HobbyHub')
  })
  it('uses the newest worker event whatever order they arrive in', () => {
    const recent = [
      { at: '2026-12-18T07:00:00Z', who: 'worker', text: 'started working in Resume' },
      { at: '2026-12-18T07:05:00Z', who: 'worker', text: 'started working in HobbyHub' }
    ]
    expect(workerRepoName(recent)).toBe('HobbyHub')
  })
  it('gives null when the last worker event is not a start, or the list is missing or broken', () => {
    expect(workerRepoName([{ at: '2026-12-18T07:00:00Z', who: 'worker', text: 'finished in HobbyHub' }])).toBeNull()
    expect(workerRepoName([{ at: 'never', who: 'worker', text: 'started working in HobbyHub' }])).toBeNull()
    expect(workerRepoName([])).toBeNull()
    expect(workerRepoName(undefined)).toBeNull()
  })
})

describe('limits', () => {
  const NOW = Date.parse('2026-12-21T12:00:00Z')
  const later = '2026-12-21T14:00:00Z'
  const earlier = '2026-12-21T11:00:00Z'

  it('turns amber from 80 %, judged on the shown value', () => {
    expect(LIMIT_WARN_PCT).toBe(80)
    expect(limitLevel(79.4)).toBe('ok')
    expect(limitLevel(79.5)).toBe('high')
    expect(limitLevel(80)).toBe('high')
    expect(limitLevel(100)).toBe('high')
  })

  it('makes two labelled bars and the time of the numbers', () => {
    const line = limitLine({ fiveHour: { usedPct: 84, resetsAt: later }, sevenDay: { usedPct: 41.5, resetsAt: later }, asOf: 'A' }, NOW)
    expect(line.asOf).toBe('A')
    expect(line.bars[0]).toEqual({ key: 'fiveHour', label: '5 hours', pct: 84, level: 'high', resetsAt: later })
    expect(line.bars[1]).toMatchObject({ key: 'sevenDay', label: 'week', pct: 42, level: 'ok' })
  })

  it('draws nothing without limits in the feed', () => {
    expect(limitLine(undefined, NOW)).toBeNull()
    expect(limitLine(null, NOW)).toBeNull()
  })

  it('leaves out an unknown bar, and the whole line when both are unknown', () => {
    expect(limitLine({ fiveHour: null, sevenDay: { usedPct: 10, resetsAt: later } }, NOW).bars.map((b) => b.key)).toEqual(['sevenDay'])
    expect(limitLine({ fiveHour: { usedPct: 'lots', resetsAt: later }, sevenDay: null }, NOW)).toBeNull()
    expect(limitLine({ fiveHour: null, sevenDay: null, asOf: null }, NOW)).toBeNull()
  })

  it('counts a limit past its reset time, or without one, as unknown', () => {
    expect(limitLine({ fiveHour: { usedPct: 50, resetsAt: earlier }, sevenDay: { usedPct: 10, resetsAt: later } }, NOW).bars.map((b) => b.key)).toEqual(['sevenDay'])
    expect(limitLine({ fiveHour: { usedPct: 50, resetsAt: earlier }, sevenDay: { usedPct: 10 } }, NOW)).toBeNull()
  })

  it('keeps a bar inside its track', () => {
    expect(limitLine({ fiveHour: { usedPct: 130, resetsAt: later } }, NOW).bars[0].pct).toBe(100)
    expect(limitLine({ fiveHour: { usedPct: -5, resetsAt: later } }, NOW).bars[0].pct).toBe(0)
  })
})

describe('next steps', () => {
  it('follows the team’s GitHub links, exactly as written', () => {
    for (const url of [
      'https://github.com/vanoorschot-dev/HobbyHub/pull/901',
      'https://github.com/vanoorschot-dev/assistant/compare/master...vanoorschot-assistant:assistant:example-branch?quick_pull=1&title=Example+task+A&body=Closes+%23901',
      'https://github.com/orgs/vanoorschot-dev/projects/1',
      'https://github.com/vanoorschot-dev/webserver/blob/main/docs/runbook.md#step-9',
      'https://github.com/SebastiaanvanOorschot/HobbyHub/issues/901#issuecomment-1'
    ]) {
      expect(safeLink(url)).toBe(url)
    }
  })

  it('follows nothing else', () => {
    for (const url of [
      null,
      undefined,
      '',
      'not a link',
      '/agents',
      'javascript:alert(1)',
      'http://github.com/vanoorschot-dev/x',
      'https://evil.example/',
      'https://github.com.evil.example/',
      'https://github.com@evil.example/',
      'https://user:pw@github.com/vanoorschot-dev/x',
      'https://github.com/someoneelse/x',
      'https://github.com/orgs/someoneelse/projects/1',
      'https://github.com:8443/vanoorschot-dev/x',
      'https://www.github.com/vanoorschot-dev/x',
      'https://github.com/vanoorschot-dev/../someoneelse/x',
      'https://github.com/'
    ]) {
      expect(safeLink(url), String(url)).toBeNull()
    }
  })

  it('makes one row per item, with a button only for a safe link', () => {
    const rows = nextStepRows([
      { kind: 'merge', title: 'Merge PR HobbyHub#901', meta: 'm', at: 'T', url: 'https://github.com/vanoorschot-dev/x', action: 'Merge' },
      { kind: 'install', title: 'Desktop session: install', meta: 'no runbook', at: 'T', url: null, action: null },
      { kind: 'answer', title: 'Answer', meta: 'm', at: 'T', url: 'javascript:alert(1)', action: 'Answer' }
    ])
    expect(rows.map((r) => r.button)).toEqual([{ url: 'https://github.com/vanoorschot-dev/x', label: 'Merge' }, null, null])
    expect(rows.map((r) => r.kind)).toEqual(['merge', 'install', 'answer'])
  })

  const LOOK = 'https://github.com/vanoorschot-dev/HobbyHub/actions/runs/123456/artifacts/7890'

  it('takes a "Look first" picture only as a HobbyHub run artifact, exactly in that form', () => {
    expect(lookFirstLink(LOOK)).toBe(LOOK)
    for (const url of [
      null,
      undefined,
      '',
      'https://github.com/vanoorschot-dev/agent-desk/actions/runs/123456/artifacts/7890',
      'https://github.com/vanoorschot-dev/hobbyhub/actions/runs/123456/artifacts/7890',
      'https://github.com/someoneelse/HobbyHub/actions/runs/123456/artifacts/7890',
      `${LOOK}?download=1`,
      `${LOOK}#top`,
      `${LOOK}/`,
      'https://github.com/vanoorschot-dev/HobbyHub/actions/runs/123456/artifacts/../../../../someoneelse/x',
      'https://github.com/vanoorschot-dev/HobbyHub/actions/runs/123456/../artifacts/7890',
      'https://github.com/vanoorschot-dev/HobbyHub/actions/runs/123456/artifacts/%2e%2e',
      'https://github.com/vanoorschot-dev/HobbyHub/pull/901',
      LOOK.replace('https:', 'http:'),
      LOOK.replace('github.com', 'github.com.evil.example'),
      LOOK.replace('github.com', 'user@github.com'),
      ` ${LOOK}`,
      `${LOOK} and more`,
      'javascript:alert(1)'
    ]) {
      expect(lookFirstLink(url), String(url)).toBeNull()
    }
  })

  it('gives a row its "Look first" button only for a good picture link', () => {
    const step = { kind: 'step', title: 'Merge it', meta: 'm', at: 'T', url: 'https://github.com/vanoorschot-dev/HobbyHub/pull/901', action: 'Open' }
    const rows = nextStepRows([{ ...step, lookFirst: LOOK }, { ...step, lookFirst: `${LOOK}?x=1` }, step])
    expect(rows.map((r) => r.look)).toEqual([{ url: LOOK, label: 'Look first' }, null, null])
    expect(rows.map((r) => r.button.label)).toEqual(['Open', 'Open', 'Open'])
  })

  it('handles a missing list, rows without a title and unknown kinds', () => {
    expect(nextStepRows(undefined)).toEqual([])
    const url = 'https://github.com/vanoorschot-dev/x'
    const rows = nextStepRows([null, { kind: 'merge' }, { kind: 'dance', title: 'T', url }])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'other', meta: '', at: null, button: { url, label: 'Open' } })
  })
})

describe('held lines', () => {
  const AT = '2026-01-05T10:00:00Z'

  it('keeps text and time, and a link only when it is safe', () => {
    const good = 'https://github.com/vanoorschot-dev/HobbyHub/issues/952'
    const lines = heldLines([
      { text: 'open the pull request for HobbyHub#952: blocked by HobbyHub#950', at: AT, url: good },
      { text: 'no link', at: AT, url: null },
      { text: 'foreign host', at: AT, url: 'https://evil.example/vanoorschot-dev/x' },
      { text: 'script', at: AT, url: 'javascript:alert(1)' }
    ])
    expect(lines.map((l) => l.url)).toEqual([good, null, null, null])
    expect(lines[0]).toMatchObject({ text: 'open the pull request for HobbyHub#952: blocked by HobbyHub#950', at: AT })
  })

  it('handles a missing list, lines without text and unreadable times', () => {
    expect(heldLines(undefined)).toEqual([])
    expect(heldLines(null)).toEqual([])
    const lines = heldLines([null, { at: AT }, { text: 'no time' }, { text: 'bad time', at: 'soon' }])
    expect(lines.map((l) => [l.text, l.at, l.url])).toEqual([
      ['no time', null, null],
      ['bad time', null, null]
    ])
  })
})
