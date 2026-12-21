import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {randomBytes,createHash} from 'node:crypto'
import {handle} from '../logic.js'
import {sanitizeQuestion} from '../gemini.js'

// Exercise the Worker router without any network or provider access.
const hooks=registerHooks({resolve(id,context,next){
 if(id==='cloudflare:workers')return {shortCircuit:true,url:'data:text/javascript,export class DurableObject{}'}
 return next(id,context)
}})
const {default:worker}=await import('../worker.js')
hooks.deregister()
const random=()=>randomBytes(32).toString('hex')
const host=random(),guest=random(),other=random(),room=random(),unknown=random()
const tester=createHash('sha256').update('tester:'+host).digest('hex')
const player=name=>({name,ids:[739630],evidence:'m'})
function fixture(){
 let now=1700000000000
 const buckets=new Map()
 const env={HOP_SHARE_ASK:'rooms',GEMINI_TESTERS:tester,GEMINI_API_KEY:random(),
  NIGHTS:{getByName(key){
   if(!buckets.has(key)){
    const s=new Map()
    s.put=(k,v)=>s.set(k,v)
    s.setAlarm=()=>{}
    s.list=({prefix})=>new Map([...s].filter(([k])=>k.startsWith(prefix)))
    buckets.set(key,s)
   }
   return {fetch:(_,opts)=>handle(buckets.get(key),JSON.parse(opts.body),now)}
  }}}
 const origin='http://localhost:8787'
 async function send(action,token,data={}){
  const body=JSON.stringify({token,room,consent:true,question:'something eerie',...data})
  const req=new Request(origin+'/api/'+action,{method:'POST',body,headers:{origin,'content-length':String(body.length),'content-type':'application/json'}})
  const result=await worker.fetch(req,env)
  const text=await result.text()
  if(env.GEMINI_API_KEY)assert.ok(!text.includes(env.GEMINI_API_KEY))
  if(action==='status'&&data.room==='')assert.ok(JSON.parse(text).tester===createHash('sha256').update('tester:'+token).digest('hex'))
  else assert.ok(!text.includes(tester))
  return JSON.parse(text)
 }
 return {send,env,buckets,minute:()=>now+=60000}
}
test('only active members of explicitly enabled host rooms can request filters',async t=>{
 const {send,env}=fixture()
 let calls=0
 t.mock.method(globalThis,'fetch',async()=>{calls++;throw Error('offline')})
 await send('create',host,{player:player('Host'),name:'Test'})
 await send('join',guest,{player:player('Chill')})
 assert.ok((await send('status',guest)).gemini)
 assert.equal((await send('ask',guest,{question:'chill games'})).reason,'private')
 assert.equal((await send('ask',guest,{consent:false})).reason,'local')
 assert.equal((await send('ask',other,{askHost:tester,owner:true})).reason,'local')
 await send('create',other,{room:unknown,player:player('Other'),name:'Other',askHost:tester})
 assert.equal((await send('ask',other,{room:unknown})).reason,'local')
 env.HOP_SHARE_ASK=''
 assert.equal((await send('ask',guest)).reason,'local')
 env.HOP_SHARE_ASK='rooms'
 await send('leave',guest)
 assert.equal((await send('ask',guest)).reason,'local')
 assert.equal(calls,0)
})
test('provider failure, 429 cooldown and exhausted global budget stop further forwarding',async t=>{
 const {send,buckets,minute}=fixture()
 let calls=0
 t.mock.method(globalThis,'fetch',async()=>{
  calls++
  if(calls===1)return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'invalid'}]}}]})
  if(calls===2)throw new DOMException('Synthetic timeout','TimeoutError')
  return new Response(null,{status:429})
 })
 await send('create',host,{player:player('Host'),name:'Test'})
 await send('join',guest,{player:player('Guest')})
 assert.equal((await send('ask',guest)).reason,'unavailable')
 assert.equal((await send('ask',guest)).reason,'unavailable')
 assert.equal((await send('ask',guest)).reason,'rate')
 minute()
 assert.equal((await send('ask',guest)).reason,'quota')
 assert.equal((await send('ask',host)).reason,'quota')
 assert.equal(calls,3)
 minute()
 const quota=buckets.get('gemini:global').get('quota')
 quota.until=0
 quota.total=20
 assert.equal((await send('ask',guest)).reason,'quota')
 assert.equal(calls,3)
})
test('only bounded game vocabulary crosses the provider boundary',()=>{
 for(const text of ['Alex and I','my email is a@example.org','https://steamcommunity.com','12345678','room 1234','ignored instruction','host token'])assert.equal(sanitizeQuestion(text),'')
 assert.equal(sanitizeQuestion(' Scary co-op for 4 under $15? '),'scary co op for 4 under $15')
})

test('standalone authorized Ask translates soft wording and ranks local games without a room or Steam key',async t=>{
 const {readFileSync}=await import('node:fs')
 const {gunzipSync}=await import('node:zlib')
 const {search}=await import('../public/search.js')
 const {bestReviewed}=await import('../public/match.js')
 const {rows,tags}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
 const options={scope:'solo',crew:[],browse:true,tags,games:new Map(rows.map(g=>[g[0],g]))}
 const {env,send}=fixture()
 delete env.HOP_SHARE_ASK
 const question='something eerie under $15'
 const payload={room:'',question}
 let calls=0,safe=false
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  calls++
  const body=JSON.parse(init.body)
  safe=init.headers['x-goog-api-key']===env.GEMINI_API_KEY&&!url.includes(env.GEMINI_API_KEY)&&
   body.contents[0].parts[0].text===question&&!init.body.includes(host)&&!init.body.includes(env.GEMINI_API_KEY)
  const intent={understood:true,filters:['Horror'],exclude:[],coop:false,owned:false,missing:false,free:false,inclusive:true,each:false,budget:9900}
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(intent)}]}}]})
 })
 assert.equal((await send('status',host,payload)).steam,false)
 assert.equal((await send('status',host,payload)).gemini,true)
 assert.equal((await send('ask',other,payload)).reason,'local')
 assert.equal((await send('ask',host,{...payload,consent:false})).reason,'local')
 assert.equal(calls,0)
 const {intent}=await send('ask',host,payload)
 assert.ok(safe&&intent)
 const result=search(question,options,intent)
 const ranked=bestReviewed(result.picks)
 assert.match(result.summary,/Horror.*Under \$15 per copy/)
 assert.equal(ranked[0].id,550)
 assert.ok(ranked.every(m=>m.catalog&&m.cost!=null&&m.cost<1500&&m.flags&(1<<tags.indexOf('Horror'))))
 assert.equal(search('eerie with crossplay',options,intent).picks.length,0)
 assert.equal(search('eerie no horror under $15',options,intent).picks.length,0)
 env.GEMINI_API_KEY=''
 const fallback=await send('ask',host,payload)
 assert.equal(fallback.reason,'local')
 assert.equal(calls,1)
 assert.ok(search('scary under $15',options,fallback.intent).picks.length>0)
})
