// Keep the bundled bitset frozen. Expansion uses typed IDs and AppIDs, never row offsets.
export const normalizeTag=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')
const kinds=['genre','tag','provider']
const validId=n=>Number.isSafeInteger(n)&&n>0
export function tagIndex(games,tags,aliases,data=null){
 const terms=[],byId=new Map(),complete={genre:new Set(),tag:new Set(),provider:new Set()}
 let assignments=0,covered=0
 if(tags.length>30)throw Error('Use a typed tag file for expansion')
 for(const [bit,label] of tags.entries()){
  const kind=Object.hasOwn(aliases,label)?'theme':'feature'
  terms.push({key:'bit:'+bit,label,kind,count:0,mask:1<<bit})
 }
 const known=new Set()
 const masks={feature:0,theme:0}
 for(const t of terms)masks[t.kind]|=t.mask
 if(data){
  if(data.version!==1||!Array.isArray(data.apps)||!Array.isArray(data.terms)||!data.source?.trim()||!data.revision?.trim())throw Error('Invalid tag file')
  for(const {kind,id,label,aliases:phrases=[]} of data.terms){
   const key=kind+':'+id,name=kind+':'+normalizeTag(label)
   if(!kinds.includes(kind)||!validId(id)||byId.has(key)||known.has(name)||!label.trim()||label.length>96)throw Error('Invalid term')
   const term={key,phrases,label:label.trim(),kind,ids:new Set(),count:0}
   known.add(name);byId.set(key,term);terms.push(term)
  }
 }
 const notes=new Map(),horror=new Set()
 for(const row of data?.apps||[]){
  if(!games.has(row.appId))continue
  if(row.horror===true)horror.add(row.appId)
  if(typeof row.evidence==='string')notes.set(row.appId,row.evidence)
 }
 const extra=new Set(),seen=new Set()
 for(const {appId,genre=[],tag=[],provider=[],completeKinds=[]} of data?.apps||[]){
  if(!validId(appId)||seen.has(appId)||![genre,tag,provider,completeKinds].every(Array.isArray)||completeKinds.some(k=>!kinds.includes(k)))throw Error('Invalid game')
  seen.add(appId)
  for(const [kind,ids] of Object.entries({genre,tag,provider})){
   for(const id of new Set(ids)){
    const term=byId.get(kind+':'+id)
    if(!validId(id)||!term)throw Error('Unknown assignment')
    if(!games.has(appId))continue
    term.ids.add(appId);term.count++;assignments++;extra.add(appId)
   }
   if(games.has(appId)&&completeKinds.includes(kind))complete[kind].add(appId)
  }
 }
 for(const [id,g] of games){
  let bits=g[3]&((1<<tags.length)-1)
  if(bits||extra.has(id))covered++
  while(bits){
   terms[31-Math.clz32(bits&-bits)].count++;assignments++;bits&=bits-1
  }
 }
 for(const t of terms){
  t.display=t.kind==='theme'&&t.label==='Funny'?'Funny (Comedy)':t.label
  t.type={provider:'Local tag',tag:'Community tag',genre:'Genre',feature:'Feature',theme:'Theme'}[t.kind]
  if(t.kind==='tag'&&data?.source.startsWith('Editorial'))t.type=t.label==='Cinematic Visuals'?'Style':t.label==='Atmosphere'?'Mood':'Narrative'
  t.words=normalizeTag([t.display,t.type,...(t.phrases||[]),t.label.replace(/[ -]/g,''),t.label==='Story Rich'?'story-driven story driven narrative':t.label==='Atmosphere'?'atmospheric':'',t.kind==='theme'?aliases[t.label].replace(/[^a-z]+/gi,' '):''].join(' '))
  t.filter=negative=>{
   if(!negative&&t.kind==='theme')return t.label
   return {negative,kind:t.kind,label:t.label,supplemental:!!t.ids,description:(negative?'Exclude ':'')+t.display+' ('+t.type+')',accept:id=>{
    if(!games.has(id))return false
    if(t.ids)return negative?complete[t.kind].has(id)&&!t.ids.has(id):t.ids.has(id)
    const row=games.get(id),bits=row[3]
    if(!negative&&t.label==='Free to Play'&&row[2]!==0)return false
    return negative?!!(bits&masks[t.kind])&&!(bits&t.mask):!!(bits&t.mask)
   }}
  }
 }
 terms.sort((a,b)=>a.label.localeCompare(b.label,'en')||a.key.localeCompare(b.key,'en'))
 return {importInfo:data?.importInfo,terms,notes,horror,supplemental:extra.size,assignments,covered,find(q){const words=normalizeTag(q).split(' ');return terms.filter(t=>words.every(word=>t.words.includes(word)))}}
}
