import {validAppId,validLibrary,maxGroups,maxPlayers,maxRoomName,maxNickname,roomHours,maxGames,gameLimitText} from './public/limits.js'
import {evidenceFields} from './public/lists.js'
import {ballot,pruneVotes,vote,roomOutcome} from './public/voting.js'
export const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
export const response=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}})
export const fail=(error,status=400)=>response({error},status)
const title=x=>typeof x==="string"?x.trim().slice(0,maxRoomName):""
function player(p){
 if(!title(p?.name)||p.name.trim().length>maxNickname||!validLibrary(p.ids))return null
 return {...evidenceFields(p),...(['private','partial','unavailable'].includes(p.visibility)?{visibility:p.visibility}:{}),name:title(p.name),ids:[...new Set(p.ids)],complete:p.complete===true}
}
// An alarm may be retried or run after another request renewed the window.
// Old alarms must never erase newer quotas or a newly-created saved group.
export async function expire(s,now=Date.now()){
 const [info,quota,count]=await Promise.all(['info','quota','count'].map(k=>s.get(k)))
 if(info&&!info.expires)return
 const end=info?.expires||count?.expires||(quota&&Math.max((quota.day+1)*86400000,quota.until||0))
 if(end>now){await s.setAlarm(end);return}
 await s.deleteAll()
}
export async function handle(s,d,now=Date.now()){
 if(d.action==='reserve'||d.action==='cooldown'){
  const day=Math.floor(now/86400000)
  const prev=await s.get('quota')
  const q=prev?.day===day?prev:{day,total:0,people:{},until:prev?.until||0}
  if(d.action==='cooldown')q.until=now+300000
  else{
   if(q.until>now||q.total>=20)return response({reason:'quota'})
   if((q.people[d.uid]||0)>=5)return response({reason:'personal'})
   q.people[d.uid]=(q.people[d.uid]||0)+1
   q.total++
  }
  await s.put('quota',q)
  await s.setAlarm(Math.max((day+1)*86400000,q.until))
  return response({ok:true})
 }
 if(d.action==='limit'){
  const bucket=Math.floor(now/d.period)
  const prev=await s.get("count")
  const n=prev?.bucket===bucket?prev.n+1:1
  const until=d.cooldown?now+300000:prev?.until||0
  if(!d.cooldown&&(n>d.max||until>now))return fail("Too many requests. Try again later.",429)
  const expires=Math.max((bucket+1)*d.period,until)
  await s.put("count",{n:d.cooldown?(prev?.bucket===bucket?prev.n:0):n,bucket,until,expires})
  if(n===1||d.cooldown)await s.setAlarm(expires)
  return response({ok:true})
 }
 if(d.action==='save'){
  const me=player(d.player)
  if(!me||!Array.isArray(d.groups)||d.groups.length>maxGroups||!d.groups.every(x=>hex(x.id)&&title(x.name)))return fail("Choose a name and up to "+maxGroups+" saved groups.")
  await s.put('profile',{me,groups:d.groups.map(x=>({id:x.id,name:title(x.name)}))})
  return response({ok:true})
 }
 if(d.action==='restore'){
  const profile=await s.get("profile")
  return profile?response(profile):fail("No account found for this recovery code.",404)
 }
 if(d.action==='deleteAccount'){await s.deleteAll();return response({ok:true})}
 let info=await s.get("info")
 if(info?.expires&&info.expires<=now){await s.deleteAll();info=null}
 if(d.action==='create'){
  if(info)return fail("Room already exists.",409)
  if(!title(d.name)||!player(d.player))return fail("Enter a room name and player name.")
  info={name:title(d.name),owner:d.uid,askHost:d.askHost||null,expires:d.permanent?null:now+roomHours*3600000}
  if(info.expires)await s.setAlarm(info.expires)
 }
 if(!info)return fail("This room has closed or expired.",404)
 const key='p:'+d.uid
 // Internal only. The public router derives both identities and ignores client role flags.
 if(d.action==='askAccess'){
  if(!hex(d.askHost)||info.askHost!==d.askHost||!info.members?.includes(key))return response({eligible:false})
  const members=await s.list({prefix:'p:'})
  if(!members.has(key)||!members.has('p:'+info.owner))return response({eligible:false})
  const tokens=new Set((d.question||'').match(/[a-z0-9]+/g))
  const named=[...members.values()].some(p=>(p.name.normalize('NFKC').toLowerCase().match(/[a-z0-9]+/g)||[]).some(word=>tokens.has(word)))
  return response({eligible:true,named})
 }
 // Only a current member can reuse its previous snapshot. Older rooms
 // acquire a revision and member index on their next mutation.
 if(d.action==='poll'&&info.revision&&d.revision===info.revision){
  if(!info.members?.includes(key))return fail("Join this room to see its libraries.",403)
  return response({unchanged:true})
 }
 const players=await s.list({prefix:'p:'})
 async function saveMembers(editedKey){
  const keys=[...players.keys()]
  const updated=pruneVotes([...players.values()])
  await Promise.all(updated.map((p,index)=>{
   const k=keys[index]
   if(k!==editedKey&&players.get(k)===p)return
   players.set(k,p)
   return s.put(k,p)
  }))
 }
 async function changed(){
  info.revision=crypto.randomUUID()
  info.members=[...players.keys()]
  await s.put('info',info)
 }
 if(d.action==='join'||d.action==='create'){
  const p=player(d.player)
  if(!p)return fail("Check the name and library (maximum "+gameLimitText+" games).")
  if(!players.has(key)&&players.size>=maxPlayers)return fail("This room has "+maxPlayers+" players already.",409)
  if([...players].some(([k,v])=>k!==key&&v.name.toLowerCase()===p.name.toLowerCase()))return fail("Pick a different nickname. That one is taken.",409)
  // Join payloads cannot cast votes. Only restore this member's saved ballot.
  const member={...p,...ballot(players.get(key)||{})}
  players.set(key,member)
  await saveMembers(key)
 }
 if(!players.has(key))return fail("Join this room to see its libraries.",403)
 if(d.action==='leave'){
  if(d.uid===info.owner){await s.deleteAll();await s.deleteAlarm()}
  else{
   players.delete(key)
   await Promise.all([s.delete(key),saveMembers()])
   await changed()
  }
  return response({left:true})
 }
 if(d.action==='vote'){
  if(d.id!==0&&(!validAppId(d.id)||![...players.values()].some(p=>p.ids.includes(d.id))))return fail("Choose a game in the room.")
  let p
  try{p=vote(players.get(key),d.id,d.kind)}
  catch(err){if(err instanceof RangeError)return fail(err.message);throw err}
  await s.put(key,p)
  players.set(key,p)
 }
 const outcome=roomOutcome([...players.values()])
 if(d.action==='resolve'){
  if(info.owner!==d.uid)return fail('Only the host can break a tie.',403)
  if(!info.revision||info.revision!==d.revision||outcome.state!=='tie'||info.resolution||
     !outcome.leaders.some(m=>m.id===d.id))return fail('Refresh and choose a current tied leader.',409)
  info.resolution=d.id
 }else if(d.action!=='poll')delete info.resolution
 if(d.action!=='poll')await changed()
 const chosen=outcome.state==='tie'&&outcome.leaders.find(m=>m.id===info.resolution)
 if(chosen)Object.assign(outcome,{state:'winner',leaders:[chosen],hostChoice:true})
 return response({outcome,revision:info.revision,name:info.name,expires:info.expires,host:info.owner===d.uid,players:[...players].map(([k,p])=>({...p,...ballot(p),mine:k===key,owner:k==='p:'+info.owner}))})
}
// One deadline covers vanity resolution, the inventory, body reads and
// at most one retry of a transient GET. Never replay 429s or model calls.
export async function steam(raw,key,get=fetch,timeout=9000){
 if(!key)return fail("Automatic import is off. Select games or import installed games instead.",503)
 const input=typeof raw==='string'?raw.trim().replace(/\/$/,''):''
 const id=input.match(/^(?:https?:\/\/(?:www\.)?steamcommunity\.com\/profiles\/)?(7656\d{13})$/i)
 const vanity=input.match(/^https?:\/\/(?:www\.)?steamcommunity\.com\/id\/([a-z0-9_-]{2,64})$/i)
 if(!id&&!vanity)return fail("Use your Steam profile URL or 17-digit Steam ID.")
 const signal=AbortSignal.timeout(timeout)
 let retried=false
 async function request(path,params){
  const url=new URL('https://api.steampowered.com/'+path+'/v1/')
  url.search=new URLSearchParams(params)
  for(;;){
   signal.throwIfAborted()
   let r
   try{r=await get(url,{headers:{'x-webapi-key':key},redirect:'manual',signal})}
   catch(e){if(signal.aborted||retried)throw e}
   if(r?.ok)return (await r.json()).response
   if(r){
    const status=r.status
    await r.body?.cancel().catch(()=>{})
    if(retried||![502,503,504].includes(status)||r.headers.has('Retry-After'))throw Object.assign(new Error(),{status})
   }
   retried=true
   await new Promise(resolve=>setTimeout(resolve,150))
  }
 }
 try{
  const steamid=id?.[1]||(await request('ISteamUser/ResolveVanityURL',{vanityurl:vanity[1]}))?.steamid
  if(!/^7656[0-9]{13}$/.test(steamid))return fail("Steam couldn’t find that profile.",404)
  const data=await request('IPlayerService/GetOwnedGames',{steamid,include_played_free_games:'1',include_appinfo:'0'})
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error()
  if(!Array.isArray(data.games)||!data.games.length)return fail("Steam could not confirm a library. Your selection is unchanged. Try Pick Manually or Installed Games.",422)
  if(data.games.length>maxGames)return fail("Choose a smaller list of games to share.")
  const ids=[...new Set(data.games.map(g=>g?.appid).filter(validAppId))]
  if(!ids.length)return fail("No usable games returned. Your selection is unchanged.",422)
  if(data.games.some(g=>!validAppId(g?.appid))||('game_count' in data&&data.game_count!==ids.length))
   return fail("Steam returned an inconsistent game list. Your selection is unchanged. Try again later.",502)
  const minutes=Object.fromEntries(data.games.filter(g=>Number.isSafeInteger(g.playtime_forever)&&g.playtime_forever>0)
   .map(g=>[g.appid,g.playtime_forever]))
  return response(Object.keys(minutes).length?{ids,minutes}:{ids})
 }catch(err){
  if([401,403].includes(err.status))return fail("Steam refused the server key. Check the Steam secret.",502)
  if(err.status===429)return fail("Steam has limited imports. Your selection is unchanged. Try again in five minutes or pick games manually.",429)
  if(signal.aborted)return fail("Steam took too long. Your selection is unchanged. Pick games manually or try again later.",504)
  return fail("Steam is unavailable. Your selection is unchanged. Pick games manually or try again later.",502)}
}
