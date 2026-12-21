import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {mergeSummaries} from '../tools/import-reviews.mjs'
import {search} from '../public/search.js'
import {reviewFor} from '../public/match.js'

const fixture={appid:620,observedAt:'2025-01-02T00:00:00.000Z',source:'https://store.steampowered.com/app/620/#app_reviews_hash',
 scope:'steam-all-languages-default-filter-v1',total_positive:25,total_negative:3,total_reviews:28}
const now=Date.UTC(2025,0,3)
test('offline review candidate validates exact aggregates, IDs, provenance and recency',()=>{
 const merge=(a,existing=[])=>mergeSummaries(a,new Set([620]),now,existing)
 const rows=merge([fixture])
 assert.deepEqual(rows,[[620,25,3,28,fixture.observedAt]])
 assert.throws(()=>merge([fixture],rows))
 assert.throws(()=>merge([fixture,fixture]))
 assert.throws(()=>merge(Array(51).fill(fixture)))
 for(const bad of [{appid:0},{appid:621},{scope:'other'},{source:fixture.source.replace('620','621')},
  {total_positive:24},{total_reviews:0},{total_negative:2.5},{reviews:[]},{author:'example'},
  {observedAt:'2025-01-04T00:00:00.000Z'},{observedAt:'unknown'}])assert.throws(()=>merge([{...fixture,...bad}]))
 const updated=merge([{...fixture,observedAt:new Date(now).toISOString()}],rows)
 assert.equal(updated.length,1)
 assert.equal(rows[0][4],fixture.observedAt)
 assert.equal(reviewFor(620),undefined)
})
test('CLI stages only a fresh candidate, rejects extra fields and never prints input',()=>{
 const dir=mkdtempSync(join(tmpdir(),'review-test-'))
 try{
  const input=join(dir,'test.json'),out=join(dir,'candidate.js')
  const run=()=>spawnSync(process.execPath,[fileURLToPath(new URL('../tools/import-reviews.mjs',import.meta.url)),input,out],{encoding:'utf8'})
  writeFileSync(input,JSON.stringify([{...fixture,text:'FORBIDDEN_DATA'}]))
  const bad=run()
  assert.equal(bad.status,1)
  assert.ok(!(bad.stderr+bad.stdout).includes('FORBIDDEN_DATA'))
  writeFileSync(input,JSON.stringify([fixture]))
  assert.equal(run().status,0)
  const original=readFileSync(out,'utf8')
  assert.match(original,/\[620,25,3,28,/)
  assert.equal(run().status,1)
  assert.equal(readFileSync(out,'utf8'),original)
 }finally{rmSync(dir,{recursive:true,force:true})}
})
test('coverage uses the actual pre-threshold candidate pool, even at zero results',()=>{
 const {rows,tags}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
 const games=new Map(rows.map(g=>[g[0],g]))
 const run=q=>search(q,{scope:'catalog',crew:[],browse:true,tags,games})
 assert.deepEqual(run('100% positive').reviewPool,{known:4,total:games.size})
 const missing=run('Portal 2 with 100 reviews')
 assert.deepEqual(missing.reviewPool,{known:0,total:1})
 assert.equal(missing.picks.length,0)
 for(const q of ['horror','horror under $15','like Portal 2']){
  const raw=run(q).picks,filtered=run(q+' with 500,000 reviews')
  assert.deepEqual(filtered.reviewPool,{total:raw.length,known:raw.filter(m=>reviewFor(m.id)).length})
  assert.deepEqual(new Set(filtered.picks.map(m=>m.id)),new Set(raw.filter(m=>reviewFor(m.id)?.total>=500000).map(m=>m.id)))
 }
})
