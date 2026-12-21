import type { MyEvent } from './types.ts'

const atlasUrl = 'https://atlasgamers.com/events/'
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const weekdays = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')
const pad = (n: number) => String(n).padStart(2, '0')

// Atlas shows day, month and weekday. Accept a unique match in the rolling
// calendar only. A printed year in the event URL must also agree.
function atlasDate(row: string, url: string, today: number) {
  const bits =
    /class="ag-date">\s*<b>(\d{1,2})<\/b>\s*<span>([A-Za-z]{3})<\/span>\s*<small>([A-Za-z]{3})<\/small>/.exec(
      row,
    )
  if (!bits) return
  const day = Number(bits[1])
  const month = months.indexOf(bits[2])
  const year = new Date(today).getUTCFullYear()
  const explicit = /-(20\d\d)(?=-|\/|$)/.exec(url)?.[1]
  for (const y of [year - 1, year, year + 1]) {
    if (explicit && Number(explicit) !== y) continue
    const stamp = Date.UTC(y, month, day)
    if (stamp < today - 14 * 86400000 || stamp > today + 180 * 86400000) continue
    const d = new Date(stamp)
    if (d.getUTCMonth() === month && weekdays[d.getUTCDay()] === bits[3]) return d.toISOString().slice(0, 10)
  }
}

export function parseAtlas(html: string, now = Date.now()): MyEvent[] {
  const today = Math.floor((now + 8 * 3600000) / 86400000) * 86400000
  const rows = html.split(/<div class="ag-row">/i).slice(1)
  if (!rows.length || !html.includes('ag-wk-tabs')) throw new Error('Atlas calendar missing')
  const events: MyEvent[] = []
  const seen = new Set<string>()
  const store = /Atlas Gamers, Damansara Utama<small>([^<>]{1,150}Petaling Jaya, Selangor)<\/small>/.exec(
    html,
  )?.[1]
  for (const chunk of rows) {
    const row = chunk.split('</h4>')[0]
    if (!/class="ag-tag">\s*Beyblade X\s*<\/span>/i.test(row)) continue
    const link =
      /<a href="(https:\/\/atlasgamers\.com\/product\/([a-z0-9-]{1,180})\/)">([^<>]{1,150})<\/a>/i.exec(row)
    if (!link || seen.has(link[1])) continue
    const [, url, slug, rawTitle] = link
    const date = atlasDate(row, url, today)
    if (!date) continue
    const title = rawTitle
      .replace(/&amp;/g, '&')
      .replace(/&#8211;/g, '–')
      .trim()
    const time = /<p>\s*(1[0-2]|0?[1-9]):([0-5]\d)\s*(AM|PM)\b/i.exec(chunk)
    const fee = /class="ag-price">\s*(RM\s*\d+(?:\.\d{1,2})?)\s*<\/span>/i.exec(chunk)?.[1]
    // Follow only the neutral product page, never the checkout action.
    const cta = chunk.match(/class="ag-row-cta">([\s\S]{0,700}?)<\/div>/)?.[1] ?? ''
    const status = /cancelled|canceled/i.test(cta + title)
      ? 'cancelled'
      : /sold out|\bfull\b/i.test(cta)
        ? 'full'
        : /results|closed/i.test(cta)
          ? 'closed'
          : />\s*register\b/i.test(cta)
            ? 'open'
            : undefined
    events.push({
      id: 'atlas-' + date + '-' + slug,
      source: 'other',
      kind: /\bunofficial\b/i.test(title)
        ? 'community'
        : /\bofficial G[1-3]\b/i.test(title)
          ? 'official'
          : 'unknown',
      title,
      date,
      time: time
        ? pad((Number(time[1]) % 12) + (time[3].toUpperCase() === 'PM' ? 12 : 0)) + ':' + time[2]
        : undefined,
      state: store ? 'Selangor' : undefined,
      venue: store ? 'Atlas Gamers, ' + store : 'Atlas Gamers',
      organizer: 'Atlas Gamers',
      fee,
      url,
      signup: status === 'open' ? url : undefined,
      status,
    })
    seen.add(url)
  }
  return events
}

export async function moreMy(): Promise<MyEvent[]> {
  const res = await fetch(atlasUrl, { signal: AbortSignal.timeout(7000), redirect: 'manual' })
  if (!res.ok) throw new Error('Atlas ' + res.status)
  return parseAtlas(await res.text())
}
