import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,rank,crewPoll,picksForView,sample} from '../public/match.js'
import {encodeList,parseList,encode,evidenceFields} from '../public/lists.js'
import {handle} from '../logic.js'

const game=[548430,'Synthetic squad',1299,2]
const player=(name,evidence='s')=>({name,ids:[game[0]],evidence,complete:false})
const missing=name=>({name,ids:[],evidence:'',complete:true,confirmedFull:true})
const a=player('A'), b=player('B')
function checkUnknown(person){
 const crew=[a,person]
 const [m]=rank(new Map([[game[0],game]]),crew)
 assert.equal(m.unknown,1)
 assert.equal(m.copyCount,null)
 assert.equal(m.cost,null)
 assert.equal(m.ready,false)
 assert.deepEqual(m.needed,[])
 assert.equal(crewPoll([m]),'')
 for(const view of ['Ready now','One copy away','Two copies away'])assert.equal(picksForView([m],view).length,0)
}
test('01 visibility and legacy completeness cannot establish absence',()=>{
 for(const p of [{name:'B',ids:[],complete:true},{...missing('B'),complete:false,visibility:'public'},
  {...missing('B'),confirmedFull:false},{...b,evidence:undefined,complete:true},
  {...b,evidence:'ss'},player('B','i'),player('B','m')])checkUnknown(p)
 const mix=compare(game,[a,missing('C'),player('B','i')])
 assert.deepEqual(mix.needed,['C'])
 assert.equal(mix.copyCount,null)
 assert.equal(mix.cost,null)
})
test('02 shared access never supplies a simultaneous seat, explicit declarations stay separate',()=>{
 for(let i=0;i<4;i++)checkUnknown(player('B',encode(i,2)))
 checkUnknown({...missing('B'),access:{548430:'play'}})
 const m=compare(game,[a,player('B','M')])
 assert.equal(m.status,'Ready by declaration')
 assert.equal(m.ready,false)
 assert.equal(m.cost,0)
 assert.match(crewPoll([m]),/by declaration/)
})
test('03 zero additional copies survives an unknown player limit',()=>{
 const m=compare([9999999,'Synthetic',1299,2],[a,b].map(p=>({...p,ids:[9999999]})))
 assert.equal(m.cost,0)
 assert.equal(m.confidence,'Unverified')
 assert.equal(m.ready,false)
})
test('04 two confirmed gaps yield only a snapshot estimate, positive ready and free controls',()=>{
 const m=compare(game,[a,b,missing('C'),missing('D')])
 assert.equal(m.copyCount,2)
 assert.equal(m.cost,2598)
 assert.match(crewPoll([m],'2026-01-02'),/25\.98 estimated total/)
 assert.equal(m.ready,false)
 assert.equal(compare(game,[a,b]).ready,true)
 assert.equal(compare([548430,'Free fixture',0,64],[a,{ids:[]}]).ready,true)
 assert.ok(rank(new Map([[548430,game]]),sample)[0].ready)
})
test('05 unavailable price cannot imply zero, malformed sources cannot upgrade old lists',()=>{
 const m=compare([548430,'Synthetic',null,2],[a,missing('B')])
 assert.equal(m.copyCount,1)
 assert.equal(m.cost,null)
 assert.deepEqual(evidenceFields({...b,evidence:'X'}),{})
 assert.deepEqual(evidenceFields({...b,ids:[548430,548430],evidence:'ss'}),{})
 const old=parseList(JSON.stringify({name:'B',ids:[548430],complete:true,format:'hop-on-library/1'}))
 checkUnknown(old)
})
test('mixed evidence survives private file and account round trips without unrelated fields',async()=>{
 const p={name:'Mixed',ids:[1,2,3,4],complete:true,confirmedFull:true,evidence:'siM2',mine:true,extra:'omit'}
 const file=parseList(encodeList(p))
 assert.equal(file.evidence,p.evidence)
 assert.equal(file.extra,undefined)
 const storage=new Map()
 const now=1700000000000
 await handle({put:(k,v)=>storage.set(k,v)},{action:'save',player:p,groups:[]},now)
 const result=await handle(storage,{action:'restore'},now)
 const {me}=await result.json()
 assert.equal(me.evidence,p.evidence)
 assert.equal(me.extra,undefined)
 assert.equal(me.confirmedFull,true)
})
