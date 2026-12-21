import {readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import test from 'node:test'
import assert from 'node:assert/strict'
import {pack,unpack,readTags,mergeTags} from '../public/tag-db.js'
import {tagIndex} from '../public/tag-index.js'
import {search,aliases,usesLocalTags} from '../public/search.js'
const read=f=>readFileSync(new URL(f,import.meta.url))
const fixture=JSON.parse(read('local-tags.fixture.json'))
const base=JSON.parse(read('../public/tag-data.json'))
const {rows,tags}=JSON.parse(gunzipSync(read('../public/games.bin')))
const games=new Map(rows.map(g=>[g[0],g]))
const original=tagIndex(games,tags,aliases,base)
const make=d=>tagIndex(games,tags,aliases,mergeTags(base,original,d,games))
const index=make(pack(fixture))
const run=(q,i=index)=>search(q,{scope:'catalog',browse:true,crew:[],games,tags,index:i})
const ids=r=>r.map(m=>m.id).sort((a,b)=>a-b)
test('compact gzip round trip and bounded typed join',async()=>{
 const file=new File([gzipSync(JSON.stringify(pack(fixture)))],'tags.json.gz')
 assert.deepEqual(pack(await readTags(file)),pack(fixture))
 assert.ok(usesLocalTags(index,'include soulslike'))
 assert.ok(!usesLocalTags(index,'Give us goosebumps!'))
 assert.equal(run('include Action RPG').picks.length,10)
 assert.equal(index.importInfo.matched,4)
 assert.equal(index.importInfo.complete,3)
 assert.equal(index.assignments,original.assignments+4)
 assert.equal(index.notes.get(206440),original.notes.get(206440))
 assert.equal(index.find('soulslike')[0].count,3)
 assert.ok(run('soulslike',original).picks.every(m=>/soulslike/i.test(m.name)))
 for(const q of ['soulslike','Souls-like','include souls like','Souls-like games'])assert.deepEqual(ids(run(q).picks),[620,206440,413150],q)
 assert.deepEqual(ids(run('boss gauntlet').picks),[620])
 assert.deepEqual(ids(run('include soulslike + story rich').picks),[206440])
 assert.deepEqual(ids(run('soulslike under $9').picks).includes(206440),false)
})
test('partial and missing never count as absent. Complete absence only gives alternatives',()=>{
 for(const q of ['include soulslike exclude boss rush','souls-like without boss gauntlet','soulslike, no boss rush']){
  const r=run(q)
  assert.deepEqual(r.picks,[])
  assert.deepEqual(ids(r.unknown),[206440],q)
  assert.match(r.unknown[0].unverified,/absence/)
 }
 assert.deepEqual(ids(run('exclude soulslike').unknown),[337340])
 const partial=make({...fixture,apps:fixture.apps.map(a=>({...a,complete:false}))})
 assert.deepEqual(run('exclude soulslike',partial).picks,[])
 assert.ok(!run('exclude soulslike',partial).unknown?.length)
})
test('reject conflicts, malformed deltas, classification fields and duplicate assignments',()=>{
 for(const changed of [{rights:''},{version:2},{terms:[{id:1,label:'Mature'},{id:2,label:'Example'}]},{apps:[{appId:620,tags:[1,1]}]},{apps:[{appId:620,tags:[99]}]},{apps:[{appId:620,tags:[],complete:'yes'}]},{terms:[{id:1,label:'Story Rich'},{id:2,label:'Other'}]}])
  assert.throws(()=>make({...fixture,...changed}))
 const packed=pack(fixture);packed[5][0][0]=0
 assert.throws(()=>unpack(packed))
})
test('existing editorial and Wikidata assignments round trip without promoting completeness',()=>{
 const data={version:1,source:'Bundled public labels',revision:'pinned',rights:'See TAGS.md',terms:base.terms.map(({id,label})=>({id,label})),apps:base.apps.map(a=>({appId:a.appId,tags:[...a.genre,...a.tag]}))}
 const replay=unpack(pack(data))
 assert.equal(replay.apps.length,150)
 assert.equal(replay.apps.flatMap(a=>a.tags).length,281)
 assert.ok(replay.apps.every(a=>!a.complete))
})

test('explicit local tags take precedence over overlapping editorial phrases',()=>{
 const full=make({...fixture,terms:[...fixture.terms,{id:3,label:'Steam Cinematic'}],
  apps:[{appId:620,tags:[3]},{appId:206440,tags:[3]},{appId:413150,tags:[1]}]})
 for(const q of ['Steam Cinematic','include Steam Cinematic','include Steam Cinematic under $999'])
  assert.ok(ids(run(q,full).picks).includes(620),q)
 assert.deepEqual(ids(run('include Steam Cinematic',full).picks),[620,206440])
 assert.deepEqual(run('exclude Steam Cinematic',full).picks,[])
})
