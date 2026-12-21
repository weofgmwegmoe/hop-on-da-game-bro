import test from 'node:test'
import assert from 'node:assert/strict'
import {artIds} from '../public/data/display.js'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {search,parseLocal} from '../public/search.js'
const {rows,tags}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
const games=new Map(rows.map(g=>[g[0],g]))
const run=(q,selected=[])=>search(q,{games,tags,scope:'catalog',browse:true,crew:[],selected})
test('exact titles, aliases and transposition',()=>{
 for(const [q,id] of [['620',620],['TLOU 1',1888930],['Stardwe Valley',413150],['Baldurs Gate 3',1086940],['Subnautcia',264710]])assert.equal(run(q).picks[0].id,id)
 assert.equal(run('Alone in the Dark').picks[0].name.toLowerCase(),'alone in the dark')
})
test('title constraints and picker intersect before ranking',()=>{
 assert.equal(run('Portal 2 no horror').picks[0].id,620)
 assert.deepEqual(run('Portal 2 no puzzle').picks,[])
 assert.deepEqual(run('Portal 2',['Horror']).picks,[])
 assert.deepEqual(run('Portal 2 under $15 total').picks,[])
})
test('unknown never means verified absent or No Horror',()=>{
 assert.deepEqual(parseLocal('no jump scares').exclude,[])
 const r=run('I want to explore an abandoned town with no jump scares')
 assert.deepEqual(r.picks,[])
 assert.match(r.summary,/Not checked.*abandoned town/)
 assert.ok(r.unknown.length&&r.unknown.every(m=>m.unverified==='jump scares'&&m.flags&1<<28))
 const explicit=run('exploration with no jump scares')
 assert.ok(explicit.unknown.length&&explicit.unknown.every(m=>m.unverified==='jump scares'&&m.flags&1<<28))
 assert.match(run('no jump scares').summary,/Unknown/)
})
test('status, price and exclusions survive both reference choices',()=>{
 const r=run('like The Last of Us visually, under $15, not early access')
 assert.equal(r.references.length,2)
 for(const c of r.references){
  const x=run(c.query+' no PvP')
  assert.deepEqual(x.picks,[])
  assert.ok(x.unknown.length&&x.unknown.every(m=>m.visual&&m.cost!=null&&m.cost<1500&&!(m.flags&1<<20)&&m.unverified.includes('Early Access')))
 }
})
test('atmosphere suggestions retain documented reasons and hard exclusions',()=>{
 assert.deepEqual(run('a story that makes you feel alone without being scary').picks,[])
 for(const q of ['something with the mood of Silent Hill but not horror']){
  const r=run(q)
  assert.ok(r.picks.length&&r.picks.every(m=>m.reason&&!(m.flags&256)))
 }
})
test('art stays local and broken covers retain accessible titles',()=>{
 const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
 const art=app.slice(app.indexOf('function art('),app.indexOf('async function api('))
 assert.match(art,/aria-label=.*title/)
 assert.match(art,/coverTitle.*title/)
 assert.match(art,/target\.remove\(\)/)
 assert.doesNotMatch(art,/https?:|slice\(0,2\)/)
})

test('art manifest matches every shipped cover exactly once',()=>{
 const files=readdirSync(new URL('../public/art/',import.meta.url))
 assert.deepEqual(artIds.map(id=>id+'.jpg').sort(),files.sort())
})
