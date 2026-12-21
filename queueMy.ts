import type { MyEvent } from './types.ts'

export const queueDirectory = 'https://queuex.co/tournaments?country=MY&status=upcoming'

// Details checked on each corresponding QueueX event page, 21 Dec 2026 MYT.
// The directory itself only publishes a free/paid flag, not the ticket options.
// Key by local date AND slug to prevent copying details to a weekly repeat.
const details: Record<string, Partial<MyEvent>> = {
  '2026-12-21/pinkka2112': {
    note: 'Game 20:15. Bring a wrapped gift worth at least RM10. Amerin Mall, Level 2 stage.',
  },
  '2026-12-21/reign-of-the-deep-by': {
    fee: 'RM15 / RM25 (2)',
    note: 'Check-in 19:15, game 20:30. Pay at venue.',
  },
  '2026-12-21/x-knights-weekly': {
    fee: 'RM24 / RM31 / RM38',
    note: 'Check-in 19:30. Entry includes a drink, with optional dessert or meal.',
  },
  '2026-12-21/neo-ztoh-antak-2': {
    fee: 'RM15',
    note: '3-on-3. Metal Bits banned.',
  },
  '2026-12-23/winter-solstice': {
    fee: 'RM20 / RM35 (2)',
    note: 'Check-in 19:30, game 20:30. 3-on-3. Takara Tomy only.',
  },
  '2026-12-24/good-vs-bad': {
    fee: 'RM25 / RM40 (2)',
    note: 'Check-in 20:00. Bring two combos under the Good & Bad rules.',
  },
  '2026-12-24/round-round': {
    fee: 'RM25 / RM40 (2)',
    note: 'Organizer requests WhatsApp registration via the event page. No Hasbro or metal Bits.',
  },
  '2026-12-25/tgf-christmas-cup': {
    fee: 'RM15 / RM30 (2)',
    age: 'All ages',
    format: 'Swiss · 4 Ban 1',
    note: 'No Hasbro or Rare Beys. Confirm the elimination format with the organizer.',
  },
  '2026-12-28/legend-of-winter': {
    fee: 'RM19',
    note: 'Check-in 19:30. Special White Blade and Silver Wolf rules apply.',
  },
  '2026-12-29/sharking-5': {
    fee: 'RM25',
    note: 'Payment due within one hour of signing up.',
  },
}

const states = [
  'Kuala Lumpur',
  'Selangor',
  'Johor',
  'Kedah',
  'Melaka',
  'Negeri Sembilan',
  'Kelantan',
  'Pahang',
  'Perak',
  'Perlis',
  'Pulau Pinang',
  'Sabah',
  'Sarawak',
  'Terengganu',
  'Putrajaya',
  'Labuan',
]
function stateOf(location: string) {
  const name = states.find((s) => new RegExp('\\b' + s + '\\b', 'i').test(location))
  if (name) return name
  if (/吉隆坡/.test(location)) return 'Kuala Lumpur'
  if (/\bshah alam\b/i.test(location)) return 'Selangor'
  if (/\bpenang\b/i.test(location)) return 'Pulau Pinang'
  if (/\bmalacca\b/i.test(location)) return 'Melaka'
}

function clean(value: unknown, limit = 180) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : ''
}

function slug(value: unknown) {
  return clean(value, 300).match(/^https:\/\/queuex\.co\/([A-Za-z0-9_-]{1,125})\/?$/)?.[1]
}

interface Entry {
  '@type'?: string
  name?: string
  startDate?: string
  url?: string
  organizer?: { name?: string }
  offers?: { price?: string | number; availability?: string }
  location?: { name?: string; address?: { addressCountry?: string; streetAddress?: string } }
}

interface Marker {
  name?: string
  cc?: string
  ts?: number
  url?: string
  status?: string
  invite?: boolean
  state?: string
  where?: string
  host?: string
}

function registration(marker?: Marker, availability?: string): MyEvent['status'] {
  const value = clean(marker?.status)
  if (/^cancelled$|^canceled$/i.test(value)) return 'cancelled'
  if (/^(closed|completed|live|locked)$/i.test(value)) return 'closed'
  if (/^(full|sold out|waitlist)$/i.test(value)) return 'full'
  if (/^(soon|upcoming|opens soon)$/i.test(value)) return 'soon'
  if (marker?.invite) return
  if (availability === 'https://schema.org/SoldOut') return 'full'
  if (/^open$/i.test(value)) return 'open'
}

export function parseQueueMy(html: string): MyEvent[] {
  const entries = new Map<string, Entry>()
  const markers = new Map<string, Marker>()
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bdata-map-data\b/.test(script[1])) {
      const data = JSON.parse(script[2])
      if (!Array.isArray(data?.features)) continue
      for (const feature of data.features) {
        const p: Marker = feature?.properties
        const id = slug(p?.url)
        if (id && p?.cc === 'MY' && p?.state === 'upcoming') markers.set(id, p)
      }
    } else if (/\bapplication\/ld\+json\b/i.test(script[1])) {
      const data = JSON.parse(script[2])
      if (data?.['@type'] !== 'ItemList' || !Array.isArray(data.itemListElement)) continue
      for (const element of data.itemListElement) {
        const e: Entry = element?.item
        const id = slug(e?.url)
        if (id && e?.['@type'] === 'SportsEvent' && e.location?.address?.addressCountry === 'MY')
          entries.set(id, e)
      }
    }
  }
  // The directory map includes off-page events. The first page's structured
  // event list can additionally supply items without mapped coordinates.
  const cards = new Map<string, string>()
  for (const link of html.matchAll(
    /<a\s+href="(https:\/\/queuex\.co\/[\w-]+)"[^>]*\bqx-card-link\b[^>]*>([\s\S]*?)<\/a>/gi,
  )) {
    const id = slug(link[1])
    if (id) cards.set(id, link[2])
  }
  const result: MyEvent[] = []
  for (const id of new Set([...entries.keys(), ...markers.keys()])) {
    const e = entries.get(id)
    const m = markers.get(id)
    const title = clean(e?.name || m?.name)
    const utc = typeof m?.ts === 'number' ? m.ts * 1000 : Date.parse(e?.startDate || '')
    if (!title || !Number.isFinite(utc) || utc < 1672531200000 || utc > 4102444800000) continue
    const local = new Date(utc + 8 * 3600000).toISOString()
    const date = local.slice(0, 10)
    const url = 'https://queuex.co/' + id
    const card = cards.get(id) || ''
    const city = card.match(/·\s*([^<>·\n]+?)\s*<span class="qx-tz"/)?.[1] || ''
    const venue = clean(e?.location?.address?.streetAddress || e?.location?.name || m?.where, 300)
    const state = stateOf(venue) || stateOf(city)
    const format = clean(card.match(/<span\b[^>]*\btitle="([^"<>]+)"/)?.[1], 85).replace(/&amp;/g, '&')
    const organizer = clean(e?.organizer?.name || m?.host, 120)
    const status = registration(m, e?.offers?.availability)
    const extra = details[date + '/' + id]
    const price = e?.offers?.price
    const fee = price === '0' || price === 0 ? 'Free' : extra?.fee || (price === 'Paid' ? 'Paid' : undefined)
    // QueueX is a community platform. A title can claim official status but
    // cannot on its own establish sanction by the event rights holder.
    const claimed = /\b(?:official|g[123]|gp|b4|wbba)\b|官方|公认赛|公認賽/i.test(title)
    result.push({
      id: 'queuex-' + id,
      source: 'queuex',
      kind: claimed ? 'unknown' : 'community',
      title,
      date,
      time: local.slice(11, 16),
      url,
      ...(venue && { venue }),
      ...(state && { state }),
      ...(organizer && { organizer }),
      ...(format && { format }),
      ...(status && { status }),
      ...(status === 'open' && { signup: url }),
      ...extra,
      ...(fee && { fee }),
    })
  }
  if (!result.length) throw new Error('No recognizable Malaysian QueueX events')
  return result.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
}

export async function queueMy(): Promise<MyEvent[]> {
  const response = await fetch(queueDirectory, {
    headers: { Accept: 'text/html', 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(8000),
    redirect: 'manual',
  })
  if (!response.ok) throw new Error('QueueX HTTP ' + response.status)
  return parseQueueMy(await response.text())
}
