import test from 'node:test'
import assert from 'node:assert/strict'
import {askGemini} from '../gemini.js'
import {handle} from '../logic.js'
import {randomUUID} from 'node:crypto'

test('Gemini accepts only the allowlisted schema and returns local fallback reasons',async()=>{
 const key=randomUUID()
 const valid={understood:true,filters:['Horror'],exclude:[],budget:null,coop:false,free:false,
  owned:false,missing:false,each:false,inclusive:true}
 const mock=data=>async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(data)}]}}]})
 const result=await askGemini('scary games',key,mock(valid))
 assert.deepEqual(result.intent,valid)
 for(const invalid of [{...valid,filters:['imaginary']},{...valid,price:7},{...valid,budget:-1}]){
  const out=await askGemini('scary games',key,mock(invalid))
  assert.ok(!out.intent&&out.reason==='unclear')
 }
 const quota=await askGemini('scary games',key,async()=>new Response(null,{status:429}))
 assert.equal(quota.reason,'quota')
 const failure=await askGemini('scary games',key,async()=>{throw Error('synthetic')})
 assert.deepEqual(failure,{reason:'unavailable'})
})
test('daily Gemini reservations remain limited across testers and reset next day',async()=>{
 const data=new Map()
 const storage={get:k=>data.get(k),put:(k,v)=>data.set(k,v),setAlarm:()=>{}}
 const now=1700000000000
 const reserve=async(uid,offset=0)=>(await handle(storage,{action:'reserve',uid},now+offset)).json()
 for(let user=0;user<4;user++){
  for(let i=0;i<5;i++)assert.equal((await reserve(user)).ok,true)
  if(user===0)assert.equal((await reserve(user)).reason,'personal')
 }
 assert.equal((await reserve(4)).reason,'quota')
 assert.equal((await reserve(0,86400000)).ok,true)
})
