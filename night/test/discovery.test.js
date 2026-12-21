import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {supportsCoop} from '../public/catalog.js'
import {steam} from '../logic.js'
import {addDatasetReviews,reviewFor} from '../public/match.js'
import {adultTag,softwareTag,mentions,discover,discoveryIndex,recommendations,sortDiscovery} from '../public/discovery.js'
import {aliases,refine} from '../public/search.js'
import {tagIndex} from '../public/tag-index.js'

const load=file=>JSON.parse(gunzipSync(readFileSync(new URL('../public/'+file,import.meta.url))))
const {rows,tags}=load('games.bin')
const games=new Map(rows.map(g=>[g[0],g]))
const db=discoveryIndex(games,tags,load('discovery.bin'))
addDatasetReviews(db.reviews)
const index=tagIndex(games,tags,aliases)
const run=(raw,selected=[])=>discover(raw,{games,tags,index,selected,browse:true,scope:'catalog',crew:[]},db)
const labels=m=>db.names(games.get(m.id))

test('loaded labels resolve singulars, plurals, punctuation and suffixes before titles',()=>{
 for(const t of db.terms)assert.ok(db.matching(t.label).includes(t.label),t.label)
 for(const [query,label] of [['zombie','Zombies'],['dinosaur','Dinosaurs'],['pirate','Pirates'],
   ['platform','Platformer'],['puzzle–platformers','Puzzle-Platformer'],['vampire','Vampires']]){
  assert.ok(db.matching(query).includes(label))
  const hits=run(query).picks
  assert.ok(hits.length>5,query)
  assert.ok(hits.every(m=>labels(m).some(t=>db.matching(query).includes(t))),query)
 }
})
test('content labels and recorded mentions cover the available fields',()=>{
 for(const label of ['Sexual Content','NSFW','Hentai','Mature','Nudity','18+'])assert.ok(adultTag.test(label))
 for(const label of ['Software','Utilities','Video Production'])assert.ok(softwareTag.test(label))
 for(const text of ['Pirates of space','Includes jump-scares.','Dinosaur'])assert.ok(mentions(text,['pirate','jumpscare','dinosaurs']))
 assert.ok(!mentions('Escape the carpet',['car']))
 assert.equal(run('Sexual Content').picks.length,0)
})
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
test('recorded tags support repeated exclusions, Beautiful and long phrases',()=>{
 const games=new Map([1,2,3].map(id=>[id,[id,id===1?'Something Beautiful':'Game '+id,100,0]]))
 const long='A Very Long Seven Word Dataset Tag'
 const db=discoveryIndex(games,tags,{version:1,revision:1,published:'2026-12-20',
  labels:['Cozy','Horror','Combat','Beautiful',long],
  rows:[[0,1],[0,2,3],[0,4]].map((keys,i)=>[i+1,keys,null,null,null,'',0])})
 const ids=q=>discover(q,{games,tags,browse:true,scope:'catalog',crew:[]},db).picks.map(m=>m.id)
 assert.deepEqual(ids('cozy without horror and without combat'),[3])
 assert.deepEqual(ids('beautiful'),[2])
 assert.deepEqual(ids('something beautiful'),[2])
 assert.deepEqual(ids(long),[3])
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

test('player searches use catalog evidence and surface uncertainty',()=>{
 const checked=(q,check)=>{
  const r=run(q)
  assert.ok(r.picks.length&&r.picks.every(check),q+' '+r.summary+' '+r.message)
  return r
 }
 checked('something scary to play with three friends',m=>labels(m).includes('Horror')&&m.mode[0]<=4&&m.mode[1]>=4)
 checked('something funny to play with friends',m=>labels(m).includes('Funny')&&m.flags&1)
 const group=checked('what should we play',m=>m.flags&1)
 assert.equal(group.picks[0],group.picks.slice().sort(db.popularity)[0])
 assert.match(checked('2 player couch co-op',m=>m.mode[0]<=2&&m.mode[1]>=2).summary,/couch/i)
 assert.match(checked('short game for tonight',m=>labels(m).includes('Short')).summary,/length.*unknown/i)
 checked('I want to build a city',m=>labels(m).includes('City Builder'))
 assert.ok(checked('soulslike',m=>labels(m).includes('Souls-like')).picks.some(m=>m.name==='ELDEN RING'))
 assert.match(run('games like minecraft but cheaper').message,/minecraft.*catalog.*building.*survival/i)
 const next='not horror co-op'
 assert.equal(refine('action',next),'action '+next)
 checked(next,m=>!labels(m).includes('Horror'))
 const related=checked('games like Lethal Company',m=>reviewFor(m.id)?.total>=100)
 assert.ok(related.picks.length<=20)
})

test('catalog rewordings preserve party size, evidence and ignored words',()=>{
 const check=(query,predicate)=>{
  const {picks,summary,message}=run(query)
  assert.ok(picks.length&&picks.every(predicate),query+' '+summary+' '+message)
  return summary
 }
 const fits=(m,n)=>m.mode&&m.mode[0]<=n&&m.mode[1]>=n
 for(const q of ['horror for four friends','spooky game for me and 3 mates']){
  check(q,m=>fits(m,4)&&labels(m).some(t=>t.includes('Horror')))
 }
 assert.match(check('couch co-op for two people',m=>fits(m,2)&&supportsCoop(m)),/Not checked.*couch/)
 assert.match(check('quick game before bed',m=>labels(m).includes('Short')),/Not checked.*before bed.*length unknown/)
 check('a game where I can make my own town',m=>labels(m).includes('City Builder'))
 check('souls like games',m=>labels(m).includes('Souls-like'))
 const missing=run('something like minecraft but free')
 assert.match(missing.message,/minecraft.*not in this catalog.*free Building.*free Survival/i)
 assert.deepEqual(missing.picks,[])
 assert.match(check('got any good games',m=>m.flags&1),/Popular multiplayer.*Not checked.*got any/)
 check('unusual co-op under $15 no horror',m=>m.cost!==null&&m.cost<1500&&supportsCoop(m)&&!labels(m).includes('Horror'))
 for(const q of ['mystery for 99 players','anything under $0','funny without unidentifiedthing','games we own']){
  assert.equal(run(q).picks.length,0,q)
 }
})

test('saved-only similarity ranks inside the library before taking the top 20',()=>{
 const query='games like Lethal Company'
 const options={games,tags,index,browse:true,scope:'catalog',crew:[]}
 const first=discover(query,options,db).picks
 assert.equal(first.length,20)
 const shown=new Set(first.map(m=>m.id))
 const remaining=new Set([...db.reviews.keys()].filter(id=>!shown.has(id)))
 const next=discover(query,{...options,saved:remaining},db).picks
 assert.ok(next.length&&next.every(m=>remaining.has(m.id)))
 const saved=new Set([next[0].id])
 assert.deepEqual(discover(query,{...options,saved},db).picks.map(m=>m.id),[...saved])
})
