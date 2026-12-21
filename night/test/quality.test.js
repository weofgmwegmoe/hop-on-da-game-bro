import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {search,aliases} from '../public/search.js'
import {tagIndex} from '../public/tag-index.js'
const read=name=>readFileSync('public/'+name)
const {rows,tags}=JSON.parse(gunzipSync(read('games.bin')))
const games=new Map(rows.map(g=>[g[0],g]))
const index=tagIndex(games,tags,aliases,JSON.parse(read('tag-data.json')))
const prompt="Emotional story with cinematic visuals, but nothing scary. Under $20."
const run=(q,ai=null,opts={})=>search(q,{games,tags,index,crew:[],browse:true,scope:'solo',...opts},ai)
import {rankStories} from '../gemini.js'
import {storyPlan} from '../public/search.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('conversational story search preserves price, exclusion and evidence gaps',()=>{
 const r=run(prompt)
 console.log(r.summary,r.unknown.map(m=>[m.name,m.cost,m.unverified]))
 assert.deepEqual(r.picks,[])
 assert.equal(r.unknown.length,4)
 assert.ok(r.unknown.every(m=>m.cost!=null&&m.cost<2000&&!(m.flags&256)&&!index.horror.has(m.id)&&m.unverified.includes('horror absence')))
 assert.ok(r.unknown[0].reason.includes('Emotional'))
 assert.ok(run(prompt,null,{priority:'visual'}).unknown[0].reason.includes('frontier'))
 assert.equal(run(prompt.replace('20','9.99')).unknown.length,0)
 assert.equal(run(prompt.replace('20','10')).unknown.length,2)
 assert.equal(run(prompt.replace('’',"'")).unknown.length,4)
 assert.ok(!storyPlan(prompt+' No jump scares.'))
 assert.deepEqual(run('story rich with guaranteed 4K support').picks,[])
 assert.deepEqual(run('adventure under €20').picks,[])
})
test('ordinary solo entry points',()=>{
 for(const [q,id] of [['Portal 2',620],['Stardwe Valley',413150],['Her Story',368370]])assert.equal(run(q).picks[0].id,id)
 for(const q of ['Give us goosebumps!','make me laugh','a brain teaser'])assert.deepEqual(run(q).picks,[],q)
 const budget=run('something to unwind under $10')
 assert.match(budget.summary,/Not checked.*unwind/)
 assert.ok(budget.picks.length&&budget.picks.every(m=>m.cost!=null&&m.cost<1000))
 for(const [q,t] of [['Horror','Horror'],['Relaxing under $10','Relaxing'],['Comedy','Funny'],['Puzzle','Puzzle']]){
  const r=run(q)
  assert.ok(r.picks.length&&r.picks.every(m=>m.flags&1<<tags.indexOf(t)),q)
 }
 assert.equal(run('Action + Horror + Comedy no PvP').picks.length,1015)
})
test('one public evidence comparison, only a permutation can change ranking',async()=>{
 const {ids}=run(prompt),order=[...ids].reverse()
 const assets=async name=>JSON.parse(read(name))
 const input={ids,emotional:true,cinematic:true,extra:'private-name'}
 const compare=get=>rankStories(input,'dummy',assets,get)
 const mock=o=>async(url,init)=>{
  const sent=JSON.parse(init.body).contents[0].parts[0].text
  assert.ok(!sent.includes('private-name')&&!sent.includes('wreck me'))
  assert.deepEqual(JSON.parse(sent).candidates.map(c=>c.id),ids)
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(o)}]}}]})
 }
 const success=await compare(mock(order))
 assert.deepEqual(success.order,order)
 assert.deepEqual(run(prompt,null,{rerank:success.order}).unknown.map(m=>m.id),order)
 for(const rejected of [await compare(mock([...ids,620])),await compare(mock(ids.map(()=>ids[0]))),await compare(mock({order,claims:'safe'})),await compare(async()=>{throw Error()}),await compare(async()=>new Response(null,{status:429})),await rankStories(input,'',assets,mock(order))]){
  assert.ok(rejected.reason)
  assert.deepEqual(run(prompt,null,{rerank:rejected.order}).unknown.map(m=>m.id),ids)
 }
})

test('unindexed content stays unknown and exclusions never become browsing',()=>{
 for(const q of ['18+','adult games','sexual content','NSFW','nudity'])assert.equal(run(q).content,'browse')
 for(const q of ['no mature content','adventure without nudity','avoid adult games'])assert.equal(run(q).content,'exclude')
})