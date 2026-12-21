import type { MyEvent } from './types.ts'

export const ksgbUrl = 'https://www.kelabgasingbeyblade.my/battle-arenas'
const states: Record<string, string> = {
  'wp-kuala-lumpur': 'Kuala Lumpur',
  'wp-labuan': 'Labuan',
  'wp-putrajaya': 'Putrajaya',
  'negeri-sembilan': 'Negeri Sembilan',
  penang: 'Pulau Pinang',
  malacca: 'Melaka',
}
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const localMonth: Record<string, string> = { mac: 'mar', mei: 'may', ogo: 'aug', okt: 'oct', dis: 'dec' }

function clean(s = '') {
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|#160);/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function dateOf(value = '') {
  const m = /^(\d{1,2})(?:st|nd|rd|th)?[ ./-]+(\d{1,2}|[a-z]+)[ ./-]+(\d{4}|\d{2})\b/i.exec(value)
  if (!m) return
  const key = m[2].slice(0, 3).toLowerCase()
  const month = Number(key) || months.indexOf(localMonth[key] || key) + 1
  const iso = [
    m[3].length === 2 ? '20' + m[3] : m[3],
    String(month).padStart(2, '0'),
    m[1].padStart(2, '0'),
  ].join('-')
  if (Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso)) return iso
}

// Keep registration times separate. In particular, 1.30petang means 13:30.
function clock(value = '') {
  const m = /^(\d{1,2})(?:[:.]([0-5]\d))?\s*(am|pm|pagi|petang|malam|tengah hari)?\b/i.exec(value)
  if (!m) return
  let h = Number(m[1])
  if (m[3]) {
    if (h < 1 || h > 12) return
    h = (h % 12) + (/^(am|pagi)$/i.test(m[3]) ? 0 : 12)
  } else if (!m[2] || h > 23) return
  return String(h).padStart(2, '0') + ':' + (m[2] || '00')
}

function feeOf(desc: string) {
  // Only search labelled entry fees. Cash prizes also use RM.
  const m =
    /(?:entry fee|yuran penyertaan)\s*[:\-]?\s*(?:RM\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*RM\b|free\b|percuma\b)/i.exec(
      desc,
    )
  if (m) return 'RM' + (m[1] || m[2] || '0')
}

export function parseKsgb(html: string): MyEvent[] {
  if (!/Official BEYBLADE X Tournament/i.test(html)) throw Error('KSGB calendar unavailable')
  const events = new Map<string, MyEvent>()
  const sections = html.split(/<h2\b[^>]*\bid="heading-([a-z-]+)"[^>]*>/i)
  let cards = 0
  for (let i = 1; i < sections.length; i += 2) {
    const key = sections[i]
    const state =
      states[key] ||
      (key.startsWith('cat-')
        ? undefined
        : clean(sections[i + 1].split('</h2>')[0]).replace(/\s*\(\d+\)$/, ''))
    const group = sections[i + 1].split(/<div\b[^>]*\bid="arena-(\d+)"[^>]*>/i)
    for (let j = 1; j < group.length; j += 2) {
      cards++
      const number = group[j],
        card = group[j + 1],
        id = 'ksgb-' + number
      const title = clean(card.match(/<h5\b[^>]*>([^]*?)<\/h5>/i)?.[1])
      // Use the structured card footer rather than a free-text date or location in the description.
      const meta = /<p\b[^>]*>\s*Venue:\s*([^]*?)<br\s*\/?>\s*Date:\s*(\d{2}-\d{2}-\d{4})\s*<br\s*\/?>/i.exec(
        card,
      )
      const date = dateOf(meta?.[2])
      if (!title || !date || !meta) continue
      const desc = clean(
        card
          .slice(0, meta.index)
          .split(/Description:\s*/i)
          .at(-1),
      )
      const writtenDate = dateOf(desc.match(/\b(?:tarikh|date)\s*:\s*(.{5,30})/i)?.[1])
      if (writtenDate && writtenDate !== date) continue
      const time = clock(desc.match(/(?:masa bermula|start time)\s*:\s*(.{1,20})/i)?.[1])
      const checkIn = clock(desc.match(/(?:masa pendaftaran|registration time)\s*:\s*(.{1,20})/i)?.[1])
      const details = title + ' ' + desc
      const age = /\b(?:under|bawah|U)\s*12\b/i.test(details)
        ? 'U12'
        : /\belite\b/i.test(details)
          ? 'Elite'
          : undefined
      const format = [
        /\bG3\b/i.test(details) ? 'G3' : '',
        /\b(?:team|berpasukan)\b/i.test(details)
          ? 'Team'
          : /\b(?:individu(?:al)?|perseorangan)\b/i.test(details)
            ? 'Individual'
            : '',
        /\b3\s*(?:v|on)\s*3\b/i.test(details) ? '3v3' : '',
        /\bswiss\b/i.test(details) ? 'Swiss' : '',
      ]
        .filter(Boolean)
        .join(' · ')
      // "Login to Join" gives no evidence about places remaining or registration being open.
      const footer = clean(card.match(/<div class="card-footer[^"]*">([^]*?)<\/div>/i)?.[1])
      const status = /\b(?:cancelled|dibatalkan)\b/i.test(footer)
        ? 'cancelled'
        : /\b(?:full|penuh)\b/i.test(footer)
          ? 'full'
          : /\b(?:closed|ditutup)\b/i.test(footer)
            ? 'closed'
            : undefined
      events.set(id, {
        id,
        source: 'ksgb',
        kind: 'official',
        title,
        date,
        state,
        venue: clean(meta[1]) || undefined,
        age,
        time,
        format: format || undefined,
        fee: feeOf(desc),
        status,
        note: checkIn ? 'Check-in ' + checkIn : undefined,
        url: ksgbUrl + '#arena-' + number,
      })
    }
  }
  if (
    !events.size &&
    (cards || !/No battle arenas are currently available/i.test(html) || /\bid="arena-/i.test(html))
  ) {
    throw Error('KSGB event structure changed')
  }
  return [...events.values()]
}

export async function ksgbMy(): Promise<MyEvent[]> {
  const res = await fetch(ksgbUrl, {
    redirect: 'manual',
    headers: {
      Accept: 'text/html',
      'User-Agent': 'BeyLabCalendar/1.0 (+https://github.com/stnmftnkgx-rgb/bey-lab-my-calendar)',
    },
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Error('KSGB HTTP ' + res.status)
  return parseKsgb(await res.text())
}
