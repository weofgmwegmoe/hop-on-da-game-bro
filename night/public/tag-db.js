// Adapted from the supplied per-AppID delta layout. Explicit row completeness,
// provenance and aliases require a new format. No legacy completeness defaults.
import {normalizeTag} from './tag-index.js'
const check=ok=>{if(!ok)throw Error('Invalid local tag data')}
const id=n=>Number.isSafeInteger(n)&&n>0&&n<=4294967295
const plain=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=120&&!/[\p{C}<>]/u.test(s)
const keys=(obj,list)=>check(obj&&Object.keys(obj).every(k=>list.includes(k)))
const key=s=>normalizeTag(s).replace(/[ -]+/g,'')
const reserved=/\b(?:adults?|mature|nsfw|sex|sexual|explicit|nudity|nude|sexualized|hentai|porn\w*|erotic\w*|uncensored|18|exclude|without|not|no|avoid|under|below|except|include|nothing|without|but|less|at|most|than|any|budget|up|free)\b/i
function validate(data){
 keys(data,['version','source','revision','rights','terms','apps'])
 const {version,source,revision,rights,terms,apps}=data
 check(version===1&&[source,revision,rights].every(plain))
 check(Array.isArray(terms)&&terms.length>0&&terms.length<=2048&&Array.isArray(apps)&&apps.length<=300000)
 const ids=new Set(),words=new Set(),seen=new Set()
 for(const t of terms){
  keys(t,['id','label','aliases'])
  check(id(t.id)&&!ids.has(t.id)&&Array.isArray(t.aliases??[])&&(t.aliases??[]).length<=6)
  ids.add(t.id)
  for(const word of [t.label,...t.aliases??[]]){
   check(plain(word)&&word.length<=64&&/^[a-z0-9]+(?:[ -][a-z0-9]+)*$/i.test(word)&&!reserved.test(word)&&!words.has(key(word)))
   words.add(key(word))
  }
 }
 for(const a of apps){
  keys(a,['appId','tags','complete'])
  check(id(a.appId)&&!seen.has(a.appId)&&Array.isArray(a.tags)&&a.tags.length<=256&&a.tags.every(t=>ids.has(t))&&new Set(a.tags).size===a.tags.length)
  check(a.complete===undefined||typeof a.complete==='boolean')
  seen.add(a.appId)
 }
 return data
}
export function pack(data){
 const {source,revision,rights,terms,apps}=validate(data)
 let last=0
 return ['HTAG2',source,revision,rights,terms.map(t=>[t.id,t.label,...t.aliases??[]]),[...apps].sort((a,b)=>a.appId-b.appId).map(a=>{
  let prev=0
  const row=[a.appId-last,a.complete?1:0,...[...a.tags].sort((x,y)=>x-y).map(n=>{const d=n-prev;prev=n;return d})]
  last=a.appId
  return row
 })]
}
export function unpack(input){
 if(!Array.isArray(input))return validate(input)
 const [magic,source,revision,rights,terms,apps]=input
 check(input.length===6&&magic==='HTAG2'&&Array.isArray(terms)&&Array.isArray(apps))
 let appId=0
 return validate({version:1,source,revision,rights,terms:terms.map(([id,label,...aliases])=>({id,label,aliases})),apps:apps.map(([delta,flag,...tags])=>{
  check(id(delta)&&(flag===0||flag===1)&&tags.every(id))
  let prev=0
  return {appId:appId+=delta,complete:!!flag,tags:tags.map(n=>prev+=n)}
 })})
}
export async function readTags(file){
 const limit=32*1024*1024
 check(file.size<=limit)
 let stream=file.stream()
 if(/\.gz$/i.test(file.name))stream=stream.pipeThrough(new DecompressionStream('gzip'))
 let total=0
 const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true}),parts=[]
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  if((total+=value.length)>limit){await reader.cancel();check(false)}
  parts.push(decoder.decode(value,{stream:true}))
 }
 return unpack(JSON.parse(parts.join('')+decoder.decode()))
}
export function mergeTags(base,index,input,games){
 const data=unpack(input)
 const used=new Set(index.terms.map(t=>key(t.label)))
 const terms=[...base.terms],rows=new Map(base.apps.map(a=>[a.appId,a]))
 for(const t of data.terms){
  check([t.label,...t.aliases??[]].every(s=>!used.has(key(s))&&!/^(storydriven|narrative|cinematic|atmospheric|scary|spooky|creepy|cozy|comedy|coop|fps)$/.test(key(s))))
  terms.push({...t,kind:'provider'})
 }
 let matched=0,complete=0
 for(const a of data.apps){
  if(!games.has(a.appId))continue
  matched++
  if(a.complete)complete++
  const old=rows.get(a.appId)||{appId:a.appId}
  rows.set(a.appId,{...old,provider:a.tags,completeKinds:[...old.completeKinds??[],...a.complete?['provider']:[]]})
 }
 check(matched>0)
 const {source,revision,rights}=data
 return {...base,terms,apps:[...rows.values()],importInfo:{source,revision,rights,matched,complete}}
}
