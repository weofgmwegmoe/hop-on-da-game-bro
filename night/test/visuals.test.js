import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {search} from '../public/search.js'
import {visualFor,visualIds,visualMatch} from '../public/visuals.js'
import {verifiedFit,sample} from '../public/match.js'
const {tags,rows}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
const games=new Map(rows.map(g=>[g[0],g]))
const run=(q,options={})=>search(q,{games,tags,crew:sample,browse:true,scope:'solo',...options})
const ids=r=>r.picks.map(m=>m.id)
test('every catalog AppID is documented or unknown, with distinct visual cues and direct sources',()=>{
 const shelf=run('Cinematic Visuals',{scope:'catalog'})
 const documented=rows.filter(([id])=>visualMatch(id))
 assert.equal(rows.length,215492)
 assert.equal(documented.length,26)
 assert.deepEqual(new Set(ids(shelf)),new Set(visualIds))
 assert.ok(shelf.picks.every(m=>m.catalog&&!m.ready))
 for(const [id] of documented){
  const profile=visualFor(id)
  assert.equal(profile.links[0],'https://store.steampowered.com/app/'+id+'/')
  assert.equal(profile.checked,'2026-12-20')
  assert.ok(profile.reason.length>45&&profile.features.length>=2)
 }
 assert.equal(visualMatch(1966720),null)
 assert.ok(games.get(1966720)[3]&(1<<tags.indexOf('Horror')))
 assert.ok(ids(run('Cinematic Visuals no horror')).includes(1659420))
 assert.ok(!ids(shelf).includes(1966720))
})
test('an ambiguous visual seed retains the mode, price, exclusions and source identity',()=>{
 const r=run('find me games like Silent Hill visually under $20 no PvP')
 assert.equal(r.picks.length,0)
 assert.deepEqual(new Set(r.references.map(c=>c.id)),new Set([2124490,2947440,1636440,19000]))
 const resolve=id=>run(r.references.find(c=>c.id===id).query)
 const limited=resolve(2124490)
 assert.deepEqual(ids(limited),[1693980,2947440,1332010,258520,739630,1262350,1174180])
 assert.ok(limited.picks.every(m=>m.visual&&m.cost!=null&&m.cost<2000&&!(m.flags&(1<<tags.indexOf('PvP')))))
 assert.match(resolve(19000).message,/No visual evidence/)
 assert.equal(resolve(19000).picks.length,0)
 assert.match(run('like Lethal Company visually').message,/No visual evidence/)
 assert.ok(run('like Lethal Company').picks.length>0)
 assert.deepEqual(run('like last of us visually').references.map(c=>c.id),[1888930,2531310])
})
test('visual ranking uses documented shared traits, independent of gameplay flags',()=>{
 const r=run('like TLOU part 1 visually')
 assert.equal(r.picks[0].id,2124490)
 assert.ok(r.picks.every((m,i)=>m.id!==1888930&&(!i||m.visual.points<=r.picks[i-1].visual.points)))
 assert.ok(r.picks.every(m=>m.visual.label.split(' · ').reduce((n,l)=>n+Number(l.split('+')[1]),0)===m.visual.points))
 assert.equal(visualMatch(739630,2947440),null)
 const altered=new Map(games)
 for(const id of visualIds)altered.set(id,[id,games.get(id)[1],null,0])
 assert.deepEqual(ids(run('like TLOU part 1 visually',{games:altered})),ids(r))
 assert.deepEqual(ids(run('cinematic visuals under $100',{games:altered})),[])
 assert.match(run('like TLOU part 2 visually').summary,/Part II Remastered/)
})
test('verified caps, selected genres, review minimums and unsupported constraints remain strict',()=>{
 const r=run('like Silent Hill 2 visually with 4 players')
 assert.deepEqual(ids(r),[739630])
 assert.ok(r.picks.every(m=>verifiedFit(m.id,4)))
 assert.deepEqual(ids(run('cinematic visuals for 5')),[])
 assert.deepEqual(ids(run('cinematic visuals with 90% positive')),[739630])
 assert.ok(run('cinematic visuals',{selected:['Horror']}).picks.every(m=>m.flags&(1<<tags.indexOf('Horror'))))
 assert.match(run('like Silent Hill 2 visually with crossplay').message,/crossplay/)
})
test('scenic framing and oppressive first-person scenes remain distinct',()=>{
 assert.ok(visualMatch(2215430,638230))
 assert.equal(visualMatch(1196590,638230),null)
 assert.ok(visualMatch(1196590,2677660))
 assert.ok(ids(run('like TLOU part 1 visually under $20 no PvP')).includes(1174180))
})
