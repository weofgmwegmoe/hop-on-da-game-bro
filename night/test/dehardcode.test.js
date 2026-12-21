import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {correction,semanticInput} from '../public/search.js'
import {lookup} from '../public/title-index.js'

test('production search has no legacy title, mood, typo or AppID shortcuts',()=>{
 const legacy=/last of us|tlou|silent hill|portal\b|stardew|poratl|horor|puzzel|stratgey|souls[ -]?like|goosebumps|unwind|brain teaser|cozy vibes|lonely|abandoned town|feel alone|wreck me|make me cry|adrenaline rush|wind down|make me laugh|1888930|2531310/i
 const id=/\b(?:app_?id|id)\s*(?:={2,3}|!={1,2})\s*\d{2,}|\b(?:has|get)\(\d{3,}\)|^\s*\d{3,}:\s*['"[]|\[\d{3,}(?:,\s*\d{3,})+\]\.(?:includes|indexOf)\((?:app_?id|id)\)/im
 for(const folder of ['public','semantic']){
  for(const file of readdirSync(folder).filter(name=>/\.(?:m?js|py)$/.test(name))){
   const path=folder+'/'+file
   const source=readFileSync(path,'utf8')
   assert.doesNotMatch(source,legacy,path)
   assert.doesNotMatch(source,id,path)
  }
 }
})

test('spelling and initials follow a previously unseen catalog',()=>{
 const games=new Map([[1,[1,'Quorvane Skies Part II']],[2,[2,'Violet Orchard Road Part IV']]])
 const opts={games,tags:['Tessellation']}
 assert.equal(correction('quoravne',opts),'quorvane')
 assert.equal(correction('tesselation under $17',opts),'tessellation under $17')
 assert.equal(correction('quorvane',opts),'quorvane')
 assert.equal(lookup(games,'VOR 4',true)[0][0],2)
 assert.equal(correction('quoravne',{games:new Map()}),'quoravne')
})

test('retrieval receives only positive terms while filters retain their own fields',()=>{
 assert.deepEqual(semanticInput('3D space travel for 5 players below $19.50 each without horror'),
  {players:5,terms:'3d space travel'})
 assert.deepEqual(semanticInput('adventure without scary and no shooters'),{players:null,terms:'adventure'})
})
