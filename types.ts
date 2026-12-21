export type MyEvent = {
  id: string
  source: 'queuex' | 'ksgb' | 'other' | 'knights' | 'extra'
  kind: 'official' | 'community' | 'unknown'
  title: string
  date: string
  end?: string
  time?: string
  state?: string
  venue?: string
  format?: string
  fee?: string
  age?: string
  organizer?: string
  url: string
  signup?: string
  status?: 'open' | 'full' | 'closed' | 'cancelled' | 'soon'
  note?: string
}
