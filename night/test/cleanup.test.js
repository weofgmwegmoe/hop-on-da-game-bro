import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {checkCatalog,isFree,supportsCoop,themeMask} from '../public/catalog.js'
import {maxGames,maxNickname,validLibrary} from '../public/limits.js'
import {encodeList,parseList} from '../public/lists.js'
import {search} from '../public/search.js'
import {handle} from '../logic.js'

const {tags}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
const flag=name=>1<<tags.indexOf(name)

test('catalog fields distinguish multiplayer, themes and free offers',()=>{
 checkCatalog(tags)
 assert.throws(()=>checkCatalog(tags.slice(1)))
 assert.equal(isFree(0,flag('Free to Play')),true)
 assert.equal(isFree(0,flag('Multiplayer')),false)
 assert.equal(themeMask&(flag('Action')|flag('Multiplayer')),flag('Action'))
 assert.equal(supportsCoop({id:730,flags:flag('Co-op')}),false)
 assert.equal(supportsCoop({id:123,flags:flag('Co-op')}),true)
})

test('horror results prioritize a ready crew over a formerly boosted game',()=>{
 const games=new Map([739630,548430].map(id=>[id,[id,'Game '+id,1000,flag('Horror')]]))
 const crew=[{name:'A',ids:[739630,548430],evidence:'ss'},{name:'B',ids:[548430],evidence:'s'}]
 const {picks}=search('horror',{games,crew,tags,scope:'crew',browse:true})
 assert.deepEqual(picks.map(m=>[m.id,m.ready]),[[548430,true],[739630,false]])
})

test('second choices can outweigh a first choice in Crew search',()=>{
 const ids=[739630,548430,620]
 const games=new Map(ids.map(id=>[id,[id,'Game '+id,1000,flag('Horror')]]))
 const crew=[[739630,548430],[620,548430]].map((ranking,i)=>({
  name:'Player '+i,ids,evidence:'sss',vote:ranking[0],ranking
 }))
 const {picks}=search('horror',{games,crew,tags,scope:'crew',browse:true})
 assert.equal(picks[0].id,548430)
 assert.equal(picks[0].points,4)
 assert.equal(picks[0].votes,2)
})

test('profiles and exchange files agree on nickname and library limits',async()=>{
 const storage=new Map()
 storage.put=storage.set
 const save=player=>handle(storage,{action:'save',player,groups:[]})
 const player={mine:true,name:'a'.repeat(maxNickname),ids:Array.from({length:maxGames},(_,i)=>i+1)}
 assert.equal((await save(player)).ok,true)
 assert.deepEqual(parseList(encodeList(player)).ids,player.ids)
 for(const invalid of [{...player,name:player.name+'x'},{...player,ids:[...player.ids,maxGames+1]}]){
  assert.equal((await save(invalid)).status,400)
  assert.throws(()=>encodeList(invalid))
 }
 for(const id of [0,-1,2**31,1.5,'1'])assert.equal(validLibrary([id]),false)
})
