import {adultTag,softwareTag} from './content-policy.js'
import {catalogGame,search,contentRequest,parseLocal,aliases,storyPattern,hardRemainder,similarityTarget,normalizeParty} from './search.js'
import {reviewFor} from './match.js'
import {lookup} from './title-index.js'
import {themeMask} from './catalog.js'

export const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()
// Generate alternatives, retaining the literal form (both movies and parties end in ies).
function forms(word){
 if(!word)return []
 const keys=[word]
 if(word.length>3&&/[^sui]s$/.test(word))keys.push(word.slice(0,-1))
 if(/(?:ch|sh|ss|x|z)es$/.test(word))keys.push(word.slice(0,-2))
 if(/[^aeiou]ies$/.test(word))keys.push(word.slice(0,-3)+'y')
 return keys
}
export function labelKeys(label){
 const words=normalize(label).split(' ')
 const last=words.pop()
 return forms(last).map(t=>[...words,t].join(' '))
}
export function mentions(text,terms){
 const words=normalize(text).split(' ')
 return terms.some(term=>{
  const keys=labelKeys(term)
  return words.some((w,i)=>forms(w).some(k=>keys.includes(k))||
   i>0&&forms(words[i-1]+w).some(k=>keys.includes(k)))
 })
}
export {adultTag,softwareTag}
export function blockedLabels(terms,pattern){
 const ids=new Set()
 for(const t of terms)if(pattern.test(t.label))for(const id of t.ids||[])ids.add(id)
 return ids
}
const byName=(a,b)=>a.name.localeCompare(b.name,'en')||a.id-b.id
export function discoveryIndex(games,tags,data){
 const rows=new Map(),counts=new Map(),reviews=new Map()
 const labels=data?.labels||[]
 if(data&&(data.version!==1||!Number.isSafeInteger(data.revision)||!Array.isArray(labels)||
  !labels.every(t=>typeof t==='string'&&t.length>0&&t.length<=80)||!Array.isArray(data.rows)||
  !/^\d{4}-\d\d-\d\d$/.test(data.published)))throw Error('Unsupported discovery data')
 for(const row of data?.rows||[]){
  const [id,keys,p,n,day,hash,peak]=row
  if(!games.has(id))continue
  if(rows.has(id)||!Array.isArray(keys)||!keys.every(k=>Number.isInteger(k)&&labels[k])||
   !Number.isSafeInteger(peak)||peak<0||typeof hash!=='string'||hash&&!/^[a-f0-9]{32,64}$/.test(hash)||
   day!==null&&!/^\d{4}-\d\d-\d\d$/.test(day))throw Error('Invalid discovery row')
  rows.set(id,row)
  for(const k of keys)counts.set(k,(counts.get(k)||0)+1)
  if([p,n].every(v=>Number.isSafeInteger(v)&&v>=0)&&p+n>0&&Number.isSafeInteger(p+n)){
   reviews.set(id,{id,positive:p,total:p+n,rate:p/(p+n),source:'FronkonGames',day,published:data.published,
    url:'https://store.steampowered.com/app/'+id+'/#app_reviews_hash'})
  }
 }
 const terms=labels.map((label,k)=>({
  key:'dataset:'+k,label,display:label,type:'Steam dataset',kind:'dataset',count:counts.get(k)||0,
  words:normalize(label),filter:negative=>({negative,kind:'dataset',label,description:(negative?'Exclude recorded ':'')+label,
   accept:id=>{const keys=rows.get(id)?.[1];return !!keys?.length&&keys.includes(k)!==negative}})
 })).filter(t=>t.count)
 const themes=g=>tags.filter((_,i)=>g[3]&themeMask&(1<<i))
 const names=g=>[...new Set([...(rows.get(g[0])?.[1]||[]).map(k=>labels[k]),...themes(g)])]
 const popularity=(a,b)=>(reviewFor(b.id)?.total||0)-(reviewFor(a.id)?.total||0)||
  (rows.get(b.id)?.[6]||0)-(rows.get(a.id)?.[6]||0)||a.id-b.id
 const softwareKeys=new Set(terms.filter(t=>softwareTag.test(t.label)).map(t=>labels.indexOf(t.label)))
 const software=id=>rows.get(id)?.[1].some(k=>softwareKeys.has(k))||false
 const labelsByKey=new Map()
 for(const label of [...terms.map(t=>t.label),...tags]){
  for(const key of labelKeys(label)){
   if(!labelsByKey.has(key))labelsByKey.set(key,new Set())
   labelsByKey.get(key).add(label)
   if(key.includes(' ')){
    const compact=key.replaceAll(' ','')
    if(!labelsByKey.has(compact))labelsByKey.set(compact,new Set())
    labelsByKey.get(compact).add(label)
   }
  }
 }
 const matching=name=>{
  const found=labelKeys(name).flatMap(k=>[...(labelsByKey.get(k)||[])])
  if(!found.length)for(const key of labelKeys(name))if(key.length>=5)found.push(...(labelsByKey.get(key+'er')||[]))
  return [...new Set(found)]
 }
 const termsByName=new Map(terms.map(t=>[t.words,t]))
 return {matching,software,rows,reviews,terms,termsByName,names,popularity,published:data?.published,revision:data?.revision}
}

// A request for style is a preference for documented tags, never a quality score.
const style=['Cinematic','Beautiful','Realistic','Stylized','Pixel Graphics','Hand-drawn']
const story=['Story Rich','Narrative','Choices Matter']
const phrases=[
 [/\b(?:(?:good|great|beautiful|amazing|stunning|gorgeous|impressive|high quality|nice|best|cool) )?(?:visuals|graphics|art direction|art style)\b/g,style],
 [new RegExp(storyPattern,'g'),story],
 ...[['Relaxing','Cozy'],['Horror','Psychological Horror']].map(labels=>
  [new RegExp('\\b(?:'+aliases[labels[0]]+')\\b','g'),labels])
]
const vocabulary=new Map([['quick','short'],['brief','short'],['town','city'],['make','build'],['create','build'],['construct','build']])
const fillers=/\b(?:i|i'm|want|would|love|looking|look|can|you|me|my|to|play|please|recommend|suggest|find|show|give|some|something|a|an|the|games?|that|has|have|is|with|and|also|really|very|good|great|amazing|best|fun|strong|immersive|nice|tonight|for me)\b/g
export function discover(raw,options,db,intent){
 if(options.scope==='catalog')raw=normalizeParty(raw.toLowerCase())
 const fallback=()=>{
  const result=search(raw,options,intent)
  if(result.popular&&db)result.picks.sort(db.popularity)
  if(result.similar&&!result.visual&&result.seedId&&db){
   const seed=options.games.get(result.seedId)
   const shared=new Set(db.names(seed))
   const weights=new Map(db.terms.map(t=>[t.label,Math.log1p(options.games.size/t.count)]))
   result.picks=result.picks.filter(m=>{
    const review=reviewFor(m.id)
    return (!options.saved||options.saved.has(m.id))&&review?.total>=100&&review.rate>=0.7
   })
   for(const m of result.picks){
    const labels=db.names(options.games.get(m.id))
    const overlap=labels.filter(t=>shared.has(t))
    m.affinity=overlap.reduce((sum,t)=>sum+(weights.get(t)||1),0)/Math.sqrt(labels.length||1)
    m.reason='Shared tags · '+overlap.sort((a,b)=>(weights.get(b)||1)-(weights.get(a)||1)).slice(0,4).join(' · ')
   }
   result.picks.sort((a,b)=>b.affinity-a.affinity||db.popularity(a,b))
   result.picks=result.picks.slice(0,20)
   if(!result.picks.length)result.message='No similar games meet the filters and review minimum.'
   result.summary+=' · Up to 20 games with 100+ reviews and 70%+ positive'
   result.summary=result.summary.replace('shared themes first','shared tags weighted by rarity')
  }
  return result
 }
 const {games,tags,scope,selected=[]}=options
 if(db&&scope!=='crew'&&contentRequest(raw)==='browse'){
  if(!options.includeAdult)return {...fallback(),message:'Enable Include 18+ and mature tags to browse recorded labels. Missing ratings are unknown.'}
  const name=raw.trim().replace(/ games?$/i,'')
  const matching=db.matching(name)
  if(matching.length||adultTag.test(name)){
   const accepts=matching.map(label=>db.termsByName.get(normalize(label))?.filter(false)).filter(Boolean)
   const filter={description:'Recorded content tags',accept:id=>accepts.length?accepts.some(t=>t.accept(id)):
    options.index?.adult?.has(id)||db.names(games.get(id)).some(t=>adultTag.test(t))}
   return search('',{...options,selected:[...selected,filter]})
  }
 }
 if(parseLocal(raw).owned)return fallback()
 if(!db||scope==='crew'||!raw.trim()||contentRequest(raw)||intent||options.omit||
   similarityTarget(raw)||/\b(similar|except|nothing|never|but|or|we|our|crew|owned|together|reviews?|positive|per|each|total)\b|[%+€£¥]/i.test(raw)||
   parseLocal(raw).bad||!db.matching(normalize(raw).replace(/^something /,'')).length&&lookup(games,raw,false,true).length)return fallback()
 const groups=[],excluded=[],limits=[]
 let rest=raw.toLowerCase().replace(/[?!,]/g,' ').replace(/\s+/g,' ').trim()
 rest=rest.replace(/\b(?:i['’]m|i am) looking for\b/g,' ').replace(/\bwith (?:a )?focus on\b/g,' ')
 if(scope==='catalog')rest=rest.replace(/\b(?:with )?(?:my )?(?:friends|mates)\b/g,'multiplayer')
 // Delegate price handling to the same strict budget parser as regular searches.
 const budget=rest.match(/\b(?:under|below|less than|up to|at most|cheaper than)\s*\$?\s*\d+(?:\.\d{1,2})?(?![\d.])/)
 if(budget){limits.push(budget[0]);rest=rest.replace(budget[0],' ').trim()}
 const termsByLength=[...new Set([...db.termsByName.keys(),...tags.map(normalize)])].sort((a,b)=>b.length-a.length)
 rest=rest.replace(/\b(?:without|not|no|avoid|exclude|excluding)\s+(.+?)(?=\s+(?:without|not|no|avoid|exclude|excluding)\b|$)/g,(full,tail)=>{
  const words=normalize(tail).split(' ')
  let name=''
  for(let n=words.length;n>0;n--){
   const prefix=words.slice(0,n).join(' ')
   if(db.matching(prefix).length){name=prefix;break}
  }
  if(!name||/^(?:co op|free|multiplayer)/.test(name))return full
  excluded.push(...db.matching(name))
  return normalize(tail).slice(name.length)
 })
 if(/\b(without|not|no|avoid|exclude|excluding)\b/.test(rest))return fallback()
 rest=rest.replace(/\b(?:co[ -]?op|cooperative|multiplayer|free(?: to play)?|for \d+(?: players?)?|\d+[ -]players?)\b/g,token=>{
  limits.push(token);return ' '
 })
 const available=new Set(termsByLength)
 const maxWords=Math.max(1,...termsByLength.map(t=>t.split(' ').length))
 const add=names=>{
  const labels=names.filter(t=>available.has(normalize(t)))
  if(labels.length)groups.push(labels)
  return labels.length?' ':' unmatched '
 }
 for(const [pattern,labels] of phrases)rest=rest.replace(pattern,()=>add(labels))
 // Derive verb-object forms from compound occupation labels.
 rest=rest.replace(/\b([a-z]+) (?:an? |the |my |our |own )+([a-z]+)\b/g,(full,verb,noun)=>{
  verb=vocabulary.get(verb)||verb
  noun=vocabulary.get(noun)||noun
  const label=noun+' '+verb+'er'
  return available.has(label)?add(db.matching(label)):full
 })
 // Match the longest dataset phrases first. Never build regexes from CSV text.
 const words=normalize(rest).split(' ')
 for(let i=0;i<words.length;i++){
  if(!words[i])continue
  for(let end=Math.min(i+maxWords,words.length);end>i;end--){
   const name=words.slice(i,end).join(' ')
   const labels=db.matching(available.has(name)?name:vocabulary.get(name)||name)
   if(!labels.length||['free to play','multiplayer','online co op','co op'].includes(name))continue
   groups.push(labels);words.fill('',i,end);i=end-1;break
  }
 }
 const unused=words.join(' ').replace(fillers,' ').replace(/\s+/g,' ').trim()
 if((!groups.length&&!(excluded.length&&limits.length))||unused&&(hardRemainder.test(unused)||parseLocal(unused).understood)){
  const result=fallback()
  // Free text is only a last resort for plain keywords. Never relax a filter.
  if(!result.understood&&!result.suggestion&&options.descriptions&&/^[\p{L}]{4,}$/u.test(raw)&&
    !limits.length&&!excluded.length&&!parseLocal(raw).filters.length&&raw.replace(fillers,'').trim()){
   const hits=new Set()
   // Only Unicode letters pass the guard above. No label text enters this expression.
   const stems=labelKeys(raw)
   const test=new RegExp('(?:^| )('+stems.map(k=>k.replace(/y$/,'(?:y|ie)')).join('|')+')(?:e?s)?(?: |$)')
   for(const [id,row] of games)if(test.test(normalize(row[1]))||options.descriptions[id]&&test.test(normalize(options.descriptions[id])))hits.add(id)
   if(hits.size)return search('',{...options,selected:[...selected,{description:'Title or summary mention',accept:id=>hits.has(id)}]})
  }
  // Only broaden an unparsed catalog request after title and keyword lookup.
  if(scope==='catalog'&&result.unparsed&&
    !limits.length&&!excluded.length&&!groups.length&&!selected.length&&!hardRemainder.test(raw)){
   const popular=search('multiplayer',options)
   popular.picks.sort(db.popularity)
   popular.summary='Popular multiplayer games'+(unused?' · Not checked: “'+unused+'”':'')
   return popular
  }
  return result
 }
 const filters=groups.map(labels=>{
  const tests=labels.map(label=>db.termsByName.get(normalize(label))?.filter(false)).filter(Boolean)
  const mask=tags.reduce((m,t,i)=>labels.includes(t)?m|(1<<i):m,0)
  return {kind:'dataset',description:labels.join(' / '),accept:id=>!!(games.get(id)?.[3]&mask)||tests.some(t=>t.accept(id))}
 })
 for(const label of excluded){
  const test=db.termsByName.get(normalize(label))?.filter(false)
  const bit=tags.indexOf(label)
  filters.push({kind:'dataset',description:'Exclude recorded '+label,accept:id=>{
   const flags=games.get(id)?.[3]||0
   if(bit<0&&!db.rows.get(id)?.[1].length)return false
   if(bit>=0&&!(flags&themeMask)&&!db.rows.get(id)?.[1].length)return false
   return !(bit>=0&&flags&(1<<bit))&&!test?.accept(id)&&!(label==='Horror'&&options.index?.horror.has(id))
  }})
 }
 const result=search(limits.join(' '),{...options,featured:null,selected:[...selected,...filters]})
 for(const m of result.picks){
  const recorded=db.names(games.get(m.id))
  if(groups.length)m.reason='Matched · '+[...new Set(groups.flat().filter(t=>recorded.includes(t)))].join(' · ')
 }
 result.summary='Recorded tags · '+filters.map(t=>t.description).join(' + ')+(limits.length?' · '+limits.join(' '):'')+(excluded.length?' · absence unverified':'')
 if(unused)result.summary+=' · Not checked: “'+unused+'”'
 if(groups.flat().includes('Short'))result.summary+=' · Exact length unknown'
 return result
}

export function recommendations(games,db,profile,minutes={}){
 const owned=new Set(profile?.ids||[])
 const played=[...owned].filter(id=>games.has(id)&&db.names(games.get(id)).length&&Number.isSafeInteger(minutes[id])&&minutes[id]>0)
 const seeds=played.length?played:[...owned].filter(id=>games.has(id))
 const weights=new Map()
 let minimumOverlap=1
 const frequency=new Map(db.terms.map(t=>[t.label,t.count]))
 for(const id of seeds){
  const labels=db.names(games.get(id))
  if(labels.length>=2)minimumOverlap=2
  const weight=(played.length?Math.log1p(minutes[id]):1)/Math.sqrt(labels.length||1)
  for(const label of labels)weights.set(label,(weights.get(label)||0)+weight)
 }
 for(const [label,w] of weights)weights.set(label,w*Math.log(1+games.size/(frequency.get(label)||games.size)))
 const picks=[]
 if(weights.size)for(const g of games.values()){
  if(owned.has(g[0]))continue
  const labels=db.names(g)
  let score=0,matches=0
  for(const tag of labels)if(weights.has(tag)){
   score+=weights.get(tag)
   matches++
  }
  // A single incidental tag is too broad for a multi-tag profile.
  if(matches>=minimumOverlap)picks.push({...catalogGame(g),affinity:score/Math.sqrt(labels.length)})
 }
 picks.sort((a,b)=>b.affinity-a.affinity||db.popularity(a,b))
 return {understood:true,ranked:true,picks,weights,summary:played.length?
  'Similar to '+played.length+' played games · weighted by minutes · saved games excluded':
  'Based on saved games · no usable playtime · saved games excluded',
  message:picks.length?'':'No shared tags found. Add games with catalog tags or browse all games.'}
}
export function sortDiscovery(picks,sort,db){
 if(sort==='popular')picks.sort(db.popularity)
 if(sort==='name')picks.sort(byName)
 return picks
}
