import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {steam} from '../logic.js'
import {addDatasetReviews,reviewFor} from '../public/match.js'
import {discover,discoveryIndex,recommendations,sortDiscovery} from '../public/discovery.js'
import {aliases} from '../public/search.js'
import {tagIndex} from '../public/tag-index.js'

const load=file=>JSON.parse(gunzipSync(readFileSync(new URL('../public/'+file,import.meta.url))))
const {rows,tags}=load('games.bin')
const games=new Map(rows.map(g=>[g[0],g]))
const db=discoveryIndex(games,tags,load('discovery.bin'))
addDatasetReviews(db.reviews)
const index=tagIndex(games,tags,aliases)
const run=(raw,selected=[])=>discover(raw,{games,tags,index,selected,browse:true,scope:'catalog',crew:[]},db)
const labels=m=>db.names(games.get(m.id))

test('bulk data provides broad tag and review coverage without inventing missing observation dates',()=>{
 assert.ok(db.terms.length>300&&db.reviews.size>50000)
 const missing=[...db.reviews.values()].find(r=>!r.day)
 assert.ok(missing.published&&!missing.at)
 assert.ok([...games.keys()].some(id=>!reviewFor(id)))
})
test('story and visual preferences require evidence for both, with a strict price cap',()=>{
 const {picks}=run('I want a game with great visuals and a good story under $30')
 assert.ok(picks.length>100)
 for(const m of picks){
  assert.ok(m.cost!==null&&m.cost<3000)
  assert.match(m.reason,/Story Rich|Narrative|Choices Matter/)
  assert.match(m.reason,/Cinematic|Beautiful|Realistic|Stylized|Pixel Graphics|Hand-drawn/)
 }
})
test('dataset phrases, selected tags, exclusions and unsupported constraints',()=>{
 const souls=run('souls-like').picks
 assert.ok(souls.length>100&&souls.every(m=>labels(m).includes('Souls-like')))
 const {picks}=run('story rich no horror',[db.termsByName.get('rpg').filter(false)])
 assert.ok(picks.length>0&&picks.every(m=>labels(m).includes('RPG')&&!labels(m).includes('Horror')))
 assert.equal(run('great visuals with guaranteed crossplay').picks.length,0)
 assert.equal(run('Portal 2').picks[0].id,620)
 assert.ok(run('story rich under $10').picks.every(m=>m.cost!==null&&m.cost<1000))
})
test('review volume before peak, peak before unknown, title sort independent',()=>{
 const reviewed=[...db.reviews.keys()][0]
 const peak=[...db.rows.values()].find(r=>r[6]&&!reviewFor(r[0]))[0]
 const missing=[...games.keys()].find(id=>!db.rows.has(id)&&!reviewFor(id))
 const items=[{id:missing,name:'A'},{id:peak,name:'B'},{id:reviewed,name:'C'}]
 assert.deepEqual(sortDiscovery(items,'popular',db).map(m=>m.id),[reviewed,peak,missing])
 assert.deepEqual(sortDiscovery(items,'name',db).map(m=>m.name),['A','B','C'])
})
test('recommendations use only played seeds when available and exclude the entire saved library',()=>{
 const g=new Map([1,2,3,4].map(id=>[id,[id,String(id),500,0]]))
 const d=discoveryIndex(g,[],{version:1,revision:1,published:'2025-01-01',labels:['Puzzle','RPG'],rows:[1,2,3,4].map(i=>[i,[i%2],null,null,null,'',0])})
 const saved={ids:[1,2]}
 assert.deepEqual(recommendations(g,d,saved,{1:60}).picks.map(m=>m.id),[3])
 assert.deepEqual(recommendations(g,d,saved,{2:60}).picks.map(m=>m.id),[4])
 assert.deepEqual(recommendations(g,d,saved).picks.map(m=>m.id),[3,4])
})
test('a shared generic label alone is insufficient for a multi-tag profile',()=>{
 const g=new Map([1,2,3].map(id=>[id,[id,String(id),500,0]]))
 const d=discoveryIndex(g,[],{version:1,revision:1,published:'2025-01-01',labels:['Puzzle','Action'],rows:[1,2,3].map(i=>[i,i===2?[1]:[0,1],null,null,null,'',0])})
 assert.deepEqual(recommendations(g,d,{ids:[1]}).picks.map(m=>m.id),[3])
})
test('one Steam request can supply minutes, with missing and invalid playtime left out',async()=>{
 let calls=0
 const r=await steam('76561198000000000','fixture',async()=>{
  calls++
  return Response.json({response:{games:[{appid:1,playtime_forever:42},{appid:2},{appid:3,playtime_forever:-1}]}})
 })
 assert.deepEqual(await r.json(),{ids:[1,2,3],minutes:{1:42}})
 assert.equal(calls,1)
})
