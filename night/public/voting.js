// Both the Worker and the offline page use these rules. The first choice
// remains readable by clients that only understand a single vote.
const validVoteId=id=>Number.isSafeInteger(id)&&id>0&&id<2147483648
export function ballot(p,available){
 const allowed=id=>validVoteId(id)&&(!available||available.has(id))
 const veto=allowed(p.veto)?p.veto:0
 const choices=Array.isArray(p.ranking)?p.ranking:[p.vote]
 const ranking=[...new Set(choices.filter(id=>allowed(id)&&id!==veto))].slice(0,3)
 return {vote:ranking[0]||0,ranking,veto}
}

export function vote(p,id,kind='vote'){
 if(!['vote','rank','veto'].includes(kind))throw new RangeError('Choose a voting option.')
 if(!validVoteId(id)&&!(kind==='vote'&&id===0))throw new RangeError('Choose a game in the room.')
 let {ranking,veto}=ballot(p)
 if(kind==='veto'){
  veto=veto===id?0:id
  ranking=ranking.filter(x=>x!==veto)
 }else{
  if(kind==='vote')ranking=id?[id]:[]
  else if(ranking.includes(id))ranking=ranking.filter(x=>x!==id)
  else{
   if(ranking.length===3)throw new RangeError('Remove a ranked game before adding a fourth.')
   ranking.push(id)
  }
  if(veto===id)veto=0
 }
 return {...p,vote:ranking[0]||0,ranking,veto}
}

// Remove a choice only if the last player sharing its game edited it out
// or left. An unchanged player keeps the same object, avoiding extra writes.
export function pruneVotes(crew){
 // At most 48 IDs need checking, even in a room with 120,000 library entries.
 const available=new Set()
 for(const p of crew){
  const {ranking,veto}=ballot(p)
  for(const id of ranking)available.add(id)
  if(veto)available.add(veto)
 }
 for(const id of available)if(!crew.some(p=>p.ids.includes(id)))available.delete(id)
 return crew.map(p=>{
  const next=ballot(p,available)
  if(p.vote===next.vote&&p.veto===next.veto&&Array.isArray(p.ranking)&&
   p.ranking.length===next.ranking.length&&p.ranking.every((id,i)=>id===next.ranking[i]))return p
  return {...p,...next}
 })
}

export function tally(crew,id){
 let points=0,votes=0,vetoes=0
 if(validVoteId(id))for(const p of crew){
  if(p.veto===id){vetoes++;continue}
  const index=Array.isArray(p.ranking)?p.ranking.indexOf(id):p.vote===id?0:-1
  if(index>=0&&index<3){votes++;points+=3-index}
 }
 return {points,votes,vetoes}
}

export function compareVotes(a,b){
 return a.vetoes-b.vetoes||b.points-a.points||b.votes-a.votes||a.id-b.id
}

// Only the room server calls this with stored member records. An AppID can
// order equal rows for display, but must never decide a tied outcome.
export function roomOutcome(members){
 const available=new Set(members.flatMap(p=>p.ids))
 const ballots=members.map(p=>ballot(p,available))
 const ids=new Set(ballots.flatMap(p=>p.ranking))
 const cast=ballots.filter(p=>p.ranking.length).length
 const eligible=[...ids].map(id=>({id,...tally(ballots,id)})).filter(m=>!m.vetoes)
 const high=Math.max(0,...eligible.map(m=>m.points))
 const leaders=eligible.filter(m=>m.points===high)
 const state=members.length<2?'invite':cast<members.length?'waiting':
  !leaders.length?'vetoed':leaders.length>1?'tie':'winner'
 return {state,cast,total:members.length,leaders}
}
