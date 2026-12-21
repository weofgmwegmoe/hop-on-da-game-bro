import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {search,aliases} from '../public/search.js'
import {tagIndex} from '../public/tag-index.js'
import {visualIds,visualFor} from '../public/visuals.js'
const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const {rows,tags}=JSON.parse(gunzipSync(read('public/games.bin')))
const games=new Map(rows.map(g=>[g[0],g]))
const data=JSON.parse(read('public/tag-data.json'))
const index=tagIndex(games,tags,aliases,data)
const term=label=>index.terms.find(t=>t.label===label)
const run=(q,selected=[])=>search(q,{index,games,tags,scope:'catalog',browse:true,crew:[],selected})
test('overlay preserves editorial evidence, partial coverage and visual profiles',()=>{
 assert.equal(index.supplemental,150)
 assert.equal(visualIds.length,26)
 assert.deepEqual(term('Cinematic Visuals').ids,new Set(visualIds.filter(id=>visualFor(id).features.includes('camera'))))
 for(const original of JSON.parse(read('tools/editorial.json')).apps){
  const joined=data.apps.find(a=>a.appId===original.appId)
  assert.deepEqual(joined.tag,original.tag)
  assert.ok(original.genre.every(n=>joined.genre.includes(n)))
  assert.equal(joined.evidence,original.evidence)
  assert.ok(!joined.completeKinds?.length)
 }
})
test('story, emotional story and choices remain distinct, picker mirrors search',()=>{
 for(const [query,label] of [['story-driven games','Story Rich'],['emotional story','Emotional Story'],['choices matter','Choices Matter'],['visual novel','Visual Novel'],['cinematic visuals','Cinematic Visuals'],['atmospheric','Atmosphere']]){
  const result=run(query)
  assert.deepEqual(new Set(result.picks.map(m=>m.id)),term(label).ids,query+result.message)
  assert.deepEqual(run('',[term(label).filter(false)]).picks.map(m=>m.id),result.picks.map(m=>m.id))
 }
 assert.equal(run('story-driven games').picks.length,32)
 assert.deepEqual(run('no story rich').picks,[])
 assert.deepEqual(run('story rich',[term('Choices Matter').filter(true)]).picks,[])
})
test('uncertain matches are separate and retain every exclusion',()=>{
 assert.match(run('a great story like The Last of Us, but not horror').message,/reference separately/)
 for(const query of ['a great story, but not horror','cinematic + atmospheric, no horror']){
  const r=run(query)
  console.log(query,r.message,r.summary,r.unknown?.map(m=>m.name))
  assert.deepEqual(r.picks,[])
  assert.ok(r.unknown?.length)
  for(const m of r.unknown){
   assert.ok(!(m.flags&256)&&!index.horror.has(m.id)&&m.unverified)
   for(const t of query.startsWith('cinematic')?['Cinematic Visuals','Atmosphere']:['Story Rich'])assert.ok(term(t).ids.has(m.id))
  }
 }
})
test('blends, title, typo, and picker intersection',()=>{
 assert.equal(run('Portal 2').picks[0].id,620)
 assert.equal(run('Stardwe Valley').picks[0].id,413150)
 assert.equal(run('Her Story').picks[0].id,368370)
 assert.equal(run('Action + Horror + Comedy no PvP').picks.length,1015)
 const r=run('story rich + choices matter + RPG')
 assert.ok(r.picks.some(m=>m.id===1086940),r.message)
 assert.deepEqual(run('Portal 2',[term('Story Rich').filter(false)]).picks,[])
 assert.equal(run('story rich no horor').suggestion,'story rich no horror')
 assert.equal(run('story-driven games, but not horror').unknown.length,19)
 assert.ok(run('story rich under $10').picks.every(m=>m.cost!=null&&m.cost<1000))
})
