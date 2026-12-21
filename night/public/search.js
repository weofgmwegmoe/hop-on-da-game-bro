import {adultRequest} from './content-policy.js'
import {themeMask,isFree,supportsCoop} from './catalog.js'
import {lookup,oneEdit,titleSuggestion} from './title-index.js'
import {visualFor,visualIds,visualMatch,visualRequest} from './visuals.js'
import {reviewedIds,bestReviewed,reviewFor,rank,compare,modes,verifiedFit} from './match.js'
import {tally} from './voting.js'
export const aliases={
 Horror:'scary|scarier|scariest|spooky|creepy|horror|terrifying|frightening|haunted',
 Relaxing:'relaxing|chill|cozy|cosy|laid back|calm|peaceful',
 Shooter:'shooter[s]?|fps|shooting',Survival:'survival|survive|surviving',
 RPG:'rpgs?|role[ -]?playing',Racing:'racing|racer[s]?',Puzzle:'puzzles?|puzzler',
 Adventure:'adventures?',Strategy:'strategy|strategic',Building:'building|builder',
 Simulation:'simulation|simulator',Action:'action',PvP:'pvp|competitive',PvE:'pve',
 Crafting:'crafting','Open World':'open[ -]world',Funny:'funny|comedy|hilarious',
 Indie:'indie',Sports:'sports?',Roguelike:'rogue[ -]?li[kt]es?',Exploration:'exploration|explore',
 Casual:'casual','Party Game':'party games?|party'
}
const lower=s=>s.toLowerCase().replace(/[™®]/g,'').replace(/\s+/g,' ').trim()
const budgetPattern=/\b(under|less than|below|up to|at most|budget(?: of)?|no more than|within|cheaper than)\s*\$?\s*(\d+(?:\.\d{1,2})?)(?![\d.])|\$\s*(\d+(?:\.\d{1,2})?)(?![\d.])/
const neg=/\b(anything but|no|not|avoid|without|except|exclude|excluding|nothing|isn['’]?t)\s+(?:too\s+|any\s+)?$/i
export function parseLocal(question,selected=[]){
 const q=lower(question),filters=[],exclude=[]
 for(const [tag,pattern] of Object.entries(aliases)){
  const found=new RegExp('\\b(?:'+pattern+')\\b','i').exec(q)
  if(found&&neg.test(q.slice(0,found.index)))exclude.push(tag)
  else if(found||selected.includes(tag))filters.push(tag)
 }
 const match=q.match(budgetPattern)
 const free=/\b(free|without (paying|spending|buying)|no (cost|purchase|money)|zero cost|no one (has|needs) to buy)\b/.test(q)
 const budget=match?Math.round(Number(match[2]||match[3])*100):null
 const owned=/\b((we |us )?(all |already |both )+(own|have)|we (own|share)|everyone owns|shared|in common)\b/.test(q)
 const missing=/\b(who (needs|has to buy|is missing)|missing|needs? (to buy|a copy))\b/.test(q)
 const co=/\b(co[ -]?op|cooperative)\b/.test(q)
 const general=
   /^(?:(?:hey |please )?(?:what (?:can|should|could|do|are) (?:we|i) (?:all )?(?:play|playing)|(?:find|pick|suggest|recommend)(?: us| me)? (?:a |some )?games?|play together|tonight|games?))(?: (?:together|tonight|now|for us|please))*[?!.]*$/.test(
   q)
 const bad=
   /\b(?:weather|stock market|president|recipe|ignore (all |previous )?instructions|system prompt|api key|cheat codes?|release date|tomorrow's|price history|how many hours|achievements?|uncensored)\b/.test(
   q)
 return {understood:!bad&&!!(filters.length||exclude.length||co||free||match||owned||missing||general),filters,exclude,coop:co,owned,
   missing,free,budget,inclusive:!match||!['under','less than','below','cheaper than'].includes(match[1]),each:
   /\b(each|per person|per copy|per player)\b/.test(q),bad}
}
const stop=new Set(
  'a an the and or but of to in for with by on at from as is are be that where what how i me my myself we us our you them its it this something anything some any can could would should will want like please hey give let find suggest recommend show looking game games play playing tonight really good great get feels feel makes make'.split(
  ' '))
// A group size includes the speaker. Companions added with "with" or "and" do not.
const counts='zero one two three four five six seven eight nine ten eleven twelve'.split(' ')
const countPattern=new RegExp('\\b('+counts.join('|')+')(?=[ -](?:players?|people|friends?|mates?|of us)\\b)','g')
const numericCounts=text=>text.replace(countPattern,word=>String(counts.indexOf(word)))
export function normalizeParty(text){
 return numericCounts(text)
  .replace(/\b(?:(?:for )?(?:me|myself|i) and |with |for )?(?:my )?(\d+) (?:friends?|mates?)\b/g,(full,n)=>{
   const extra=full.startsWith('with ')||full.includes(' and ')?1:0
   return (+n?Number(n)+extra:0)+' players'
  }).replace(/\b(\d+) people\b/g,'$1 players')
}
export function semanticInput(question,f=parseLocal(question)){
 let text=normalizeParty(lower(question))
 const party=text.match(/\b(?:for )?(\d+)[ -]players?\b|\bfor (\d+)\b/)
 let players=null
 if(party){
  players=Number(party[1]||party[2])
  text=text.replace(party[0],' ')
 }
 if(f.budget!==null)text=text.replace(budgetPattern,' ').replace(/\b(?:each|per (?:person|copy|player))\b/,' ')
 for(const tag of f.exclude){
  const re=new RegExp('\\b(?:'+aliases[tag]+')\\b','i')
  const match=re.exec(text)
  if(match)text=text.slice(0,match.index).replace(neg,' ')+text.slice(match.index+match[0].length)
 }
 const words=text.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu)||[]
 return {players,terms:words.filter(w=>!stop.has(w)).join(' ')}
}
export function validateIntent(obj){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))return null
 const out={}
 for(const k of ['understood','coop','owned','missing','free','inclusive','each']){
  if(typeof obj[k]!=='boolean')return null
  out[k]=obj[k]
 }
 for(const k of ['filters','exclude']){
  if(!Array.isArray(obj[k])||obj[k].length>5||obj[k].some(t=>typeof t!=='string'||!Object.hasOwn(aliases,t)))return null
  out[k]=[...new Set(obj[k])]
 }
 if(out.owned&&out.missing||out.filters.some(t=>out.exclude.includes(t)))return null
 if(obj.budget!==null&&(!Number.isSafeInteger(obj.budget)||obj.budget<0||obj.budget>10000000))return null
 out.budget=obj.budget
 return out
}
export function matchesExclusions(f,flags,labels,has){
 return !f.exclude.length||Boolean(flags&themeMask)&&labels.some(t=>Object.hasOwn(aliases,t)&&has(t))&&!f.exclude.some(has)
}
export function withinBudget(m,f){
 const price=f.each?(m.price===0&&!m.free?null:m.price):m.cost
 return f.budget===null||price!=null&&(f.inclusive?price<=f.budget:price<f.budget)
}
export const hardRemainder=
  /[\d$<>]|\b(no|not|without|except|nothing|avoid|exclude|excluding|never|nor|excepting|guaranteed|cross[ -]?play|steam deck|voice chat|only|must|under|over|below|above|less|more|budget|cost|cheap|cheaper|price|dollars?|usd|players?|people|owned|own|library|libraries|saved|missing|total|each|per)\b/
// Only remove tokens that the filter engine can enforce.
function remainingWords(q,f,size){
 let rest=q.replace(budgetPattern,' ').replace(size?.[0]||'',' ')
 for(const [tag,pattern] of Object.entries(aliases)){
  const prefix=f.exclude.includes(tag)?"(?:anything but|no|not|avoid|without|except|exclude|excluding|nothing|isn['’]?t) (?:too |any )?":''
  rest=rest.replace(new RegExp('\\b'+prefix+'(?:'+pattern+')\\b','i'),' ')
 }
 if(f.coop)rest=rest.replace(/\b(co[ -]?op|cooperative)\b(?: only\b)?/,' ')
 if(f.owned)rest=rest.replace(/\b((we |us )?(all |already |both )+(own|have)|we (own|share)|everyone owns|shared|in common)\b/,' ')
 if(f.missing)rest=rest.replace(/\b(missing|needs? (to buy|a copy))\b/,' ')
 if(f.free)rest=rest.replace(/\b((?:for )?free(?: to play)?|without (paying|spending|buying)|no (cost|purchase|money)|zero cost|no one (has|needs) to buy)\b/,' ')
 if(f.budget!==null)rest=rest.replace(/\b(each|per person|per copy|per player|total|for all of us|dollars?|usd)\b/g,' ')
 return rest.replace(/\+/g,' ').replace(
   /\b(what|that|can|should|could|to|we|i|do|play|playing|show|please|me|find|recommend|suggest|want|some|something|a|an|the|games?|and|with|tonight|together|for us)\b/g,
   ' ').replace(/[?!,]+|\.$/g,' ').replace(/\s+/g,' ').trim()
}

// Both Search and Ask resolve reference titles locally before any provider request.
export function similarityTarget(question){
 const q=lower(question).replace(/[?!.]+$/,'')
 return q.match(/^(?:please )?(?:(?:can you |could you )?(?:find|show|recommend|suggest)(?: (?:me|us))? )?(?:(?:some |a |any )?(?:games?|something|titles?) )?(?:like|similar to) (.+)$/)?.[1]||''
}
// Only suggest edits, never silently rewrite a filter.
export function correction(q,{games,tags=[],index,discovery}={}){
 const labels=[...new Set([...tags,...(index?.terms||[]).map(t=>t.label)].filter(Boolean).map(lower))]
 if(usesLocalTags(index,q)||similarityTarget(q)||games&&lookup(games,q,false,true).length)return q
 return q.replace(/\b[a-z]{5,40}\b/gi,token=>{
  const word=lower(token)
  if(labels.includes(word)||parseLocal(word).understood||stop.has(word))return token
  if(discovery?.matching(word).length)return token
  const near=labels.filter(t=>oneEdit(word,t))
  if(!near.length&&token===q&&discovery){
   for(const name of discovery.termsByName.keys())if(oneEdit(word,name))near.push(name)
  }
  if(near.length===1)return near[0]
  if(games&&token===q){
   const suggestion=titleSuggestion(games,word)
   if(suggestion&&lookup(games,suggestion,false,true).length&&lookup(games,word).length)return token
   return suggestion||token
  }
  return token
 })
}
export function carryFilters(q){
 const f=parseLocal(q)
 return [...f.exclude.map(t=>'no '+t),f.budget===null?'':(f.inclusive?'up to $':'under $')+f.budget/100+
  (f.each?' per copy':/\b(total|for all of us|group|crew)\b/i.test(q)?' total':'')].filter(Boolean).join(' ')
}
export function refine(previous,next){
 const extra=lower(next).replace(/^(?:and|also|now|but|make it) /,'')
 if(!previous||!(/^(?:no|without|not|avoid|exclude|excluding|except|anything but) /i.test(extra)||extra.match(budgetPattern)?.index===0||
   /^(?:and|also|now|but|make it) /.test(lower(next))&&parseLocal(extra).understood))return next
 let prior=lower(previous).replace(/[?!.]+$/,'')
 if(budgetPattern.test(extra)&&budgetPattern.test(prior)){
  const unit=prior.match(/\b(each|per person|per copy|per player|total|for all of us)\b/)?.[0]
  prior=prior.replace(budgetPattern,' ').replace(/\b(each|per person|per copy|per player|total|for all of us)\b/,' ')
  return [prior,extra,unit&&!parseLocal(extra).each&&!/\b(total|for all of us)\b/.test(extra)?unit:''].join(' ').replace(/\s+/g,' ').trim()
 }
 return prior+' '+extra
}
// Supplemental terms are partial positive evidence. Keep references and title lookup local.
export const storyPattern=/\b(?:story[ -]driven|story rich|storytelling|stories|storyline|story|plot|narrative)\b/
const phrases={
 'Story Rich':'(?:(?:a )?(?:great|good|strong|compelling) )?'+storyPattern.source,
 'Choices Matter':'choices(?: matter)?|meaningful choices|branching (?:story|narrative)',
 'Emotional Story':'emotional stor(?:y|ies)|emotional narrative',
 'Atmosphere':'atmospher(?:e|ic)',
 'Cinematic Visuals':'cinematic(?: visuals)?'
}
// Parse preferences independently of price, negative filters and title references.
export function storyPlan(raw){
 let q=lower(raw).replace(/[’]/g,"'").replace(/[.!?]+$/,'').replace(/\.(?=\s)/g,' ')
 // Reserve the editorial comparison UI for explicit combinations of indexed traits.
 const labels=['emotional story','cinematic visuals']
 if(!labels.every(label=>q.includes(label)))return null
 for(const label of labels)q=q.replace(label,' ')
 const hard=q.replace(/\b(?:with|but|and)\b|[,+]/g,' ').replace(/\s+/g,' ').trim()
 const f=parseLocal(hard)
 if(remainingWords(hard,f,null)||f.filters.length||f.exclude.some(t=>t!=='Horror')||f.free||f.coop||f.owned||f.missing)return null
 return {emotional:true,cinematic:true,hard}
}
export function validOrder(ids,order){
 return Array.isArray(order)&&order.length===ids.length&&new Set(order).size===ids.length&&order.every(id=>ids.includes(id))
}
function stories(plan,options){
 const {index,tags}=options
 const has=(id,label)=>index.terms.find(t=>t.label===label)?.ids.has(id)
 const story=index.terms.find(t=>t.label==='Story Rich')
 if(!story)return {understood:false,picks:[],summary:'',message:'Story coverage unavailable. Try an adventure title.'}
 const selected=[...options.selected||[],story.filter(false)]
 const f=parseLocal(plan.hard)
 const noHorror=f.exclude.includes('Horror')||selected.some(t=>t.negative&&t.label==='Horror')
 const results=filteredSearch(plan.hard,{...options,selected,featured:null},null)
 if(!results.understood)return results
 const pool=[]
 for(const m of results.picks){
  if(f.budget!==null&&(m.cost==null||!withinBudget(m,f)))continue
  if(noHorror&&(index.horror.has(m.id)||m.flags&(1<<tags.indexOf('Horror'))))continue
  const emotion=has(m.id,'Emotional Story'),camera=has(m.id,'Cinematic Visuals')
  const scene=visualFor(m.id)
  const cues=[emotion?'Emotional Story':'',camera?'Cinematic framing':'',scene&&!camera?scene.reason:''].filter(Boolean)
  const missing=[plan.emotional&&!emotion?'emotional focus':'',plan.cinematic&&!camera?'cinematic framing':'',noHorror?'horror absence':''].filter(Boolean)
  m.reason=cues.join(' · ')||'Story Rich'
  m.score=(plan.emotional&&emotion?(options.priority==='visual'?3:6):0)+(plan.cinematic?(camera?(options.priority==='visual'?8:5):scene?(options.priority==='visual'?4:2):0):0)
  if(missing.length)m.unverified=missing.join(' · ')
  pool.push(m)
 }
 pool.sort((a,b)=>b.score-a.score||a.id-b.id)
 const exact=pool.filter(m=>!m.unverified)
 const list=(exact.length?exact:pool.filter(m=>m.score>0)).slice(0,8)
 const ids=list.map(m=>m.id)
 const ranked=validOrder(ids,options.rerank)&&ids.length>1
 if(ranked)list.sort((a,b)=>options.rerank.indexOf(a.id)-options.rerank.indexOf(b.id))
 const summary=['Story Rich',plan.emotional?'Emotional Story preferred':'',plan.cinematic?'Cinematic framing preferred':'',plan.hard,
   noHorror?'Recorded horror excluded. Scary scenes remain possible.':'','Partial evidence · '+story.count+' documented stories',ranked?
   'Gemini ranked local candidates':''].filter(Boolean).join(' · ')
 return {understood:true,ranked:true,story:plan,ids,summary,picks:exact.length?list:[],unknown:exact.length?[]:list,
  message:list.length?'':'No documented stories fit those preferences and limits. Would you like to try Story Rich alone with the same limits?'}
}
export function usesLocalTags(index,q){
 return index?.terms.some(t=>t.kind==='provider'&&[t.label,...t.phrases].some(s=>
  new RegExp('\\b'+s.replace(/[ -]/g,'[ -]?')+'\\b','i').test(q)))
}
export function contentRequest(q){
 const match=adultRequest.exec(q)
 if(!match)return ''
 return /\b(?:no|not|avoid|without|exclude|excluding|nothing|except|free of|anything but|don't want|don’t want)\b/i.test(q.slice(0,
   match.index))||/[- ]free\b/i.test(q.slice(match.index))?'exclude':'browse'
}
export function search(question,options,ai=null){
 const content=contentRequest(question)
 if(content)return {understood:false,picks:[],content,summary:'Local only · Coverage unknown',message:content==='exclude'?
  'I cannot verify that this content is absent. Missing ratings are unknown, so no games pass this exclusion.':
  'This category has not been indexed. Four optional developer notices in Genres are not age classifications. Other content is unknown.'}
 const {index,games}=options
 if(!index||options.scope==='crew')return filteredSearch(question,options,ai)
 if(correction(question,options)!==question)return filteredSearch(question,options,null)
 const plan=storyPlan(question)
 if(plan)return stories(plan,options)
 let q=lower(question)
 const selected=[...options.selected||[]],extra=[]
 const legacy=/\b(?:visually|atmosphere of)\b/.test(q)||similarityTarget(q)
 if(!legacy&&q&&!/^title |^["“]/.test(q)){
  const width=t=>Math.max(t.label.length,...(t.phrases||[]).map(s=>s.length))
  const explicit=new Set(index.terms.filter(t=>t.kind==='provider'&&[t.label,...t.phrases].some(s=>{
   const name=s.replace(/[ -]/g,'[ -]?')
   return new RegExp('(?:^(?:'+name+')[?!.,]*$|\\b(?:include|including|exclude|excluding|no|not|avoid|without|except)\\s+(?:any\\s+)?'+name+'\\b)','i').test(q)
  })))
  const terms=index.terms.filter(t=>t.ids).sort((a,b)=>Number(explicit.has(b))-Number(explicit.has(a))||width(b)-width(a))
  for(const t of terms){
   if(t.kind==='provider'){
    const names=[t.label,...t.phrases].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[ -]/g,'[ -]?'))
    const re=new RegExp('\\b(?:(include|including|exclude|excluding|no|not|avoid|without|except|nothing|anything but)\\s+(?:any\\s+)?)?(?:'+names.join('|')+')\\b','gi')
    q=q.replace(re,(_,prefix,pos,line)=>{
     extra.push(t.filter(prefix?!/^includ/i.test(prefix):neg.test(line.slice(0,pos))))
     return ' '
    })
    continue
   }
   const pattern=Object.hasOwn(phrases,t.label)?phrases[t.label]:t.label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[ -]/g,'[ -]')
   const re=new RegExp('\\b(?:'+pattern+')\\b','gi')
   q=q.replace(re,(_,pos,line)=>{
    if(neg.test(line.slice(0,pos)))return ' EXCLUDED '
    extra.push(t.filter(false))
    return ' '
   })
  }
  if(q.includes('EXCLUDED'))return {understood:false,summary:'Unknown',message:'Supplemental labels are partial. Cannot confirm this exclusion.',picks:[]}
  if(extra.length&&!extra.some(t=>t.negative)&&q.trim()&&!parseLocal(question).exclude.length&&lookup(games,question,false,true).length)return filteredSearch(question,options,null)
  if(extra.length){
   q=q.replace(/\b(?:include|including)\b(?=\s*(?:$|,|\+|and\b|under\b|exclude\b))/g,' ')
   if(extra.some(t=>t.kind==='provider'))q=q.replace(/\s+/g,' ').trim().replace(/^(?:and|with|but|games?)$|[ ,+]+(?:and|with|but)$/g,'')
   selected.push(...extra)
   q=q.replace(/\bgames?[,]?\s+but\s+(?=(?:no|not|without|avoid)\b)/g,' ')
   q=q.replace(/^[\s,+]*(?:but |and |with )?/,'').replace(/[\s,+]+$/,'').trim()
   if(/^(?:show me |find me |recommend |suggest )?(?:some )?games?[?!.]?$/.test(q))q=''
  }
 }
 if(extra.length&&/\blike\s+[\w]/.test(q))return {understood:false,picks:[],summary:'',message:'Search this reference separately to keep the selected story or style constraints.'}
 const typed=selected.filter(t=>t.supplemental)
 const exclusions=[...parseLocal(q).exclude,...selected.filter(t=>t.negative).map(t=>t.label)]
 const horror=exclusions.includes('Horror')
 if(horror)selected.push({description:'Also checks supplemental horror evidence',accept:id=>!index.horror.has(id)})
 const result=filteredSearch(extra.length?q:question,{...options,selected},extra.length?null:ai)
 if(!result.understood)return result
 if(typed.length){
  if(typed.some(t=>t.label==='Cinematic Visuals'&&!t.negative)){
   result.visual=true
   for(const m of result.unknown||result.picks)m.visual=visualMatch(m.id)
  }
  result.ranked=true
  result.summary+=' · Partial coverage. Unlisted traits unknown.'
  if(typed.some(t=>t.kind==='provider')){
   const info=index.importInfo
   result.summary+=' · Local tags · '+info.source+' · '+info.revision+' · '+info.complete+' complete lists of '+info.matched+' imported rows'
   if(!result.picks.length&&!result.unknown?.length)result.message='No qualifying tag rows. Exclusions require complete lists. Partial and missing lists stay unknown.'
  }
  if(typed.some(t=>t.negative&&t.kind!=='provider'))result.message='Unknown · Supplemental lists cannot establish absence.'
 }
 if(typed.length&&result.references)return {understood:false,picks:[],summary:'',message:'Enter an exact reference AppID with your filters.'}
 if(exclusions.length)result.summary+=' · Exclusions check recorded labels only. Absence is unverified.'
 if(typed.length&&exclusions.length){
  for(const m of result.unknown||result.picks)m.unverified=[m.unverified,...exclusions.map(t=>t+' absence')].filter(Boolean).join(' · ')
  if(!result.unknown){result.unknown=result.picks;result.picks=[]}
 }
 return result
}
function filteredSearch(question,options,ai=null){
 const suggestion=correction(question,options)
 if(suggestion!==question)return {understood:false,picks:[],summary:'',suggestion,message:'Check the spelling. No filters changed.'}
 const selected=options.selected||[],extra=selected.filter(t=>typeof t!=='string')
 if(!extra.length)return localSearch(question,options,ai)
 const native=selected.filter(t=>typeof t==='string')
 const eligible=id=>extra.every(t=>t.accept(id))
 const blank=!question.trim()&&!native.length
 const result=localSearch(question,{...options,selected:native,eligible,
  featured:blank?Array.from(options.games.keys()).filter(eligible):null},ai)
 if(!result.understood)return result
 for(const key of ['picks','estimates','unknown'])if(result[key])result[key]=result[key].filter(m=>eligible(m.id))
 result.summary=[blank?'Catalog · US snapshot per copy':result.summary,...extra.map(t=>t.description)].join(' · ')
 return result
}
function documented(games){
 return new Map(visualIds.filter(id=>games.has(id)).map(id=>[id,games.get(id)]))
}
function localSearch(question,options,ai){
 const {games,scope}=options
 const unknown=[]
 let q=lower(question)
 if(/(?:[€£¥]|\b(?:eur|gbp|cad|aud|jpy|uk|canada|europe)\b)/.test(q))
  return {understood:false,picks:[],summary:'',message:'Only US dollar price snapshots are available.'}
 q=q.replace(/\b(?:no|not|without|avoid|exclude|excluding)\s+(?:any |in )?(jump[ -]?scares?|early[ -]access)\b/g,(_,term)=>{
  unknown.push(term.startsWith('jump')?'jump scares':'Early Access status')
  return ' '
 })
 if(scope==='crew'&&unknown.length)return {understood:false,picks:[],summary:'',message:'Unknown · Cannot verify '+unknown.join(', ')}
 if(unknown.length)q=q.replace(/[\s,]+$/,'').replace(/\b(and|with|but)$/,'').trim()
 const mood=q.match(/^(?:something |games? )?(?:with )?(?:the )?(?:mood|atmosphere|vibe) of (.+?)(?=,| (?:but|not|without|no|under|below|avoid)\b|$)/)
 const soft=(scope==='catalog'||scope==='solo')&&mood&&!similarityTarget(q)
 let seeds=[]
 if(soft){
  seeds=lookup(games,mood[1],true).map(g=>g[0]).filter(visualFor)
  if(!seeds.length)return {understood:false,picks:[],summary:'',message:'No documented atmosphere for that title.'}
  q=q.slice(mood[0].length).replace(/^[, ]*(?:but )?/,'')
  if(!parseLocal(q).understood&&!remainingWords(q,parseLocal(q),null))q='cinematic visuals'
 }
 if(unknown.length&&!soft&&/^(?:games?|something)?$/.test(q)&&!options.selected?.length)
  return {understood:false,picks:[],summary:'Unknown · '+unknown.join(' · '),message:'These details are unverified across the catalog. Add a title, genre or price to see alternatives.'}
 const candidates=soft?{...options,games:documented(games)}:options
 const r=runSearch(soft||unknown.length?q:question,candidates,soft||unknown.length?null:ai)
 if(unknown.length){
  const label=[...new Set(unknown)].join(' · ')
  for(const c of [...r.references||[],...r.choices||[]])c.query+=' '+unknown.map(t=>t.startsWith('jump')?'no jump scares':'not early access').join(' ')
  r.summary+=' · Unknown · '+label+' cannot be verified. Check before playing.'
 }
 if(!r.picks.length)return r
 if(soft){
  const scored=[]
  for(const m of r.picks){
   const profile=visualFor(m.id)
   if(!profile||seeds.includes(m.id))continue
   const shared=profile.features.filter(k=>seeds.some(id=>visualFor(id).features.includes(k)))
   const score=shared.length
   if(shared.every(k=>k==='setting'))continue
   m.reason=profile.reason
   delete m.visual
   scored.push({score,m})
  }
  r.picks=scored.sort((a,b)=>b.score-a.score).map(x=>x.m)
  r.visual=false
  r.ranked=true
  r.summary+=' · Possible atmosphere matches from documented scenes only · '+'Shared visual cues with '+seeds.map(id=>games.get(id)[1]).join(' / ')+' Genre exclusions use tags only.'
  if(!r.picks.length)r.message='No documented scenes match these filters.'
 }
 if(unknown.length){
  r.unknown=r.picks
  r.picks=[]
  for(const m of r.unknown)m.unverified=unknown.join(' · ')
 }
 return r
}

function runSearch(question,options,ai){
 const {scope,games,tags,selected=[],featured,eligible}=options
 const visual=visualRequest(question)
 const q=lower(question).replace(/[?!]+$/,'').replace(/\b(?:cinematic visuals|visually)\b[,:]?/g,' ').replace(/\s+/g,' ').trim()
 const visualTail=visual?similarityTarget(question).split(/\s+visually\b[,:]?\s*/):[]
 const like=visualTail.length===2?visualTail[0]:similarityTarget(q)
 const visualCount=visual?visualIds.filter(id=>games.has(id)).length:0
 const coverage=visual?'Cinematic Visuals · Curated style evidence for '+visualCount+' of '+games.size.toLocaleString()+' games. Other games are unclassified.':''

 const reviews=/\b(?:at least |with )?(\d[\d,]*)\+? (?:steam )?reviews?\b/
 const positive=/\b(?:at least |with )?(\d{1,3})%\+? positive\b/
 const volume=q.match(reviews),score=q.match(positive)
 const fail=message=>({understood:false,picks:[],summary:'',message})
 if(!visual&&!like&&!featured&&(scope==='solo'||scope==='catalog')&&!volume&&!score){
  const split=q.search(/\s+(?=(?:no|without|not|avoid|under|below|up to|at most|less than|excluding)\b)/)
  const prefix=(split<0?q:q.slice(0,split)).replace(/,$/,'')
  if((split>0||selected.length)&&prefix&&!parseLocal(prefix).understood&&!/\b(?:players?|friends?|crew|each|total|group|multiplayer|crossplay)\b/.test(prefix)){
   const rows=lookup(games,prefix,false,true)
   if(rows.length){
    const subset=new Map(rows.map(g=>[g[0],g]))
    const filtered=matchQuery(split<0?'':q.slice(split),{...options,games:subset},null)
    filtered.summary='Title · '+prefix+' · '+filtered.summary
    return filtered
   }
  }
  if(selected.length)return matchQuery(question,options,ai)
  const limit=q.match(budgetPattern)
  if(limit&&limit.index>0&&!q.slice(limit.index+limit[0].length).trim().replace(/^(?:each|per copy)$/,'')){
   const name=q.slice(0,limit.index).trim()
   if(name&&!parseLocal(name).understood&&!/\b(?:players?|total|crew)\b/.test(name)){
    const titles=matchQuery(name,options,null)
    if(titles.picks.length&&titles.picks.every(m=>m.catalog)){
     const f=parseLocal(q)
     return {...titles,summary:'Title · '+name+' · '+(f.inclusive?'Up to $':'Under $')+f.budget/100+' per copy · US snapshot',
      picks:titles.picks.filter(m=>withinBudget(m,f))}
    }
   }
  }
 }
 if(!visual&&!like&&!volume&&!score&&!featured){
  if(/^(?:highly|well|best)[ -]reviewed\b/.test(q))return fail('What minimum should I use? Try “90% positive” or “1000 reviews”. Only '+reviewedIds.length+' titles have snapshots.')
  return matchQuery(question,options,ai)
 }
 if(scope==='crew')return fail('Use Search Games for visual styles, similar titles or review filters. These use the full catalog.')
 if(visual&&!like&&/\bvisually\b/i.test(question))return fail('Which reference game? Enter a title after “like” and before “visually”.')
 if(score&&+score[1]>100||volume&&!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(volume[1]))return fail('Check the review threshold.')
 const minimum=volume?Number(volume[1].replaceAll(',','')):0
 if(!Number.isSafeInteger(minimum))return fail('Check the review count.')
 let rest=(like||q).replace(reviews,' ').replace(positive,' ').replace(/\s+/g,' ').trim()
 if(reviews.test(rest)||positive.test(rest))return fail('Use one review count and one positive percentage.')
 let seed,sharedMask
 if(like){
  const freeOnly=rest.match(/\s+(?:but |and )?free(?: to play)?$/)
  if(freeOnly)rest=rest.slice(0,freeOnly.index)
  const relative=rest.match(/\s+(?:(?:but|and|only) )?(?:cheaper|less expensive|lower priced)$/)
  if(relative)rest=rest.slice(0,relative.index)
  const cut=rest.search(
    /\s+(?=(?:under|below|less than|up to|at most|no|not|without|except|avoid|exclude|excluding|anything but|nothing|budget|within|cheaper than|for \d+|\d+[ -]players?|with cross[ -]?play)\b|\$)/)
  const name=(cut<0?rest:rest.slice(0,cut)).replace(/,$/,'')
  rest=cut<0?'':rest.slice(cut).trim()
  if(visualTail.length===2){
   const after=visualTail[1].replace(reviews,' ').replace(positive,' ').trim()
   if(reviews.test(after)||positive.test(after))return fail('Use one review count and one positive percentage.')
   rest=[rest,after].filter(Boolean).join(' ')
  }
  if(freeOnly)rest+=' free to play'
  if(relative||freeOnly){
   const exact=lookup(games,name,false,true)
   if(!exact.length)return fail('“'+name+'” is not in this catalog. Try '+(freeOnly?'free Building or free Survival games.':'Building or Survival with a dollar limit.'))
   if(relative){
    if(exact.length!==1||!exact[0][2])return fail('No unique reference price. Enter a dollar limit.')
    rest+=' under $'+exact[0][2]/100
   }
  }
  const choices=lookup(games,name,true)
  if(!choices.length)return fail('That reference title is not indexed in this catalog. Try its Steam AppID or exact title.')
  if(choices.length>1){
   const suffix=[visual?'visually':'',rest,volume?.[0],score?.[0]].filter(Boolean).join(' ')
   const references=choices.slice(0,4).map(([id,name])=>({id,name,unclassified:visual&&!visualFor(id),query:('like '+id+' '+suffix).trim()}))
   return {...fail('Which reference game? Choose a title or enter its Steam AppID.'),references}
  }
  seed=choices[0]
  // Skip broad multiplayer, ownership and platform flags.
  sharedMask=seed[3]&themeMask
  if(visual&&!visualFor(seed[0]))return {...fail('No visual evidence for '+seed[1]+'. Try a title with documented scenes. No gameplay tags substituted.'),summary:coverage}
  if(!visual&&!sharedMask)return fail('No theme tags available for '+seed[1]+'. Try a genre instead.')
 }
 if(!seed&&/^(?:games?|show me games?)$/.test(rest))rest=''
 const candidates=visual?visualIds:featured||(!seed?reviewedIds:null)
 const constrained=!!(rest||selected.length)
 const result=constrained?matchQuery(rest,{...options,games:visual?documented(games):games,crew:[],scope:'catalog',browse:true},null):{
   understood:true,summary:'Catalog · US snapshot per copy',picks:[]}
 if(!result.understood||result.needsCrew)return {...result,message:result.message||'Could not verify the remaining terms. Try a genre or a price limit.'}
 if(constrained&&result.message&&!result.picks.length&&!visual)return result
 const source=constrained?result.picks:(candidates||games.keys())
 // Count the pool before applying a review threshold, after every other constraint.
 const fullCatalog=!visual&&!seed&&!constrained&&!featured
 const reviewPool=volume||score?{total:fullCatalog?(eligible?Array.from(games.keys()).filter(eligible).length:games.size):0,known:0}:null
 const picks=[]
 for(const entry of source){
  const id=constrained?entry.id:entry,g=games.get(id)
  if(!g||id===seed?.[0]||eligible&&!eligible(id))continue
  const style=visual?visualMatch(id,seed?.[0]):null
  if(visual&&!style)continue
  const mask=seed&&!visual?sharedMask&g[3]:0
  if(!visual&&seed&&!mask)continue
  const r=reviewFor(id)
  if(reviewPool){
   if(!fullCatalog)reviewPool.total++
   if(r)reviewPool.known++
  }
  if((volume||score)&&(!r||r.total<minimum||score&&r.positive*100<+score[1]*r.total))continue
  const m=constrained?entry:catalogGame(g)
  if(visual)m.visual=style
  else if(seed){
   let count=0
   for(let bits=mask;bits;bits&=bits-1){
    count++
   }
   m.overlap=count
   m.sharedMask=mask
  }
  picks.push(m)
 }
 const summary=[coverage,seed?'Like '+seed[1]+(visual?' visually':' · shared themes first'):'',featured?'Featured games':'',volume?
   minimum.toLocaleString()+'+ reviews':'',score?score[1]+'%+ positive':'',result.summary].filter(Boolean).join(' · ')
 const ranked=visual?picks.sort((a,b)=>b.visual.points-a.visual.points||a.id-b.id):seed?bestReviewed(picks).sort((a,b)=>b.overlap-a.overlap):picks
 if(visual&&!picks.length&&!reviewPool?.total)return {...result,visual,summary,picks:[],message:'No documented visual matches meet every constraint. Unclassified games stay unknown.'}
 const visualFilters=visual?[rest,volume?.[0],score?.[0]].filter(Boolean).join(' '):''
 return {...result,visual,visualFilters,picks:ranked,reviewPool,similar:!!seed,seedId:seed?.[0],summary,message:picks.length?'':reviewPool?.total&&!reviewPool.known?
  'No review snapshots for these games. Remove the review minimum to see them.':'No matches with this evidence.'}
}

export const catalogGame=g=>{
  const [id,name,price,flags]=g
  // Most titles have no reviewed mode. Avoid allocating empty crew arrays for them.
  if(!modes[id]){
   const free=isFree(price,flags)
   return {id,name,price,flags,free,catalog:true,confidence:'Unverified',ready:false,cost:price===0&&!free?null:price}
  }
  const item=compare(g,[])
  return {...item,catalog:true,cost:item.price===0&&!item.free?null:item.price,ready:false,status:'Catalog'}
 }

function matchQuery(question,{crew,games,tags,browse=false,scope=null,selected=[],omit=null},ai=null){
 const q=scope==='catalog'?normalizeParty(lower(question)):numericCounts(lower(question))
 const base=parseLocal(q,selected)
 const empty={understood:false,picks:[],summary:''}
 if(!q&&!selected.length)return empty
 const conflict=selected.find(t=>base.exclude.includes(t))
 if(conflict)return {...empty,message:'Remove '+conflict+' from the picker or remove its exclusion from your question.'}
 const unavailable=[...selected,...base.filters,...base.exclude].find(t=>!Object.hasOwn(aliases,t)||!tags.includes(t))
 if(unavailable)return {...empty,message:'Catalog tag unavailable: '+unavailable}
 if(base.bad)return {...empty,message:'This request includes an unsupported topic. Try a game title or genre alone.'}
 if(/\b(?:price of|buy|find|under|budget)\b/.test(q)&&/\b(?:groceries|cars?|phones?|shoes?|pizza|laptops?)\b/.test(q))return empty
 // Recompute from this crew so stale results or provider fields cannot supply ownership.
 const fail=message=>({...empty,message})
 const unsupported=q.match(/\b(steam deck|voice chat|cross[ -]?play)\b/)
 if(unsupported)return {...fail('Cannot verify '+unsupported[0]+'. Remove that requirement to search.'),summary:[...base.filters,
   ...base.exclude.map(t=>'No '+t),base.coop?'Co-op':''].filter(Boolean).join(' · ')}
 if(/\b(on sale|live price|current price)\b/.test(q))return fail('Live price unavailable. Search shows dated US snapshots only.')
 if(/\b(?:games? like|similar to)\b/.test(q))return fail('Which title should I compare? Enter a title after “games like”.')
 if(/\bappid of\b/.test(q))return fail('Search by title and check the Steam store link for the AppID.')
 if(/^cheap(?: games?)?[?!.]*$/.test(q)||base.understood&&/\bcheap\b/.test(q))return fail('What is your budget? Try “under $10 each” or “$20 total”.')
 const friends=q.match(/\b(\d+) friends?\b/)
 if(friends){
  const n=Number(friends[1])
  if(!Number.isSafeInteger(n+1)||!n)return fail('Enter the total player count including you.')
  const pattern=scope==='solo'?/\b(?:we can play )?(?:with |for )?\d+ friends?\b/:/\b(?:with |for )?\d+ friends?\b/
  const choices=[n,n+1].map(players=>({players,query:q.replace(pattern,players+' players')}))
  return {...fail('How many players including you? '+(scope==='solo'?'Choose a catalog search size.':'Choose your crew size.')),choices,summary:base.filters.join(' · ')}
 }
 if(/\b(?:under|less than|below|up to|at most|within|no more than) \d+[ -]players?\b/.test(q))return fail('Which player count should I check? Enter one size or a range such as 2–4 players.')
 if(/\b(no|without|except|excluding|anything but) \w+(?:,| and| or| nor) (?!no |without |not )/.test(q)&&base.exclude.length&&
   base.filters.length)return fail('Which genres should I exclude? Put “no” before each excluded genre.')
 const range=q.match(/\b(?:for )?(\d+)\s*(?:[-–]|to)\s*(\d+) players?\b/)
 const size=range||q.match(/\b(?:for (\d+)(?: (?:players?|people))?|(\d+)[ -]players?|all (\d+) of us)\b/)
 const count=size?Number(size[1]||size[2]||size[3]):null
 const upper=range?Number(range[2]):count
 if(size&&(!count||upper<count||!Number.isSafeInteger(upper)))return fail('Enter a positive player count or an ascending range.')
 const total=/\b(total|for all of us)\b/.test(q)
 if(total&&base.each)return fail('Is the budget per copy or for the whole crew?')
 if(base.budget!==null&&budgetPattern.test(q.replace(budgetPattern,' ')))return fail('Which single spending limit should I use?')
 const away=/\b(one|1) copy away\b/.test(q)
 const person=q.match(/\b([\p{L}\d_-]+) (?:doesn['’]?t|does not) (?:have|own)\b/u)
 const ready=!base.owned&&!base.missing&&!away&&!person&&/\b(we can play|all \d+ of us can play|ready now)\b/.test(q)
 const crewOnly=away||!!person||ready
 const general=base.understood&&!base.filters.length&&!base.exclude.length&&!base.coop&&!base.free&&
  !base.owned&&!base.missing&&base.budget===null&&!crewOnly
 const social=scope==='catalog'&&(general||/\b(friends?|mates?|we|together)\b/.test(q))
 const multi=social||/\bmultiplayer\b/.test(q)
 const f2p=/\bfree to play\b/.test(q)
 const rest=(social?q.replace(/\b(?:my )?(?:friends?|mates?)\b/g,' '):q).replace(person?.[0]||'',' ').replace(
   /\b(?:what['’]s )?(?:one|1) copy away\b/,' ').replace(/\bready now\b/,' ').replace(/\bmultiplayer\b/,' ')
 const scoped=crewOnly||base.owned||base.missing||/\b(we|our|my|crew|library|own|owned|together|group|total|us)\b/.test(q)
 // A sample crew is never evidence about the person opening a fresh copy.
 if(scope==='solo'){
  const needsCrew=crewOnly||base.owned||base.missing||
    /\b((?:our|my) (?:games|crew|library|libraries|group)|in common|owned|i own|group total|total budget|we (?:all |both )?(?:can |could )?(?:play|have|need|share)|who (?:owns|has|can play))\b/.test(
    q)
  if(needsCrew||base.budget!==null&&scoped&&!base.each)
   return {...empty,needsCrew:true,message:'Add games in My library to check ownership and group costs. Or browse by title, tags or a per-copy budget.'}
  crew=[]
  scope='catalog'
 }
 if(scope==='catalog'&&(crewOnly||base.owned||base.missing||base.budget!==null&&scoped&&!base.each))return {...empty,message:
   'Add your games in My library and open Ask to check ownership or a group total.'}
 if(scope==='crew'&&!crew.some(p=>p.ids.length))return {...empty,message:'Add games in My library first, or use Search Games to explore the catalog.'}
 const people=person?crew.filter(p=>lower(p.name)===person[1]):[]
 if(person&&people.length!==1)return fail('Use one unique name from this crew to check shared copy needs.')
 const canBrowse=browse&&scope!=='crew'&&(!scoped||scope==='catalog')
 const pool=scope==='catalog'?[]:rank(games,crew)
 const cleanTitle=s=>lower(s).replace(/[?!.]+$/,'')
 const requested=cleanTitle(q).match(/\bwho (?:needs(?: to buy)?|has to buy|is missing) (?:a copy of )?(.+)$/)?.[1]
 const named=requested&&!/^(?:a copy|what|which games?|to buy|to buy what)$/.test(requested)
 const target=named?requested.split(budgetPattern,1)[0].trim():q
 const title=pool.find(m=>cleanTitle(m.name)===cleanTitle(target))
 const ext=validateIntent(ai)
 const interpreted=ext?.understood&&(ext.filters.length||ext.exclude.length||ext.coop||ext.free)
 if(!interpreted&&!selected.length&&canBrowse&&!multi&&!crewOnly&&!size&&base.budget===null&&!base.free&&!base.coop&&!base.exclude.length&&(!base.filters.length||remainingWords(q,base,size))){
  const needle=cleanTitle(q)
  if(!needle)return empty
  if(/^\d+$/.test(needle)&&games.has(Number(needle)))return {understood:true,picks:[catalogGame(games.get(Number(needle)))],summary:'Catalog · Steam AppID · US snapshot per copy'}
  const titles=lookup(games,needle)
  if(titles.length)return {understood:true,ranked:true,picks:titles.map(catalogGame),summary:"Catalog · Title search · US snapshot per copy"}
 }
 if(named&&selected.length)return {...empty,message:'Clear the selected tags to ask who needs a specific title.'}
 if(browse&&named&&size)return {understood:false,picks:[],summary:requested,message:'Ask who needs the title separately from the player count.'}
 if(named||title&&!size&&!base.filters.length&&!base.exclude.length){
  const picks=title&&(!named||withinBudget(title,base)&&(base.budget===null||base.each||title.copyCount===0))?[title]:[]
  return {understood:true,picks,summary:'In your crew’s libraries'+(base.budget===null?'':' · '+(base.inclusive?'Up to $':'Under $')+base.budget/100+(base.each?' per copy':' total'))}
 }
 const f=ext?.understood?{...ext}:base
 if(!f.understood&&!size&&!crewOnly&&!multi)return canBrowse&&(/^\d+$/.test(q)||/^(?:title |appid |[“"])/.test(q))?fail(
   'Title or AppID not indexed in this catalog.'):{...fail('Search not understood. Try a title, Steam AppID or genre.'),unparsed:true}
 if(base.budget!==null){f.budget=base.budget;f.inclusive=base.inclusive;f.each=base.each}
 for(const k of ['free','owned','coop','each','missing'])f[k]||=base[k]
 if(scope==='catalog'&&(f.owned||f.missing))return fail('Use Crew to check ownership or missing copies.')
 if(base.budget===null&&f.budget!==null)return fail('Please enter a specific price limit.')
 if(interpreted){
  f.filters=[...new Set([...base.filters,...f.filters])]
  f.exclude=[...new Set([...base.exclude,...f.exclude])]
  if(f.filters.some(tag=>f.exclude.includes(tag)))return fail('The requested tags conflict. Which should I exclude?')
 }else if(base.filters.length||base.exclude.length){f.filters=base.filters;f.exclude=base.exclude}
 const group=crew.length>1
 const required=f.filters
 if(omit&&required.length>1&&required.includes(omit))f.filters=required.filter(t=>t!==omit)
 const alternatives=!omit&&required.length>1?required:[]
 const special=[range&&scope==='crew'?count+'–'+upper+' requested':'',multi?'Multiplayer':'',ready?'Ready now (no vetoes)':'',away?'One copy away':'',person?'Confirmed missing for '+people[0].name:'']
 const details=[...special,...f.filters,...f.exclude.map(t=>'No '+t),f.coop?'Co-op':'',range?count+'–'+upper+' players (any size)':size?
   count+' players':'',f2p?'Free to play':f.free?'Free':'',f.owned?'All report a copy':'',f.missing?'Missing copies':'',f.budget===null?'':(
   f.inclusive?'Up to $':'Under $')+f.budget/100].filter(Boolean).join(' · ')
 let unchecked=''
 const clarify=message=>({understood:false,picks:[],summary:details,message})
 if(browse){
  const extra=remainingWords(rest,base,size)
  // An interpretation may cover soft wording, never residual numbers or hard requirements.
  const soft=interpreted&&/^[a-z]+$/i.test(extra)&&!neg.test(extra+' ')
  if(extra&&!soft&&(scope!=='catalog'||hardRemainder.test(extra)))return clarify('Cannot verify “'+extra+'”. Remove that detail or search by game title.')
  if(extra&&!soft)unchecked=' · Not checked: “'+extra+'”'
  if(size&&scope!=='catalog'&&(scoped||scope==='crew')&&(crew.length<count||crew.length>upper))return clarify('The crew has '+crew.length+' players. Check the requested player count.')
 }
 const hasLibrary=scope!=='catalog'&&crew.some(p=>p.ids.length)
 const useCrew=(!browse||hasLibrary)&&(!size||crew.length>=count&&crew.length<=upper)
 const has=(m,t)=>tags.includes(t)&&Boolean(m.flags&(1<<tags.indexOf(t)))
 const crewBudget=hasLibrary&&f.budget!==null&&!f.each
 const estimates=[]
 const fits=m=>{
  if(size&&(!m.mode||!verifiedFit(m.id,Math.max(count,m.mode[0]))||m.mode[0]>upper))return false
  if(multi&&!has(m,'Multiplayer')||f2p&&!m.free)return false
  if(ready&&(!m.ready||crew.some(p=>p.veto===m.id)))return false
  if(away&&(m.copyCount!==1||!m.fits)||person&&!m.needed.includes(people[0].name))return false
  if(!m.catalog&&group&&!m.fits)return false
  if(f.owned&&m.owned!==crew.length||f.missing&&!m.needed.length)return false
  if(f.free&&(m.catalog?!m.free:m.cost!==0))return false
  if(f.coop&&!supportsCoop(m))return false
  if(!matchesExclusions(f,m.flags,tags,t=>has(m,t))||f.filters.some(t=>!has(m,t)))return false
  if(!withinBudget(m,f))return false
  if(crewBudget&&(m.copyCount!==0||m.unknown)){
   if(m.copyCount>0&&!m.unknown&&m.cost>0&&estimates.length<3)estimates.push(m)
   return false
  }
  return true
 }
 const picks=(useCrew?pool:[]).filter(fits)
 for(const m of picks)Object.assign(m,tally(crew,m.id))
 picks.sort((a,b)=>Number(b.ready)-Number(a.ready)||b.owned-a.owned||
  a.vetoes-b.vetoes||b.points-a.points||b.votes-a.votes||(a.cost??Infinity)-(b.cost??Infinity))
 // A group budget cannot be converted into an individual store price.
 if(crewBudget&&size&&(crew.length<count||crew.length>upper))return clarify('The requested size differs from the crew. Specify a per-copy budget for catalog prices.')
 if(canBrowse&&!crewOnly&&!crewBudget&&!f.owned&&!f.missing&&(details||size)){
  // Keep crew results first, then include every other eligible catalog AppID once.
  const shared=new Set(picks.map(m=>m.id))
  const flags=f.filters.map(t=>tags.indexOf(t))
  // Prefer entries with mode evidence over tag-only results.
  function* candidates(){
   for(const id of Object.keys(modes))if(games.has(+id))yield games.get(+id)
   if(!size)for(const g of games.values())if(!modes[g[0]])yield g
  }
  for(const g of candidates()){
   if(shared.has(g[0])||!flags.every(i=>i>=0&&(g[3]&(1<<i))))continue
   const item=catalogGame(g)
   if(fits(item))picks.push(item)
  }
  return {understood:true,popular:social,picks,alternatives,summary:(shared.size?'Crew first + catalog':'Catalog')+' · '+details+(f.budget!==null?' per copy':'')+unchecked+' · US snapshot',
   message:picks.length?'':size?'No verified matches. Try removing the player count.':'No matches. Try one genre or a shorter title.'}
 }
 if(browse&&!hasLibrary&&scoped&&scope!=='catalog')return clarify('Add your games first to check ownership.')
 const desc=['Crew',...special,...f.filters,...f.exclude.map(t=>'No '+t),f.coop?'Co-op':'',f2p?'Free to play':f.free?'No purchases':'',
   f.owned?'All report a copy':'',f.missing?'Missing copies':'',f.budget===null?'':(f.inclusive?'Up to $':'Under $')+(f.budget/100)+(f.each?
   ' per copy':' total'),group?crew.length+' players':'Solo library preview'].filter(Boolean)
 return {understood:true,picks,estimates,alternatives,summary:desc.join(' · '),message:!picks.length&&crewBudget?
   'No confirmed crew match within that total. Unknown costs and dated estimates do not count.':''}
}

export function safePrompt(q){
 return typeof q==='string'&&q.trim().length>0&&q.length<=160&&
   !/https?:|@|steamcommunity|\d{10,}|[\w-]{30,}|api[ _-]?key|password|token|\b(?:[0-9][(). +\-]*){10,}|\b(?:\d{1,3}\.){3}\d{1,3}\b/i.test(q)
}

