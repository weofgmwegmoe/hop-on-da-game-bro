import test from 'node:test'
import assert from 'node:assert/strict'
import {roomOutcome} from '../public/voting.js'
import {roomPlan} from '../public/match.js'
import {handle} from '../logic.js'

const id=548430,other=413150
const member=(name,ranking,evidence='Ms')=>({name,ids:[id,other],ranking,evidence})
const player=member('Host',[id]),guest=member('Guest',[id])
const games=new Map([[id,[id,'Synthetic',1299,2]],[other,[other,'Other',null,2]]])
const result=(players,catalog=games)=>roomPlan({players,outcome:roomOutcome(players)},catalog,'2026-01-02')
test('only a completed unique non-vetoed ranked result produces a plan',()=>{
 assert.equal(result([player]),null)
 assert.equal(result([player,member('Guest',[])]),null)
 assert.equal(result([player,member('Guest',[other])]),null)
 assert.equal(result([player,{...guest,veto:id}]),null)
 const ranked=result([member('Host',[id,other]),member('Guest',[other,id]),member('Third',[id])])
 assert.equal(ranked.m.id,id)
 assert.match(ranked.preview,/3 of 3 ranked this game · 8 points/)
 assert.ok(!/Host|Guest|Third/.test(ranked.preview))
 const veto=result([member('Host',[id,other]),member('Guest',[id]),{...member('Third',[other]),veto:id}])
 assert.equal(veto.m.id,other)
})
test('shared, installed, partial, legacy and unknown caps cannot claim readiness',()=>{
 for(const evidence of ['2s','is','ms',null]){
  const plan=result([player,member('Guest',[id],evidence)])
  assert.equal(plan.heading,'Vote winner')
  assert.match(plan.preview,/Total unavailable/)
  assert.doesNotMatch(plan.preview,/\$0|We’re playing/)
 }
 const absent={name:'Partial',ids:[],ranking:[id],complete:false}
 assert.match(result([player,absent]).preview,/Total unavailable/)
 const unknown=9999999
 const plan=result([player,guest].map(p=>({...p,ids:[unknown],ranking:[unknown],evidence:'s'})),new Map([[unknown,[unknown,'Unknown',null,2]]]))
 assert.equal(plan.heading,'Vote winner')
 assert.match(plan.preview,/Player limit unknown/)
 assert.match(plan.preview,/\$0 additional cost/)
})
test('snapshot purchase totals are dated estimates or unavailable',()=>{
 const missing={ids:[],ranking:[id],complete:true,confirmedFull:true,evidence:''}
 assert.match(result([player,guest,missing,missing]).preview,/2 additional copies needed · Estimated \$25.98 total before tax · US snapshot 2026-01-02/)
 assert.match(result([player,missing],new Map([[id,[id,'Synthetic',null,2]]])).preview,/Total unavailable/)
})
test('room ignores fabricated outcomes and ballots in create and join, rejects outsiders',async()=>{
 const db=new Map()
 db.put=(k,v)=>db.set(k,v)
 db.list=({prefix})=>new Map([...db].filter(([k])=>k.startsWith(prefix)))
 db.setAlarm=()=>{}
 const call=(action,uid,data={})=>handle(db,{action,uid,name:'Room',outcome:{state:'winner'},...data},1700000000000)
 await call('create','a',{player})
 const joined=await (await call('join','b',{player:guest})).json()
 assert.equal(joined.outcome.cast,0)
 assert.equal((await call('vote','outsider',{id})).status,403)
 await call('vote','a',{id})
 const voted=await (await call('vote','b',{id})).json()
 assert.equal(voted.outcome.state,'winner')
 assert.equal(voted.outcome.leaders[0].points,6)
})
