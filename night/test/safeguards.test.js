import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,crewPoll,groupPricing,maxQuoteAge,picksForView,roomPlan} from '../public/match.js'
import {search} from '../public/search.js'

const now=Date.parse('2026-01-02T00:10:00.000Z')
const at=delta=>new Date(now+delta).toISOString()
const stamp='2025-12-02'
const id=548430, packageId=900012, edition='Synthetic standard'
const expected={id,packageId,edition,verified:true}
const url=key=>'https://store.steampowered.com/sub/'+key+'/'
const quote={id,packageId,edition,currentCents:1299,region:'US',currency:'USD',store:'Steam',
 available:true,url:url(packageId),observedAt:at(-1000),expiresAt:at(1000)}
const owned=(key=id)=>({ids:[key],evidence:'s'})
const missing={ids:[],complete:true,confirmedFull:true,evidence:''}
const lineup=[owned(),owned(),missing,missing]
function plan(key,crew,price=1500,input,day=stamp){
 const outcome={state:'winner',total:crew.length,leaders:[{id:key,votes:crew.length,points:3*crew.length}]}
 return roomPlan({players:crew,outcome},new Map([[key,[key,'Synthetic game',price,2]]]),day,input)
}
const priceCase=(change={},mapping=expected)=>plan(id,lineup,1500,{now,expected:mapping,quote:{...quote,...change}})

test('four players, two confirmed gaps, fresh $12.99 US package gives $25.98 before tax',()=>{
 const p=priceCase()
 assert.deepEqual(p.totals,{exactCents:2598,estimateCents:3000})
 assert.equal(p.m.ready,false)
 assert.equal(p.heading,'Vote winner')
 assert.match(p.preview,/\$25\.98 total before tax/)
 assert.doesNotMatch(p.preview,/30\.00/)
 assert.equal(priceCase({expiresAt:at(1)}).totals.exactCents,2598)
})
for(const [label,change] of Object.entries({
 'wrong package with consistent URL':{packageId:900013,url:url(900013)},
 'wrong region only':{region:'CA'},
 'wrong currency only':{currency:'CAD'},
 'wrong edition only':{edition:'Deluxe'},
 'wrong game':{id:620},
 'wrong checkout link':{url:url(900013)},
 'unavailable package':{available:false},
 'wrong store':{store:'Other'},
 'exact expiration':{expiresAt:at(0)},
 'already expired':{expiresAt:at(-1)},
 'age boundary despite fresh fetch':{observedAt:at(-maxQuoteAge),fetchedAt:at(0)},
 'future observation':{observedAt:at(1)},
 'missing observation':{observedAt:undefined},
 'malformed expiry':{expiresAt:'invalid'},
 'zero placeholder':{currentCents:0},
 'fractional cents':{currentCents:12.99}
})){
 test(label+' cannot authorize a total',()=>{
  const p=priceCase(change)
  assert.equal(p.totals.exactCents,null)
  assert.match(p.preview,/Estimated \$30\.00 total before tax · US snapshot 2025-12-02/)
  assert.doesNotMatch(p.preview,/25\.98/)
 })
}
test('no trusted mapping, no date, or no price never produces a current quote',()=>{
 assert.equal(priceCase({},{...expected,verified:false}).totals.exactCents,null)
 const p=plan(id,lineup)
 assert.equal(p.totals.exactCents,null)
 for(const x of [plan(id,lineup,null),plan(id,lineup,1500,undefined,'2025-02-30')]){
  assert.match(x.preview,/Total unavailable/)
  assert.doesNotMatch(x.preview,/\$/)
 }
 assert.equal(crewPoll([p.m]),'')
 assert.match(crewPoll([p.m],stamp),/2025-12-02/)
})
for(const [kind,key,count] of [['unknown',9999999,4],['estimated',550,4],['incompatible',620,4]]){
 test(kind+' cap keeps zero missing cost separate from crew fit',()=>{
  const crew=Array.from({length:count},()=>owned(key))
  const p=plan(key,crew)
  assert.equal(p.m.owned,count)
  assert.equal(p.totals.exactCents,0)
  assert.equal(p.m.fits,false)
  assert.equal(p.m.ready,false)
  assert.deepEqual(picksForView([p.m],'Ready now'),[])
  assert.equal(crewPoll([p.m],stamp),'')
  assert.equal(p.heading,'Vote winner')
  assert.match(p.condition,kind==='incompatible'?/does not fit/:/Confirm the player limit/)
  const games=new Map([[key,[key,'Fixture',1299,2]]])
  const answer=search('co-op',{crew,games,tags:[],scope:'crew',browse:true})
  assert.equal(answer.picks.length,0)
 })
}
test('unknown seats block both estimates and quotes, including possible guest access',()=>{
 for(const person of [{...missing,visibility:'private'},{ids:[],complete:false},
    {ids:[id],evidence:'i'},{ids:[id],evidence:'4'}]){
  const pick=compare([id,'Fixture',1500,2],[owned(),person])
  assert.deepEqual(groupPricing(pick,stamp,{now,expected,quote}),{exactCents:null,estimateCents:null})
  assert.equal(pick.ready,false)
 }
 const pair=plan(1426210,[owned(1426210),{ids:[1426210],evidence:'i'}])
 assert.equal(pair.m.states[1],'Installed')
 assert.match(pair.preview,/Total unavailable/)
 assert.doesNotMatch(pair.preview,/\$0/)
})
