import {isFree,multiplayerMask} from './catalog.js'
import {maxPlayers} from './limits.js'
import {reviewSnapshot} from './review-data.js'
import {decode,declaredFull,evidenceMap} from './lists.js'
export const sources={
 1245620:'https://en.bandainamcoent.eu/elden-ring/news/elden-ring-introduction-the-multiplayer-system',
 2357570:'https://overwatch.blizzard.com/en-us/news/24104605/director-s-take-opening-up-the-conversation-on-5v5-and-6v6/',
 2881650:'https://landfall.se/content-warning-press-kit',
 381210:'https://deadbydaylight.com/game/characters/?category=survivor',
 1172470:'https://apexdb.gg/modes/',
 230410:'https://www.warframe.com/en/news/the-shadowgrapher-available-now',
 570:'https://www.dota2.com/international/watch/',
 578080:'https://support.pubg.com/hc/en-us/articles/115004198834-How-to-play-PUBG',
 1426210:'https://www.ea.com/games/it-takes-two/it-takes-two/faq',
 2001120:'https://www.ea.com/games/split-fiction/split-fiction/features/friends-pass',
 1326470:'https://www.gamesradar.com/sons-of-the-forest-guide/',
 252950:'https://www.epicgames.com/help/c-37599050/c-32343914/quick-play-rocket-league-a24215159',
 413150:'https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/',
 440:'https://www.teamfortress.com/mvm/faq/',
 2622380:'https://en.bandainamcoent.eu/elden-ring/news/how-play-the-new-duo-expeditions-mode-elden-ring-nightreign'
}
export const modes={
 218620:[2,4,"Heist co-op"],
 361420:[2,4,"Online exploration"],
 386940:[2,4,"Online party"],
 394510:[2,4,"Squad co-op"],
 477160:[2,8,"Online puzzles"],
 728880:[2,4,"Online kitchens"],
 1217060:[2,4,"Adventure co-op"],
 1599600:[2,4,"Restaurant co-op"],
 1943950:[2,4,"Backrooms co-op"],
 1962700:[2,4,"Survival co-op"],
 2074920:[2,4,"Mission co-op"],
 2709570:[2,16,"Shop co-op"],
 2868840:[2,4,"Spire co-op"],
 1245620:[2,3,"Summon co-op"],2357570:[2,5,"5v5 team"],1172470:[2,3,"Battle Royale trios"],
 3241660:[2,6,"Online co-op"],2881650:[2,4,"Online co-op"],381210:[2,4,"Survivor team"],
 1274570:[2,4,"Online co-op"],1304930:[2,4,"Group trial"],493520:[2,4,"Expedition with bot fill"],
 1326470:[2,8,"Online survival"],230410:[2,4,"Follie’s Hunt"],570:[2,5,"5v5 unranked team"],
 582010:[2,4,"Quest co-op"],578080:[2,4,"Squads"],252950:[2,3,"Casual 3v3 team"],
 1426210:[2,2,"Friend’s Pass co-op"],2001120:[2,2,"Friend’s Pass co-op"],2622380:[2,3,"Expedition co-op"],
 548430:[2,4,"Online co-op"],413150:[2,8,"Farm co-op"],892970:[2,10,"Online survival"],
 1623730:[2,4,"Hosted co-op"],739630:[2,4,"Online co-op"],1966720:[2,4,"Online co-op"],
 632360:[2,4,"Online co-op"],553850:[2,4,"Squad co-op"],620:[2,2,"Puzzle co-op"],
 550:[2,4,"Campaign co-op"],1086940:[2,4,"Campaign co-op"],945360:[4,15,"Online party"],
 440:[2,6,"Boot Camp (MvM)"],431240:[2,12,"Online golf"],960090:[2,4,"Co-op"],239140:[2,4,"Campaign co-op"]
}
// Reviewed PC mode limits only. A multiplayer tag, team size or link alone
// does not verify a party limit. The two non-store sources are listed above.
const checkedLimits=new Map([
 // Windows review recorded in 8f7bd52, limited to the named Steam modes.
 [218620,4],[361420,4],[386940,4],[394510,4],[477160,8],[728880,4],
 [1217060,4],[1599600,4],[1943950,4],[1962700,4],[2074920,4],[2709570,16],[2868840,4],
 [548430,4],[413150,8],[440,6],[632360,4],[1966720,4],
 [739630,4],[892970,10],[1623730,4],[620,2]
])
for(const id of checkedLimits.keys())sources[id]??='https://store.steampowered.com/app/'+id+'/'
export const sample=[
 {name:"You",ids:[548430,413150,892970,632360,739630,550,440,620,1623730],mine:true},
 {name:"Mia",ids:[548430,413150,632360,739630,1966720,440,620]},
 {name:"Leo",ids:[548430,413150,892970,739630,1966720,440,1623730]},
 {name:"Ash",ids:[548430,413150,892970,632360,1966720,440,1623730]}
].map(p=>({...p,sample:true,complete:true,confirmedFull:true,evidence:"s".repeat(p.ids.length),vote:0}))
// All reviewed modes above start at two. Changing either bound needs a fresh review.
export function verifiedFit(id,size){
 const mode=modes[id]
 return !!mode&&mode[0]===2&&checkedLimits.get(id)===mode[1]&&
  Number.isSafeInteger(size)&&size>=mode[0]&&size<=mode[1]
}
const friendPassGames=new Set([1426210,2001120])
export function compare(g,crew){
 const [id,name,price,flags]=g,mode=modes[id]
 const free=isFree(price,flags)
 const states=crew.map(p=>{
  const map=p.library instanceof Map?p.library:evidenceMap(p)
  if(free)return 'Free to play'
  if(['private','unavailable'].includes(p.visibility))return 'Library unavailable'
  if(map.has(id)){
   const {source,claim}=decode(map.get(id))
   if(claim===2)return 'Families / shared'
   if(p.sample)return 'Sample owner'
   if(source===3)return 'Steam reported'
   if(claim===1)return 'Own copy declared'
   return ['Source unknown','Manual pick','Installed'][source]
  }
  if(p.access?.[id]==='play')return 'Possible access'
  if(p.visibility==='partial'||!declaredFull(p))return 'Unknown'
  return price===0?'Check offer':'Needs a copy'
 })
 const owner=x=>['Steam reported','Own copy declared','Sample owner'].includes(x)
 const owned=states.filter(owner).length
 const passEligible=crew.length===2&&friendPassGames.has(id)
 if(passEligible&&owned){
  for(let i=0;i<2;i++)if(states[i]==='Needs a copy')states[i]="Friend’s Pass"
 }
 const needed=crew.filter((p,i)=>states[i]==='Needs a copy').map(p=>p.name)
 const uncertain=states.map(x=>!owner(x)&&!['Needs a copy','Free to play','Friend’s Pass'].includes(x))
 const unknown=uncertain.filter(Boolean).length
 // An incomplete library cannot establish an exact purchase count.
 const passPair=passEligible&&needed.length===2
 const copyCount=unknown?null:passPair?1:needed.length
 // Legacy cost is the catalog estimate for sorting and budget filters only.
 const cost=copyCount===0?0:copyCount!==null&&validCents(price)?price*copyCount:null
 const size=crew.length
 const fits=verifiedFit(id,size)
 const confidence=!mode?'Unverified':verifiedFit(id,mode[1])?'Verified':'Estimated'
 const declared=states.includes('Own copy declared')
 const ready=!declared&&confidence==='Verified'&&fits&&copyCount===0
 const status=!mode?'Player limit unknown':confidence!=='Verified'?'Check estimated limit':!fits?'Needs '+mode[0]+'–'+mode[1]+' players':unknown?'Check libraries':ready?'Ready to play':copyCount===0?'Ready by declaration':'Missing copies'
 const votes=crew.filter(p=>p.vote===id).length
 return {id,name,price,flags,states,uncertain,declared,owned,needed,unknown,cost,copyCount,copies:copyCount,passPair,mode,modeKind:mode?.[2],confidence,fits,status,votes,free,ready}
}
export function rank(games,crew){
 const ids=new Set(crew.flatMap(p=>p.ids))
 const matches=[]
 const indexed=crew.map(p=>({...p,library:evidenceMap(p)}))
 for(const id of ids){
  const g=games.get(id)
  if(!g||(!modes[id]&&!(g[3]&multiplayerMask)))continue
  const pick=compare(g,indexed)
  if(pick.confidence==='Verified'&&crew.length>1&&!pick.fits)continue
  matches.push(pick)
 }
 const score=m=>m.ready?0:m.fits?1:2
 return matches.sort((a,b)=>score(a)-score(b)||b.votes-a.votes||b.owned-a.owned||(a.cost??Infinity)-(b.cost??Infinity))
}

// Include IDs outside the catalog so a player can review everything shared.
export function libraryPage(ids,games,query='',page=0){
 const q=query.trim().toLowerCase()
 const matches=q?ids.filter(id=>String(id)===q||games.get(id)?.[1].toLowerCase().includes(q)):ids
 const pages=Math.max(1,Math.ceil(matches.length/40))
 const index=Math.min(Math.max(0,page),pages-1)
 return {index,pages,total:matches.length,rows:matches.slice(index*40,index*40+40).map(id=>games.get(id)||[id,'App '+id])}
}
export function uncheckedGames(crew,games){
 const counts=new Map()
 for(const p of crew)for(const id of new Set(p.ids)){
  if(!modes[id]&&(games.get(id)?.[3]&multiplayerMask))counts.set(id,(counts.get(id)||0)+1)
 }
 return [...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a))
}

export function picksForView(list,view){
 if(view==='Ready now')return list.filter(m=>m.ready&&!m.vetoes)
 const missing=view==='One copy away'?1:view==='Two copies away'?2:0
 return missing?list.filter(m=>m.confidence==='Verified'&&m.copyCount===missing&&!m.unknown&&m.fits):list
}

// A text-only poll is safe to preview and copy without sharing an invite or names.
export function crewPoll(picks,stamp){
 const choices=picks.filter(m=>m.confidence==='Verified'&&!m.vetoes&&m.fits&&!m.unknown&&m.cost!==null&&(m.cost===0||validStamp(stamp))).slice(0,5)
 if(!choices.length)return ''
 const lines=choices.map((m,i)=>{
  const title=m.name.replace(/[\r\n\t]+/g,' ').replaceAll('@','＠')
  const cost=m.ready?'Ready now':m.declared&&m.cost===0?'Ready by declaration':'$'+(m.cost/100).toFixed(2)+' estimated total'
  return (i+1)+'️⃣ '+title+' · '+cost
 })
 return ['Game night — vote with a number',...lines,validStamp(stamp)?'USD estimates · Steam snapshot '+stamp+'. Check prices before buying.':'Check access before playing.'].join('\n')
}

// A vote belongs to a current crew member and a title still in the crew.
export function firstChoices(crew,games){
 const byId=new Map()
 for(const p of crew){
  if(!p.vote||!games.has(p.vote))continue
  if(!byId.has(p.vote)){
   const pick=compare(games.get(p.vote),crew)
   if(!crew.some(x=>x.ids.includes(p.vote)))continue
   byId.set(p.vote,pick)
  }
 }
 const picks=[...byId.values()].sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name))
 const cast=picks.reduce((sum,p)=>sum+p.votes,0)
 const leaders=picks.filter(p=>p.votes===picks[0].votes)
 const label=!cast?'No votes yet':leaders.length>1?'Tied for first':cast<crew.length?'Leading':'Top vote'
 return {picks,cast,leaders,label}
}

// Local public aggregate cache. No reviewer IDs, text or credentials.
// Valve IUserReviewsService/GetAppReviews/v1, first page, Steam purchases,
// all languages, all review types, unlimited day range, default off-topic filter.
export const reviewMinimum=500
export function normalizeReview(id,summary,at){
 if(!Number.isSafeInteger(id)||id<1||id>4294967295||!summary)return null
 const {total_positive:positive,total_negative:negative,total_reviews:total}=summary
 if(![positive,negative,total].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=4294967295)
   ||total===0||positive+negative!==total)return null
 if(typeof at!=='string'||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at)return null
 return Object.freeze({id,positive,total,rate:positive/total,at,source:'Steam',url:'https://store.steampowered.com/app/'+id+'/#app_reviews_hash'})
}
const reviewCache=new Map()
for(const [id,total_positive,total_negative,total_reviews,at] of reviewSnapshot){
 const record=normalizeReview(id,{total_positive,total_negative,total_reviews},at)
 if(record)reviewCache.set(id,record)
}
export const reviewFor=id=>reviewCache.get(id)
export let reviewedIds=Object.freeze([...reviewCache.keys()])
// Keep direct Steam snapshots when both sources report the same game.
export function addDatasetReviews(records){
 for(const [id,review] of records)if(!reviewCache.has(id))reviewCache.set(id,review)
 reviewedIds=Object.freeze([...reviewCache.keys()])
}
export function bestReviewed(items,lookup=reviewFor){
 const rated=[],rest=[]
 for(const item of items){
  const review=lookup(item.id)
  if(review?.total>=reviewMinimum)rated.push({item,review})
  else rest.push(item)
 }
 rated.sort((a,b)=>b.review.rate-a.review.rate||b.review.total-a.review.total||a.item.id-b.item.id)
 return rated.map(x=>x.item).concat(rest)
}

// No verified price feed yet. Never populate these from the catalog price,
// event membership, query strings, localStorage, or user-supplied content.
// A trusted adapter must supply independently checked single-game package
// identities and at most one current observation per package.
const steamPackages=new Map()
const steamQuotes=[]
export const maxQuoteAge=60*60*1000
export const saleReviewFloor=0.8

function quoteTime(value){
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value))return NaN
 const time=Date.parse(value)
 return Number.isFinite(time)&&new Date(time).toISOString()===value.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z')?time:NaN
}

const validCents=n=>Number.isSafeInteger(n)&&n>0&&n<=99999999
const validStamp=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(quoteTime(s+'T00:00:00Z'))
function normalizeOffer(raw,packages,now){
 if(!raw||raw.store!=='Steam'||raw.region!=='US'||raw.currency!=='USD'||raw.available!==true)return null
 const {id,packageId,edition,baseCents,currentCents,url,fetchedAt,expiresAt=null}=raw
 if(![id,packageId].every(n=>Number.isSafeInteger(n)&&n>0&&n<=4294967295))return null
 const expected=packages?.get(packageId)
 if(expected?.id!==id||expected.edition!==edition||typeof edition!=='string'||!edition.trim()||edition.length>80)return null
 if(url!=='https://store.steampowered.com/sub/'+packageId+'/')return null
 if(!validCents(currentCents))return null
 const seen=quoteTime(fetchedAt)
 const observed=raw.observedAt===undefined?seen:quoteTime(raw.observedAt)
 if(!(observed<=seen))return null
 const until=Math.min(observed+maxQuoteAge,expiresAt===null?Infinity:quoteTime(expiresAt))
 if(!Number.isFinite(now)||!(seen<=now&&now<until))return null
 return {id,packageId,edition,store:'Steam',region:'US',currency:'USD',baseCents,currentCents,
  url,fetchedAt,expiresAt,until}
}
export function normalizeDeal(raw,packages,now){
 const offer=normalizeOffer(raw,packages,now)
 if(!offer||!validCents(offer.baseCents)||offer.currentCents>=offer.baseCents)return null
 return {...offer,savings:(offer.baseCents-offer.currentCents)/offer.baseCents}
}

// Trusted inputs must be supplied separately from player or room data.
// No package mapping or offer ships enabled. Never reuse a snapshot as a quote.
export function groupPricing(m,stamp,{expected,quote,now=Date.now()}={}){
 const unavailable={exactCents:null,estimateCents:null}
 if(m.unknown||!Number.isSafeInteger(m.copyCount)||m.copyCount<0||m.copyCount>maxPlayers||!m.states.length)return unavailable
 if(!m.copyCount)return {...unavailable,exactCents:0}
 const estimateCents=validStamp(stamp)&&validCents(m.price)?m.copyCount*m.price:null
 if(expected?.verified!==true||expected.id!==m.id||!quote||quote.packageId!==expected.packageId||
    quote.id!==m.id||quote.packageId===m.id||!Number.isFinite(quoteTime(quote.observedAt)))return {...unavailable,estimateCents}
 const offer=normalizeOffer({...quote,fetchedAt:quote.fetchedAt??quote.observedAt},
  new Map([[expected.packageId,expected]]),now)
 return {estimateCents,exactCents:offer?m.copyCount*offer.currentCents:null}
}

export function currentDeals(games,sort,{quotes=steamQuotes,packages=steamPackages,now=Date.now(),lookup=reviewFor}={}){
 if(!['discount','reviewed'].includes(sort)||!Array.isArray(quotes)||quotes.length>40)return []
 const duplicates=new Set(),seen=new Set(),out=[]
 for(const q of quotes){
  if(seen.has(q?.packageId))duplicates.add(q?.packageId)
  seen.add(q?.packageId)
 }
 for(const raw of quotes){
  if(duplicates.has(raw?.packageId))continue
  const d=normalizeDeal(raw,packages,now)
  if(!d||!games.has(d.id))continue
  if(sort==='reviewed'){
   const r=lookup(d.id)
   if(!r||r.id!==d.id||!(r.total>=reviewMinimum&&r.rate>=saleReviewFloor&&r.rate<=1))continue
  }
  out.push(d)
 }
 out.sort((a,b)=>b.savings-a.savings||a.currentCents-b.currentCents||a.packageId-b.packageId)
 return sort==='reviewed'?bestReviewed(out,lookup):out
}

// Public copy contains only the catalog title, tally, aggregate conditions
// and Steam link. Room names, invite URLs and player details stay out.
export function roomPlan(snapshot,games,stamp,pricing){
 const outcome=snapshot.outcome
 if(outcome?.state!=='winner'||outcome.leaders.length!==1)return null
 const [{id,votes,points}]=outcome.leaders
 const game=games.get(id)
 if(!game)return null
 const m=compare(game,snapshot.players)
 const title=m.name.replace(/[\r\n\t]+/g,' ').replaceAll('@','＠')
 const link='https://store.steampowered.com/app/'+id+'/'
 const score=(outcome.hostChoice?'Host broke a tie · ':'')+votes+' of '+outcome.total+' ranked this game · '+points+' points'
 const mode=!m.mode?'Player limit unknown':m.confidence+' limit · '+m.modeKind+' · '+m.mode[0]+'–'+m.mode[1]+' players'
 const totals=groupPricing(m,stamp,pricing)
 const priceText=totals.exactCents!==null?'$'+(totals.exactCents/100).toFixed(2)+' total before tax · Steam US':
  totals.estimateCents===null?'Total unavailable':'Estimated $'+(totals.estimateCents/100).toFixed(2)+' total before tax · US snapshot '+stamp+'. Current total unavailable.'
 const access=m.unknown?'Additional copies unknown. Total unavailable. Confirm independent access.':
  m.copyCount===0?(m.free?'Free to play':m.states.includes('Friend’s Pass')?'Check Friend’s Pass access':m.declared?'Independent copies declared':'Copies reported by players')+' · $0 additional cost':
  m.copyCount+' additional '+(m.copyCount===1?'copy':'copies')+' needed · '+
   priceText
 const playable=m.ready||(m.declared&&m.fits&&m.confidence==='Verified'&&m.copyCount===0)
 const heading=playable?'We’re playing':outcome.hostChoice?'Host pick after tie':'Vote winner'
 const condition=m.confidence!=='Verified'?'Confirm the player limit before playing.':!m.fits?'This mode does not fit the group.':m.copyCount>0?'Check the current store price before buying.':''
 const preview=[heading+' '+title,score,mode,access,condition,link].filter(Boolean).join('\n')
 return {m,totals,heading,score,mode,access,condition,link,preview}
}
