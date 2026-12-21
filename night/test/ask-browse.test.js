import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {search} from '../public/search.js'
import {sample} from '../public/match.js'

const {tags,rows}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
const games=new Map(rows.map(g=>[g[0],g]))
const run=(q,crew=[])=>search(q,{crew,games,tags,browse:true})
test('empty libraries search actual catalog tags',()=>{
 for(const [q,t] of Object.entries({' HoRRor ':'Horror',action:'Action',RPG:'RPG',strategy:'Strategy',cozy:'Relaxing'})){
  const {picks}=run(q)
  assert.ok(picks.length)
  assert.ok(picks.every(m=>m.catalog&&!m.ready&&m.flags&(1<<tags.indexOf(t))))
 }
 assert.ok(run('strategy',sample).picks[0].catalog)
})
test('catalog titles need no ownership or crew-size fit',()=>{
 assert.equal(run('Portal 2',sample).picks[0].id,620)
 assert.equal(run('stardew   val').picks[0].id,413150)
 assert.equal(run('  ').picks.length,0)
})
test('preserve budgets, player counts and ownership scope',()=>{
 const q='scary co-op for 4 under $15'
 for(const crew of [[],sample]){
  const {picks,estimates}=run(q,crew)
  if(crew.length)assert.ok(picks.every(m=>m.copyCount===0))
  assert.ok((estimates||picks).some(m=>m.id===1966720))
  assert.ok(picks.every(m=>m.cost!==null&&m.cost<1500&&m.confidence==='Verified'&&m.mode[1]>=4))
 }
 assert.deepEqual(run('horror under $9.99',sample).picks.map(m=>m.cost),[0])
 assert.equal(run('strategy under $15',sample).picks.length,0)
 assert.equal(run('horror for 99').picks.length,0)
 assert.equal(run('what do we all own?').picks.length,0)
 assert.deepEqual(run('Who needs Valheim?',sample).picks[0].needed,['Mia'])
})
test('unsupported details are surfaced and never quietly removed',()=>{
 const result=run('horror with crossplay',sample)
 assert.match(result.summary,/Horror/)
 assert.match(result.message,/crossplay/)
 assert.equal(result.picks.length,0)
 assert.match(run('horror for 99').message,/No verified/)
})

test('complete Horror catalog is unique and stable in both scopes',()=>{
 const expected=rows.filter(g=>g[3]&(1<<tags.indexOf('Horror'))).map(g=>g[0])
 for(const crew of [[],sample]){
  const ids=()=>run('horror',crew).picks.map(m=>m.id)
  const first=ids()
  assert.equal(first.length,expected.length)
  assert.deepEqual(new Set(first),new Set(expected))
  assert.deepEqual(ids(),first)
 }
})

test('every page respects price, excluded tags and crew-only ownership',()=>{
 const {picks}=run('horror under $15 not action')
 assert.ok(picks.length>10)
 assert.ok(picks.every(m=>m.price!==null&&m.price<1500&&!(m.flags&(1<<tags.indexOf('Action')))))
 assert.ok(run('what do we all own?',sample).picks.every(m=>!m.catalog&&m.owned===sample.length))
})

test('fresh Ask never uses sample ownership and applies the same catalog constraints to all pages',()=>{
 const solo=q=>search(q,{crew:sample,games,tags,browse:true,scope:'solo'})
 for(const q of ['What do we all own?','Who needs Portal 2?','four-player horror under $15 that we can play tonight','our budget is $20']){
  const result=solo(q)
  assert.ok(result.needsCrew&&result.picks.length===0)
 }
 const has=(m,t)=>Boolean(m.flags&(1<<tags.indexOf(t)))
 const checks=[
  ['Action + Horror',m=>has(m,'Action')&&has(m,'Horror')],
  ['horror no PvP',m=>has(m,'Horror')&&!has(m,'PvP')],
  ['free',m=>m.free&&m.cost===0],
  ['under $15',m=>m.cost!==null&&m.cost<1500&&m.cost===m.price],
  ['co-op for 4',m=>m.confidence==='Verified'&&m.mode[0]<=4&&m.mode[1]>=4]
 ]
 for(const [q,valid] of checks){
  const {picks}=solo(q)
  assert.ok(picks.length>10&&picks.every(m=>m.catalog&&!m.ready&&valid(m)),q)
 }
 assert.equal(solo('The Crew 2').picks[0].id,646910)
 assert.equal(solo('Portal 2').picks[0].id,620)
 assert.equal(solo('220').picks[0].confidence,'Unverified')
 assert.match(solo('horror with crossplay').message,/crossplay/)
})

test('held-out player bounds, exclusions and budget ambiguity',()=>{
 const solo=q=>search(q,{crew:[],games,tags,browse:true,scope:'solo'})
 const r=solo('3 to 5 players without horror')
 assert.ok(r.picks.length>0&&r.picks.every(m=>m.confidence==='Verified'&&m.mode[1]>=3&&m.mode[0]<=5&&!(m.flags&(1<<tags.indexOf('Horror')))))
 for(const q of ['6–2 players','under 5 players','no horror or action','under $8 each total','$12 total under $5']){
  const result=solo(q)
  assert.ok(result.message&&!result.picks.length,q)
 }
 const price=solo('below 7 dollars per copy')
 assert.ok(price.picks.length&&price.picks.every(m=>m.cost!=null&&m.cost<700))
})
test('group limits never count unknowns or paid snapshots',()=>{
 const group=(q,crew=sample)=>search(q,{crew,games,tags,browse:true,scope:'crew'})
 const r=group('under $31 total')
 assert.ok(r.picks.length&&r.picks.every(m=>!m.unknown&&m.copyCount===0))
 assert.ok(r.estimates.length&&r.estimates.every(m=>m.cost>0&&!r.picks.includes(m)))
 const partial=sample.map((p,i)=>i?p:{name:p.name,ids:[],complete:false})
 const missing=group('games '+partial[0].name+' does not own',partial)
 assert.ok(missing.understood&&!missing.picks.length)
 assert.ok(group('$45 total',partial).picks.every(m=>!m.unknown&&m.copyCount===0))
 const ready=group('ready now')
 assert.ok(ready.picks.length&&ready.picks.every(m=>m.ready))
 const veto=ready.picks[0].id
 assert.ok(!group('ready now',sample.map(p=>({...p,veto}))).picks.some(m=>m.id===veto))
})

test('SteamIntel similarity orders by real theme overlap and preserves filters',()=>{
 const solo=q=>search(q,{crew:sample,games,tags,browse:true,scope:'catalog'})
 const r=solo('games like Phasmophobia under $15 without PvP')
 assert.ok(r.similar&&r.picks.length>10)
 let previous=Infinity
 for(const m of r.picks){
  assert.ok(m.id!==739630&&m.catalog&&!m.ready&&m.cost!=null&&m.cost<1500)
  assert.equal(m.flags&(1<<tags.indexOf('PvP')),0)
  assert.equal(m.sharedMask,m.flags&games.get(739630)[3]&~127)
  assert.equal(m.overlap,m.sharedMask.toString(2).split('1').length-1)
  assert.ok(m.overlap>0&&m.overlap<=previous)
  previous=m.overlap
 }
 assert.match(solo('like Portal 2 with crossplay').message,/crossplay/)
 assert.match(solo('like unknown-title-xyz-123456').message,/reference/)
 assert.match(solo('like half-lif').message,/Which reference/)
})
test('solo review floors are explicit and unknown scores never qualify',()=>{
 const solo=q=>search(q,{crew:sample,games,tags,browse:true,scope:'catalog'})
 assert.deepEqual(solo('games with 90% positive').picks.map(m=>m.id).sort(),[1966720,548430,550,739630].sort())
 assert.equal(solo('100% positive').picks.length,0)
 assert.equal(solo('horror with 500,000 reviews').picks.length,2)
 assert.equal(solo('Portal 2 under $100').picks[0].id,620)
 assert.equal(solo('Portal 2 under $1').picks.length,0)
 assert.equal(solo('Portal 2 with 100 reviews').picks.length,0)
})

test('natural similarity prompts ask for an explicit series entry and retain constraints',()=>{
 const solo=q=>search(q,{crew:sample,games,tags,browse:true,scope:'solo'})
 for(const prefix of ['find me','show me','recommend me','find us','show us','recommend us']){
  const result=solo(prefix+' games like last of us')
  assert.equal(result.picks.length,0)
  assert.deepEqual(result.references.map(m=>m.id).sort(),[1888930,2531310])
 }
 const options=solo('recommend us games similar to TLOU under $15, no PvP with 90% positive')
 for(const choice of options.references){
  const result=solo(choice.query)
  assert.ok(result.similar&&result.picks.length>0)
  assert.match(result.summary,/90%[+] positive/)
  assert.ok(result.picks.every(m=>m.id!==choice.id&&m.cost!=null&&m.cost<1500&&!(m.flags&(1<<tags.indexOf('PvP')))))
 }
 for(const [q,id] of [['find me games like the last of us part 1',1888930],['like TLOU part 2',2531310]]){
  const r=solo(q)
  assert.ok(r.picks.length>10&&r.summary.includes(games.get(id)[1]))
  assert.ok(r.picks.every(m=>m.id!==id&&m.sharedMask===(games.get(id)[3]&m.flags&~127)))
 }
 for(const q of ['I like horror','what is it like to fly','games like','I would like a puzzle game']){
  const result=solo(q)
  assert.ok(!result.similar&&!result.references)
 }
})
