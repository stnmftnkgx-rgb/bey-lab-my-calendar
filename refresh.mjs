import { readFile, writeFile, rename } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { ksgbMy } from './ksgbMy.ts'
import { queueMy } from './queueMy.ts'
import { moreMy } from './moreMy.ts'
import { xKnights } from './xKnights.ts'

const providers = {ksgb: ksgbMy, queuex: queueMy, other: moreMy, knights: xKnights}
const origins = {
  ksgb: 'https://www.kelabgasingbeyblade.my/',
  queuex: 'https://queuex.co/',
  other: 'https://atlasgamers.com/',
  knights: 'https://xknightsglobal.com/'
}
const fields = new Set('id source kind title date end time state venue format fee age organizer url signup status note'.split(' '))
const validDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d)
export function valid(key, feed) {
  if (!feed || !Number.isFinite(Date.parse(feed.checked)) || Date.parse(feed.checked) > Date.now() + 300000 ||
      !Array.isArray(feed.events) || feed.events.length > 1500) return false
  const ids = new Set()
  for (const e of feed.events) {
    if (!e || typeof e.title!=='string' || !e.title.trim() || !e.id || ids.has(e.id) || e.source !== key ||
        !Object.entries(e).every(([k,v]) => fields.has(k) && typeof v === 'string' && v.length <= 1024) ||
        !['official','community','unknown'].includes(e.kind) || !validDate(e.date) ||
        (e.end && (!validDate(e.end) || e.end < e.date)) ||
        (e.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) ||
        (e.status && !['open','full','closed','cancelled','soon'].includes(e.status)) ||
        ![e.url,e.signup || e.url].every(url => typeof url === 'string' && url.startsWith(origins[key]))) return false
    ids.add(e.id)
  }
  return true
}
export async function collect(previous, sources=providers, pause=()=>sleep(4000)) {
  const today = new Date(Date.now()+28800000).toISOString().slice(0,10)
  const rows = await Promise.all(Object.keys(providers).map(async key=>{
    const prior = previous[key]
    if (!valid(key,prior)) throw Error('Invalid previous data for '+key)
    for(let attempt=0;attempt<2;attempt++) {
      try {
        const events = JSON.parse(JSON.stringify(await sources[key]()))
        const feed = {checked:new Date().toISOString(),events}
        if (!valid(key,feed)) throw Error('Invalid events')
        // A changed page can look like an empty calendar. Do not erase
        // future appointments unless we get a recognizable schedule again.
        if (!events.length && prior.events.some(e=>(e.end || e.date)>=today)) throw Error('Unexpected empty source')
        return [key,feed,true]
      } catch (error) {
        if (sources===providers) {
          const reason = /^(KSGB |QueueX |X Knights |Atlas |Invalid events|Unexpected empty source)/.test(error?.message)
            ? error.message : (error?.cause?.code || error?.name || 'unavailable')
          console.log('Calendar check',key,attempt+1,String(reason).replace(/[^a-z0-9 _-]/gi,'').slice(0,80))
        }
        if (/HTTP (401|403|429)$/.test(error?.message)) break
        if (!attempt) await pause()
      }
    }
    return [key,prior,false]
  }))
  if (!rows.some(row=>row[2])) throw Error('All four checks failed. The previous calendar was retained.')
  return {calendar:Object.fromEntries(rows.map(([key,feed])=>[key,feed])),
    failed:rows.filter(row=>!row[2]).map(row=>row[0])}
}
async function main() {
  const file = new URL('./events.json',import.meta.url)
  const {calendar,failed} = await collect(JSON.parse(await readFile(file,'utf8')))
  for(const [key,feed] of Object.entries(calendar)) {
    if(failed.includes(key)) console.log('::warning::Retaining previous result for '+key)
    console.log(key,feed.events.length,feed.checked)
  }
  const payload = JSON.stringify(calendar,null,2)+'\n'
  if(Buffer.byteLength(payload)>900000)throw Error('Calendar exceeds the publication size limit')
  const tmp = new URL('./events.json.tmp',import.meta.url)
  await writeFile(tmp,payload)
  await rename(tmp,file)
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main()
