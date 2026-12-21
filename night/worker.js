import {rankStories,askGemini,allowed,sanitizeQuestion,modelFor,readCached,cacheIntent} from "./gemini.js"
import {fail,handle,steam,hex,response,expire} from "./logic.js"
import {DurableObject} from "cloudflare:workers"

const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("")
export class Night extends DurableObject{
 async alarm(){await this.ctx.blockConcurrencyWhile(()=>expire(this.ctx.storage))}
 async fetch(req){
  const d=await req.json()
  return this.ctx.blockConcurrencyWhile(()=>handle(this.ctx.storage,d))
 }
}
const call=(env,key,data)=>env.NIGHTS.getByName(key).fetch('https://internal/',{method:'POST',body:JSON.stringify(data)})
const limit=(env,id,max,period=60000)=>call(env,'limit:'+id,{action:'limit',max,period})
async function health(req,env){
 // Only check the deployed catalog. No user state, credentials or provider calls.
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}})
 let ok=false
 try{
  const asset=await env.ASSETS.fetch(new URL('/games.bin',req.url),{method:'HEAD',signal:AbortSignal.timeout(2500)})
  ok=asset.status===200&&!asset.headers.get('content-type')?.includes('text/html')&&asset.headers.get('content-length')!=='0'
 }catch{}
 const result=response({status:ok?'ok':'unavailable'},ok?200:503)
 return req.method==='HEAD'?new Response(null,result):result
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/api/health')return health(req,env)
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req)
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return fail("Use this site to join a room.",403)
 if(Number(req.headers.get('content-length')||Infinity)>130000)return fail("Library too large.",413)
 const d=await req.json().catch(()=>null)
 if(!hex(d?.token))return fail("Session missing.",401)
 const action=url.pathname.slice(5)
 try{
  const ip=await hash(req.headers.get("CF-Connecting-IP")||"local")
  if(action==='status'||action==='ask'){
   const tester=await hash('tester:'+d.token)
   const shared=env.HOP_SHARE_ASK==='rooms'&&allowed(env,env.GEMINI_TESTERS)
   const question=action==='ask'?sanitizeQuestion(d.question):''
   let enabled=allowed(env,tester),named=false
   if(shared&&d.room){
    enabled=false
    if(hex(d.room)&&(await limit(env,'eligibility:'+ip,120)).ok){
     const uid=await hash(d.room+d.token)
     const check=await call(env,'room:'+d.room,{action:'askAccess',uid,askHost:env.GEMINI_TESTERS,question})
     if(check.ok){
      const access=await check.json()
      enabled=access.eligible===true
      named=access.named
     }
    }
   }
   if(action==='status')return response({steam:!!env.STEAM_API_KEY,gemini:enabled,...(!d.room?{tester}:{})})
   if(!enabled||d.consent!==true)return response({reason:'local'})
   const ranking=action==='ask'&&d.rank&&!d.room&&allowed(env,tester)
   if(d.rank&&!ranking)return response({reason:'local'})
   if(!ranking&&(!question||named))return response({reason:'private'})
   if(!(await limit(env,'ask:'+ip,2)).ok)return response({reason:'rate'})
   const model=modelFor(env)
   const cached=!ranking&&await readCached(question,model)
   if(cached)return response({intent:cached,cached:true})
   const result=await (await call(env,'gemini:global',{action:'reserve',uid:tester})).json()
   if(!result.ok)return response(result)
   const out=ranking?await rankStories(d.rank,env.GEMINI_API_KEY,async file=>{
    const asset=await env.ASSETS.fetch(new URL('/'+file,req.url))
    if(!asset.ok)throw Error()
    return asset.json()
   },fetch,model):await askGemini(question,env.GEMINI_API_KEY,fetch,7500,model)
   if(out.intent)await cacheIntent(question,model,out.intent)
   if(out.reason==='quota')await call(env,'gemini:global',{action:'cooldown'})
   return response(out)
  }
  if(action==='steam'){
   if(!env.STEAM_API_KEY)return fail("Steam import is disabled on this server. You can still add games manually.",503)
   if(!(await limit(env,'steam:'+ip,4)).ok||!(await limit(env,'steam-total',500,86400000)).ok)return fail("Steam import limit reached. Your selection is unchanged. Try later or select games manually.",429)
   const result=await steam(d.profile,env.STEAM_API_KEY)
   if(result.status===429)await call(env,'limit:steam-total',{action:'limit',cooldown:true,period:86400000,max:500})
   return result
  }
  const account=['save','restore','deleteAccount'].includes(action)
  if(!account&&(!['create','join','poll','vote','resolve','leave'].includes(action)||!hex(d.room)))return fail('Unknown room or action.',404)
  if(!(await limit(env,action==='poll'?'read:'+ip:'write:'+ip,action==='poll'?180:45)).ok)return fail('Please slow down.',429)
  const uid=await hash((account?'account':d.room)+d.token)
  if(action==='create'&&d.permanent&&!((await call(env,'user:'+await hash('account'+d.token),{action:'restore'})).ok))return fail('Save a profile first.')
  // Recovery codes and unrelated fields must never reach the storage object.
  const {player,groups,name,permanent,id,kind,revision}=d
  const askHost=action==='create'&&env.HOP_SHARE_ASK==='rooms'&&allowed(env,await hash('tester:'+d.token))?env.GEMINI_TESTERS:null
  return await call(env,account?'user:'+uid:'room:'+d.room,{uid,action,player,groups,name,permanent,id,kind,revision,askHost})
 }catch{
  if(action==='ask')return response({reason:'unavailable'})
  return fail("Service temporarily unavailable. Keep your selection and try again later.",503)
 }
}}
