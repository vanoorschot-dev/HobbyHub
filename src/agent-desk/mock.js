// Sample feed for development only (see useAgentDesk.js). It follows the feed
// format in docs/agent-desk-feed.md, with only the fields the desk uses. In
// dev, on /agents:
// - ?viewer=owner: the full feed on ops.sebaslive.xyz (next steps, held
//   lines, usage and limits);
// - ?scene=quiet: the other states (nothing waiting, a stale reviewer, the
//   builder testing, a Secretary with no news, both plan limits unknown, no
//   recent events);
// - ?live=0: the grey "reconnecting" pill.

const MIN = 60_000

const FLOW = ['me', 'assistant', 'worker', 'reviewer', 'security-officer', 'builder']

// Who does what in each scene; together they show every state.
function sceneAgents(scene, at) {
  if (scene === 'quiet') {
    return {
      waiting: 0,
      agents: [
        { id: 'pa', name: 'PA', note: 'Claude app', side: 'left', state: 'idle', since: at(300), status: 'idle 5 h', star: true },
        { id: 'reviewer', name: 'Reviewer', note: 'subagent', side: 'left', state: 'stale', since: at(4), status: 'No sign of life for 24 min' },
        { id: 'security-officer', name: 'Security officer', note: 'subagent', side: 'left', state: 'idle', since: null, status: 'No news' },
        { id: 'me', name: 'Sebastiaan', side: 'left', state: 'waiting', since: null, status: '0 waiting' },
        { id: 'assistant', name: 'Assistant', note: 'agent VM', side: 'right', state: 'idle', since: null, status: 'No news', star: true },
        { id: 'builder', name: 'Builder', note: 'CI runner', side: 'right', state: 'working', since: at(1), status: 'testing' },
        { id: 'worker', name: 'Worker', note: 'subagent', side: 'right', state: 'idle', since: at(45), status: 'idle 45 min' }
      ],
      links: []
    }
  }
  return {
    waiting: 3,
    agents: [
      { id: 'pa', name: 'PA', note: 'Claude app', side: 'left', state: 'idle', since: at(8), status: 'idle 8 min', star: true },
      { id: 'reviewer', name: 'Reviewer', note: 'subagent', side: 'left', state: 'working', since: at(2), status: 'reviewing' },
      { id: 'security-officer', name: 'Security officer', note: 'subagent', side: 'left', state: 'idle', since: at(70), status: 'idle 1 h' },
      { id: 'me', name: 'Sebastiaan', side: 'left', state: 'waiting', since: at(12), status: '3 waiting' },
      { id: 'assistant', name: 'Assistant', note: 'agent VM', side: 'right', state: 'working', since: at(15), status: 'working', star: true },
      { id: 'builder', name: 'Builder', note: 'CI runner', side: 'right', state: 'idle', since: at(120), status: 'idle 2 h' },
      { id: 'worker', name: 'Worker', note: 'subagent', side: 'right', state: 'working', since: at(9), status: 'working' }
    ],
    links: [{ from: 'reviewer', to: 'assistant', kind: 'review' }]
  }
}

function sceneRecent(scene, at, priv) {
  if (scene === 'quiet') return []
  return [
    { at: at(2), who: 'reviewer', text: 'started reviewing in HobbyHub' },
    { at: at(9), who: 'worker', text: 'started working in HobbyHub' },
    { at: at(15), who: 'assistant', text: `started a session in ${priv('assistant', 'a private repo')}` },
    { at: at(15), who: 'doorbell', text: 'rang: work on GitHub' },
    { at: at(48), who: 'worker', text: `finished in ${priv('webserver', 'a private repo')}` }
  ]
}

// Sebastiaan's next steps, one of each kind; the step has a picture to look
// at first (a second button); the install has no runbook step, so no link
// and no button.
function sceneWaiting(scene, at) {
  if (scene === 'quiet') return []
  return [
    {
      kind: 'merge',
      title: 'Merge PR assistant#902 — Example task A',
      meta: 'review-gate green · check the verdicts on assistant#901 first',
      at: at(12),
      url: 'https://github.com/vanoorschot-dev/assistant/pulls',
      action: 'Merge'
    },
    {
      kind: 'step',
      title: 'Merge the page change HobbyHub#909',
      meta: 'step 1 of 2 in the hand-off on HobbyHub#908 — Example task F',
      at: at(30),
      url: 'https://github.com/vanoorschot-dev/HobbyHub/pull/909',
      action: 'Open',
      lookFirst: 'https://github.com/vanoorschot-dev/HobbyHub/actions/runs/900001/artifacts/900002'
    },
    {
      kind: 'answer',
      title: 'Answer link-pilot#903 — Example question?',
      meta: 'Example task B',
      at: at(120),
      url: 'https://github.com/vanoorschot-dev/link-pilot/issues',
      action: 'Answer'
    },
    {
      kind: 'install',
      title: 'Desktop session: install assistant#904 — Example task C',
      meta: 'no runbook step named in the hand-off',
      at: at(300),
      url: null,
      action: null
    },
    {
      kind: 'drag',
      title: 'Drag HobbyHub#905 to Ready — Example task D',
      meta: 'top of Backlog, nothing open blocks it',
      at: at(1500),
      url: 'https://github.com/orgs/vanoorschot-dev/projects/1',
      action: 'Board'
    }
  ]
}

// The Secretary's held lines: steps that would be Sebastiaan's but have to
// wait, longest waiting first; one has no link.
function sceneHeld(scene, at) {
  if (scene === 'quiet') return []
  return [
    {
      text: 'open the pull request for HobbyHub#952: blocked by HobbyHub#950',
      at: at(200),
      url: 'https://github.com/vanoorschot-dev/HobbyHub/issues/952'
    },
    {
      text: 'desktop session: install assistant#953: waits for assistant#904 to be installed first',
      at: at(90),
      url: null
    }
  ]
}

// Owner feed only: the public feed has no `limits` field at all.
function sceneLimits(scene, at) {
  if (scene === 'quiet') return { fiveHour: null, sevenDay: null, asOf: null }
  return {
    fiveHour: { usedPct: 84, resetsAt: at(-95) },
    sevenDay: { usedPct: 41.5, resetsAt: at(-3 * 24 * 60) },
    asOf: at(2)
  }
}

export function mockFeed(viewer = 'public', scene = 'busy') {
  const owner = viewer === 'owner'
  const now = Date.now()
  const at = (minAgo) => new Date(now - minAgo * MIN).toISOString()
  const priv = (real, hidden) => (owner ? real : hidden)
  const { waiting, agents, links } = sceneAgents(scene, at)

  const days = [22, 35, 18, 0, 41, 55, 30, 62, 48, 70, 38, 85, 92, 44].map((k, i) => ({
    date: new Date(now - (13 - i) * 24 * 60 * MIN).toISOString().slice(0, 10),
    tokens: k * 50_000
  }))

  return {
    version: 1,
    viewer,
    generatedAt: at(0),
    status: { state: 'working', text: priv('working on assistant#901', 'working on 1 task') },
    latest: { text: priv('reviewer approved assistant#902', 'reviewer approved PR #902 · private repo'), at: at(12) },
    stats: { tasksDone7d: 14, prsMerged7d: 9, waiting, roles: FLOW.length - 1, uptime30d: 99.9 },

    waiting: owner ? sceneWaiting(scene, at) : [],
    held: owner ? sceneHeld(scene, at) : [],

    map: {
      pillar: { roles: FLOW.length - 1, sessions: 3, working: agents.filter((a) => a.state === 'working').length },
      agents,
      flow: FLOW,
      groups: [
        {
          side: 'left',
          label: 'PUBLIC REPOS',
          repos: [
            {
              name: 'HobbyHub',
              agent: 'pa',
              tasks: [
                { text: 'Example task D, with a…', status: 'in review', state: 'idle' },
                { text: 'Example task E', status: 'draft', state: 'idle' }
              ]
            },
            { name: 'SecretShareApp', agent: 'pa', tasks: [] },
            { name: 'illAdvisedCalendarApp', agent: 'pa', tasks: [] },
            { name: 'Resume', agent: 'pa', tasks: [] }
          ]
        },
        {
          side: 'right',
          label: 'PRIVATE REPOS',
          repos: [
            {
              name: priv('assistant', 'private repo'),
              agent: 'assistant',
              tasks: [
                { text: priv('Example task A', 'private task'), status: 'open', state: 'working' },
                { text: priv('Example task C', 'private task'), status: 'open', state: 'idle' }
              ]
            },
            {
              name: priv('link-pilot', 'private repo'),
              agent: 'builder',
              tasks: [{ text: priv('Example question?', 'private task'), status: 'waiting', state: 'idle' }]
            },
            { name: priv('webserver', 'private repo'), agent: 'assistant', tasks: [] }
          ]
        }
      ],
      links
    },

    recent: sceneRecent(scene, at, priv),

    activity: [
      { at: at(12), role: 'reviewer', who: 'reviewer', text: priv('approved assistant#902 — Example task A', 'approved PR #902 · private repo') },
      { at: at(19), role: 'assistant', who: 'assistant', text: priv('pushed 3 commits to assistant/example-task-a', 'pushed 3 commits · private repo') },
      { at: at(45), role: 'pa', who: 'PA', text: 'opened PR #906 in HobbyHub — Example task E' },
      { at: at(63), role: 'pa', who: 'PA', text: priv('created assistant#904 — Example task C', 'created a task · private repo') },
      { at: at(151), role: 'me', who: 'Sebastiaan', text: 'merged PR #907 in SecretShareApp' },
      { at: at(176), role: 'builder', who: 'builder', text: priv('link-pilot tests passed', 'tests passed · private repo') },
      { at: at(250), role: 'server', who: priv('VM 102', 'server'), text: priv('database backup · 14 kept', 'nightly database backup done') },
      { at: at(700), role: 'server', who: priv('Proxmox', 'server'), text: priv('vzdump of all VMs · ok · 4 m 12 s', 'VM backups done') }
    ],

    // Owner feed only, as the server does: usage numbers are not for public view.
    ...(owner ? { usage: { days, limits: sceneLimits(scene, at) } } : {}),

    health: [
      { name: priv('VM 102 web', 'web'), ok: true, text: priv('up · last ping 2 min ago', 'running') },
      { name: priv('VM 100 agent', 'agents'), ok: true, text: priv('up · last ping 3 min ago', 'running') },
      { name: priv('VM 101 builder', 'builder'), ok: true, text: priv('up · last ping 4 min ago', 'running') },
      { name: priv('pve heartbeat', 'host'), ok: true, text: priv('up · last ping 3 min ago', 'running') },
      { name: priv('pve alerts', 'alerts'), ok: scene !== 'quiet', text: priv(scene === 'quiet' ? 'down · last ping 2 h ago' : 'up · last ping 5 min ago', scene === 'quiet' ? 'needs attention' : 'running') }
    ]
  }
}
