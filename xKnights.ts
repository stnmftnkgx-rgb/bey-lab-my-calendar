import type { MyEvent } from './types.ts'

const calendar = 'https://xknightsglobal.com/events'
const text = (s: unknown) => (typeof s === 'string' && !s.startsWith('$') ? s.trim() : '')

// Read the public event calendar the site renders. Never execute the scripts.
function published(html: string) {
  let payload = ''
  for (const match of html.matchAll(/self\.__next_f\.push\((\[1,.*?\])\)<\/script>/g)) {
    const [, chunk] = JSON.parse(match[1])
    if (typeof chunk === 'string') payload += chunk
  }
  const data = payload.match(/\{"upcomingEvents":\[[\s\S]*?\],"registrationOpenIds":\[[^\]]*\]\}/)
  if (!data) throw new Error('X Knights calendar missing')
  const obj = JSON.parse(data[0])
  if (!Array.isArray(obj.upcomingEvents) || !Array.isArray(obj.registrationOpenIds))
    throw new Error('X Knights calendar invalid')
  return { events: obj.upcomingEvents as Record<string, unknown>[], open: new Set(obj.registrationOpenIds) }
}

export function parseKnights(html: string): MyEvent[] {
  const { events, open } = published(html)
  const found: MyEvent[] = []
  const seen = new Set<string>()
  for (const e of events) {
    const slug = text(e.slug)
    const title = text(e.title)
    const description = text(e.description)
    const location = text(e.location)
    const venue = text(e.venue) || location || description.split('\n')[0]?.split('｜')[1]?.trim()
    const area = location + ' ' + venue
    const state = /\b(PJ SS2|Petaling Jaya|Puchong|Subang|Selangor|Bangi|Kajang|Klang)\b/i.test(area)
      ? 'Selangor'
      : /\b(Desa Petaling|Kuala Lumpur|Mont Kiara|TTDI)\b/i.test(area)
        ? 'Kuala Lumpur'
        : undefined
    // Cheras and Kepong can straddle the KL and Selangor boundary.
    if (!state && !/\b(Cheras|Kepong|Jinjang|MIECC|Malaysia|Klang Valley)\b/i.test(area)) continue
    if (!e.visible || !title || !/beyblade\s*x\b/i.test(title + ' ' + description)) continue
    if (!/^[a-z0-9-]{1,160}$/.test(slug) || seen.has(slug)) continue
    const stamp = text(e.eventDate)
    if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:\d\d)$/.test(stamp) || !Number.isFinite(Date.parse(stamp)))
      continue
    const local = new Date(Date.parse(stamp) + 8 * 3600000).toISOString()
    const url = calendar + '/' + slug
    const sessions = text(e.sessions)
    const starts = [...sessions.matchAll(/Battle Start:\s*(1[0-2]|[1-9]):([0-5]\d)\s*(am|pm)/gi)].map(
      (m) =>
        String((Number(m[1]) % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0') + ':' + m[2],
    )
    const status = e.status === 'cancelled' ? 'cancelled' : open.has(e.id) ? 'open' : undefined
    found.push({
      id: 'xk-' + local.slice(0, 10) + '-' + slug,
      source: 'knights',
      kind: /\bG[1-3]\b/i.test(title + ' ' + text(e.subtitle)) ? 'unknown' : 'community',
      title,
      date: local.slice(0, 10),
      time: starts[0] ?? local.slice(11, 16),
      venue:
        venue && location && !venue.includes(location) && !location.includes(venue)
          ? venue + ' · ' + location
          : venue,
      state,
      fee: text(e.entryFees).slice(0, 100) || undefined,
      organizer: 'X Knights',
      url,
      signup: status === 'open' ? url : undefined,
      status,
      note: starts.length > 1 ? 'Sessions ' + starts.join(' / ') : undefined,
    })
    seen.add(slug)
  }
  return found
}

export async function xKnights(): Promise<MyEvent[]> {
  const res = await fetch(calendar, { signal: AbortSignal.timeout(7000), redirect: 'manual' })
  if (!res.ok) throw new Error('X Knights ' + res.status)
  return parseKnights(await res.text())
}
