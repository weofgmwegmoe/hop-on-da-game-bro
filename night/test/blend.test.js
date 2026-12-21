import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {search,aliases} from '../public/search.js'

const {tags,rows}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
const games=new Map(rows.map(g=>[g[0],g]))
const blend=['Action','Horror','Funny']
const mask=parts=>parts.reduce((n,t)=>n|(1<<tags.indexOf(t)),0)
const run=(q,selected=[],extra={})=>search(q,{games,tags,crew:[],browse:true,selected,...extra})
const ids=result=>result.picks.map(m=>m.id)

test('all 23 picker tags have distinct populated catalog bits',()=>{
 assert.deepEqual(Object.keys(aliases).sort(),tags.slice(7).sort())
 for(const tag of Object.keys(aliases))assert.ok(rows.some(g=>g[3]&mask([tag])))
})
test('one, subset and Party Game do not meet all three required tags',()=>{
 const fixture=new Map([['Horror'],['Action','Horror'],['Action','Horror','Party Game'],blend,[...blend,'PvP']].map((ts,i)=>[i+1,[i+1,'Example '+i,100,mask(ts)]]))
 assert.deepEqual(ids(run('',blend,{games:fixture})),[4,5])
 assert.deepEqual(ids(run('Action + Horror + Comedy no PvP',[],{games:fixture})),[4])
 assert.match(run('no PvP',['PvP']).message,/exclusion/)
 assert.match(run('', ['Comedy']).message,/unavailable/)
})
test('text and picker match the full bit intersection, preserving exclusions and ownership',()=>{
 const expected=rows.filter(g=>(g[3]&mask(blend))===mask(blend)&&!(g[3]&mask(['PvP']))).map(g=>g[0])
 const picked=ids(run('no PvP',blend))
 assert.deepEqual(new Set(picked),new Set(expected))
 assert.deepEqual(picked,ids(run('Action + Horror + Comedy no PvP')))
 assert.equal(picked.length,1015)
 assert.ok(picked.includes(1966720))
 assert.deepEqual(ids(run('what do we all own?',blend)),[])
})
test('relax only one opted-in tag and preserve size, budget, exclusions',()=>{
 const q='for 4 under $15 no PvP',selected=[...blend,'Racing']
 assert.deepEqual(ids(run(q,selected)),[])
 assert.deepEqual(ids(run(q,selected,{omit:'Racing'})),[1966720])
 assert.deepEqual(ids(run('for 4 under $9 no PvP',selected,{omit:'Racing'})),[])
 assert.deepEqual(ids(run('for 5 under $15 no PvP',selected,{omit:'Racing'})),[])
})
