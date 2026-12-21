import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {collect,valid} from './refresh.mjs'
const snapshot=JSON.parse(readFileSync(new URL('events.json',import.meta.url),'utf8'))
const noop=async()=>{}
const event={source:'ksgb',title:'Example',kind:'official',id:'demo',date:'2099-02-04',url:'https://www.kelabgasingbeyblade.my/battle-arenas'}
test('reject incorrect source links, dates and unexpected fields',()=>{
  const check=e=>valid('ksgb',{checked:new Date().toISOString(),events:[e]})
  assert(check(event))
  for(const v of [null,{...event,title:73},{...event,signup:'https://example.org/'},{...event,source:'extra'},
    {...event,date:'2027-02-29'},{...event,time:'25:33'},{...event,profile:'x'}]) assert(!check(v))
})
test('no source is replaced when all checks fail',async()=>{
  await assert.rejects(collect(snapshot,{},noop),/All four/)
})
test('retry, isolated failures, unexpected empty results and original check times',async()=>{
  const old=structuredClone(snapshot)
  old.ksgb.events=[event]
  let calls=0
  const {calendar,failed}=await collect(old,{
    ksgb:()=>[],other:()=>[null],queuex:()=>{ if(++calls===1) throw Error();return old.queuex.events },
    knights:()=>{throw Error()}
  },noop)
  assert.deepEqual(failed,['ksgb','other','knights'])
  assert.equal(calls,2)
  for(const k of failed)assert.deepEqual(calendar[k],old[k])
})
