// The rows of "Your next step" (feed `waiting`) and the Secretary's held
// lines (feed `held`), both owner feed only; see docs/agent-desk-feed.md.
// Their texts may quote strangers' text, so the page draws them as text
// only, never as HTML, and links only what safeLink accepts.

const KINDS = ['merge', 'open', 'answer', 'install', 'drag']

// The GitHub owners a button may lead to, in lower case: the org (its repos
// and its board under /orgs/), and Sebastiaan's own account, whose watched
// repos (such as his HobbyHub) give `answer` rows that link to a comment.
const LINK_OWNERS = ['vanoorschot-dev', 'sebastiaanvanoorschot']

// Only a link to GitHub itself, under one of those owners, becomes a button:
// the feed sends `null` when it has no link, and anything else (another host,
// a look-alike host, user info, a port, javascript:, a relative path) is
// never followed. Checked on the parsed address, as the browser reads it; the
// link itself is kept as written (a compare link's query must stay as is).
export function safeLink(url) {
  if (typeof url !== 'string') return null
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return null // not an absolute address
  }
  if (parsed.protocol !== 'https:' || parsed.host !== 'github.com' || parsed.username || parsed.password) return null
  const [first, second] = parsed.pathname.split('/').slice(1)
  const owner = first === 'orgs' ? second : first
  return LINK_OWNERS.includes(owner?.toLowerCase()) ? url : null
}

// The picture of a page change to look at before merging (`lookFirst`): an
// artifact of a HobbyHub workflow run, only in exactly this form, as the
// feed service checks it too. Digits only, so no query, anchor, "." or ".."
// segment and nothing the browser would rewrite to another address.
const LOOK_FIRST_LINK = /^https:\/\/github\.com\/vanoorschot-dev\/HobbyHub\/actions\/runs\/\d+\/artifacts\/\d+$/

export function lookFirstLink(url) {
  return typeof url === 'string' && LOOK_FIRST_LINK.test(url) ? url : null
}

// One row per feed item with a title. `kind` is kept only when the page knows
// it (it styles `drag`, a suggestion, quieter); `button` is null without a
// safe link, `look` (the second button) without a good `lookFirst` link.
export function nextStepRows(waiting) {
  if (!Array.isArray(waiting)) return []
  return waiting
    .filter((w) => typeof w?.title === 'string')
    .map((w, i) => {
      const url = safeLink(w.url)
      const look = lookFirstLink(w.lookFirst)
      return {
        key: `${i}|${w.title}`,
        kind: KINDS.includes(w.kind) ? w.kind : 'other',
        title: w.title,
        meta: typeof w.meta === 'string' ? w.meta : '',
        at: w.at ?? null,
        button: url ? { url, label: w.action || 'Open' } : null,
        look: look ? { url: look, label: 'Look first' } : null
      }
    })
}

// The Secretary's `held` lines (owner feed only): steps that would be
// Sebastiaan's but have to wait. `text` may quote strangers' text, like a
// next step's title, so it is drawn as text only. `url` is null without a
// safe link, `at` without a readable time (so no "NaN days ago").
export function heldLines(held) {
  if (!Array.isArray(held)) return []
  return held
    .filter((h) => typeof h?.text === 'string')
    .map((h, i) => ({
      key: `${i}|${h.text}`,
      text: h.text,
      at: typeof h.at === 'string' && !Number.isNaN(Date.parse(h.at)) ? h.at : null,
      url: safeLink(h.url)
    }))
}
