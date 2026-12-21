import test from 'node:test'
import assert from 'node:assert/strict'
import {search,refine,carryFilters} from '../public/search.js'
import {compare,roomPlan} from '../public/match.js'
import {handle,steam} from '../logic.js'
import {askGemini} from '../gemini.js'
const games=new Map([[620,[620,'Portal',500,128]],[548430,[548430,'Portal Two',700,128]],[31,[31,'Portal Three',700,384]]])
const run=q=>search(q,{games,tags:[...Array(7),'Puzzle','Horror'],crew:[],scope:'solo',browse:true})
test('typo correction requires selection and retains the complete request',()=>{
 const r=run('puzzel no horor under $8 each')
 assert.deepEqual(r.picks,[])
 assert.equal(r.suggestion,'puzzle no horror under $8 each')
 assert.equal(run(r.suggestion).picks.length,2)
})
test('ambiguity, exact reference, shared evidence and absent reference',()=>{
 assert.equal(run('like porta').references.length,3)
 const r=run('like Portal no horror under $8 each')
 assert.deepEqual(r.picks.map(m=>m.id),[548430])
 assert.equal(r.picks[0].sharedMask,128)
 assert.match(run('like abcxyz').message,/not indexed/)
 assert.match(run('abcxyz').message,/not understood/)
})
test('follow-ups retain exclusions and budget units',()=>{
 for(const unit of ['per copy','total']){
  const q=refine('like Portal under $10 '+unit,'without horror')
  const next=refine(q,'now under $8')
  assert.equal(carryFilters(next),'no Horror under $8 '+unit)
  assert.equal(run(next).picks.length,unit==='total'?0:1)
 }
})
test('unavailable or incomplete evidence cannot establish a purchase or free seat',()=>{
 for(const person of [{visibility:'private',ids:[620],evidence:'s'},{visibility:'partial',ids:[],complete:true,confirmedFull:true,evidence:''},{ids:[],access:{620:'buy'}}]){
  const row=compare(games.get(620),[person,{ids:[620],evidence:'s'}])
  assert.equal(row.cost,null)
  assert.equal(row.owned,1)
  assert.deepEqual(row.needed,[])
 }
})
test('only the current host may select a tied leader and edits invalidate it',async()=>{
 const db=new Map()
 db.put=(k,v)=>db.set(k,v)
 db.list=()=>new Map([...db].filter(([k])=>k.startsWith('p:')))
 db.setAlarm=()=>{}
 const call=(action,uid,id,revision)=>handle(db,{action,uid,id,revision,name:'Room',player:{name:uid,ids:[620,548430,31],evidence:'sss'}})
 await call('create','Alice')
 await call('join','Bob')
 await call('vote','Alice',620)
 const tie=await (await call('vote','Bob',548430)).json()
 assert.equal(roomPlan(tie,games),null)
 for(const [uid,id,rev,status] of [['Bob',620,tie.revision,403],['Alice',31,tie.revision,409],['Alice',620,'old',409]])
  assert.equal((await call('resolve',uid,id,rev)).status,status)
 await call('resolve','Alice',620,tie.revision)
 const snapshot=await (await call('poll','Bob')).json()
 const plan=roomPlan(snapshot,games)
 assert.match(plan.preview,/Host broke a tie/)
 assert.doesNotMatch(plan.preview,/Alice|Bob/)
 assert.equal((await call('resolve','Alice',548430,snapshot.revision)).status,409)
 assert.equal((await (await call('vote','Bob',548430)).json()).outcome.state,'tie')
})
test('provider failures use injected fixtures only',async()=>{
 for(const [key,status,reason,code] of [['',0,'local',503],['fixture',403,'auth',502],['fixture',429,'quota',429],['fixture',0,'unavailable',504]]){
  let requests=0
  const fake=async(_,opts)=>{
   requests++
   if(status)return new Response(null,{status})
   await new Promise(resolve=>setTimeout(resolve,20))
   opts.signal.throwIfAborted()
  }
  assert.equal((await askGemini('horror',key,fake,1)).reason,reason)
  assert.equal((await steam('76560000000000000',key,fake,1)).status,code)
  assert.equal(requests,key?2:0)
 }
})