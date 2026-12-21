import {artIds,contentNotes} from './data/display.js'
import {themeMask,checkCatalog} from './catalog.js'
import {validLibrary,maxGames,maxPlayers,maxGroups,maxNickname,maxRoomName,roomHours,gameLimitText} from './limits.js'
import {contentAllowed} from './content-policy.js'
import {normalize,labelKeys,mentions,adultTag,softwareTag,blockedLabels,discover,discoveryIndex,recommendations,sortDiscovery} from './discovery.js'
import {catalogGame} from './search.js'
import {addDatasetReviews} from './match.js'
import {paidFirst} from './price-sort.js'
import {readTags,mergeTags} from './tag-db.js'
import {tagIndex} from './tag-index.js'
import {visualFor,visualRequest} from './visuals.js'
import {capabilities,connections} from './connections.js'
import {semanticInput,usesLocalTags,contentRequest,storyPlan,validOrder,correction,carryFilters,refine,parseLocal,search,safePrompt,aliases,similarityTarget} from './search.js'
import {groupPricing,roomPlan,compare,rank,modes,sample,sources,libraryPage,uncheckedGames,picksForView,crewPoll,firstChoices,reviewFor,reviewedIds,bestReviewed,reviewMinimum} from './match.js'
import {declaredFull,evidenceMap,decode,encode,sourceNames,parseList,encodeList,addList,listChange,installedIds,listBytes} from './lists.js'
import {sky} from './sky.js'
import {ballot,vote,tally,compareVotes,pruneVotes} from './voting.js'
sky()
const $=q=>document.querySelector(q),box=$("dialog"),dash=$("#dash")
const esc=s=>String(s).replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]))
const money=n=>n==null?'Unknown':n===0?'$0':'$'+(n/100).toFixed(2)
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')
const disk=location.protocol==='file:'||location.hostname.endsWith('.github.io'),local=()=>!room
function read(k,d){try{return JSON.parse(localStorage.getItem('hop:'+k))??d}catch{return d}}
function write(k,v){try{localStorage.setItem('hop:'+k,JSON.stringify(v))}catch{tell('Can’t save on this browser.')}}
const blank=()=>({name:'',ids:[],complete:false,mine:true})
let identity=read('identity',{token:random(),account:false,me:blank(),groups:[]})
function localCrew(){return read('local',null)||(identity.me.name?[structuredClone(identity.me)]:null)}
function restoreCrew(){
 const saved=localCrew()
 return {crew:saved||structuredClone(sample),demo:!saved}
}
let {crew,demo}=restoreCrew()
let groups=read("groups",[]),room='',info=null
let rows=[],games,tags,stamp,list=[],view='All picks',take=8,answer=null,draft,timer,refresh=0,busy=false
const initial=location.hash.slice(1)
const own=()=>crew.find(x=>x.mine)||identity.me
const acct=()=>write('identity',identity)
acct()
function tell(s){clearTimeout(timer);$('#notice').hidden=false;$('#notice').textContent=s;timer=setTimeout(()=>$('#notice').hidden=true,3200)}
function modal(h,s){
 $('#heading').textContent=h;$('#panel').innerHTML=s;$('#error').textContent=""
 if(!box.open)box.showModal()
 box.scrollTop=0
}
const btn=(a,t,c='soft')=>'<button class="'+c+'" data-act="'+a+'">'+t+'</button>'
const actions=(...b)=>'<div class="actions">'+b.join('')+'</div>'
const line=(a,b)=>'<div class="line">'+a+b+'</div>'
const entry=(a,t,r)=>'<button class="mini" data-act="'+a+'"><span>'+esc(t)+'</span><small>'+esc(r)+'</small></button>'
const badge=m=>'<span class="badge '+(m.ready?'yes':m.needed.length?'warn':'')+'">'+esc(m.status)+'</span>'
let discovery,descriptions={},summariesReady
const onlySaved=$('#onlySaved')
onlySaved.onchange=()=>{
 if(onlySaved.checked&&!identity.me.ids.length){onlySaved.checked=false;edit(-1,'profile');return}
 if(answer?.scope==='catalog'&&!answer.feed){answer.order=null;answer.page=0;showAnswer(answer)}
 else if(onlySaved.checked)action('feed:library')
 else action('feed:popular')
}
const includeAdult=$('#includeAdult')
includeAdult.checked=false
includeAdult.onchange=()=>{
 if(!answer||answer.scope==='crew')return
 if(answer.feed){answer.page=0;answer.order=null;showAnswer(answer)}
 else ask(answer.raw,true)
}
const hideSoftware=$('#hideSoftware')
hideSoftware.onchange=()=>{
 includeAdult.onchange()
}
const remoteArt=$('#remoteArt')
remoteArt.checked=read('remoteArt',false)===true
remoteArt.onchange=()=>{
 write('remoteArt',remoteArt.checked)
 for(const cover of document.querySelectorAll('.cover[data-cover]')){
  const g=games?.get(+cover.dataset.cover)
  if(g)cover.outerHTML=art({id:g[0],name:g[1]})
 }
}
function remoteCover(id){
 if(!remoteArt.checked||disk)return ''
 const hash=discovery?.rows.get(id)?.[5]
 return 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/'+id+'/'+(hash?hash+'/':'')+'header.jpg'
}
function art(m){
 const img=artIds.includes(m.id)?'art/'+m.id+'.jpg':remoteCover(m.id)
 const title=esc(m.name)
 return '<span class="cover" data-cover="'+m.id+'" role="img" aria-label="'+title+'" title="'+title+
   '"><span class="coverTitle" aria-hidden="true">'+title+'</span>'+(img?
   '<img loading="lazy" referrerpolicy="no-referrer" decoding="async" alt="" src="'+img+'">':'')+'</span>'
}
document.addEventListener('error',e=>{if(e.target.matches?.('.cover img'))e.target.remove()},true)

async function api(action,data={},token=identity.token){
 if(disk)throw Error('Online rooms need the server version. You can compare local players here.')
 const payload=['create','join','poll','vote','resolve','leave','ask','status'].includes(action)?{room,token,...data}:{token,...data}
 const fallback=action==='steam'?'Steam import unavailable. Your selection is unchanged. Choose games manually or try later.':
  action==='status'?'Connections unavailable. Local search still works.':'Server unavailable. Check the room before retrying a change.'
 let res,out
 try{
  const signal=AbortSignal.timeout(action==='steam'?12000:action==='ask'?10000:8000)
  res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal,redirect:'error'})
  out=await res.json()
  if(!out||typeof out!=='object')throw Error()
 }catch{throw Object.assign(Error(fallback),{status:res?.status===429?429:503})}
 if(!res.ok)throw Object.assign(Error(out.error||'Server unavailable.'),{status:res.status})
 return out
}
const labels=m=>tags.filter((t,i)=>m.flags&themeMask&(1<<i))
let missingFor=''
const pollURL=()=>location.origin+location.pathname+'#'+room
const confidence=m=>m.confidence||'Unverified'
const modeNote=m=>[confidence(m)+' limit',m.modeKind||'',m.mode?m.mode[0]+'–'+m.mode[1]+' players':'Check capacity'].filter(Boolean).join(' · ')
function row(m){
 const note=modeNote(m)+(m.vetoes?' · Vetoed':'')
 return '<button class="game" data-act="game:'+m.id+'">'+art(m)+'<span class="info"><b>'+esc(m.name)+'</b><small>'+esc(note)+'</small>'+(
   m.votes?'<span class="votes">▲ '+m.votes+' vote'+(m.votes===1?'':'s')+'</span>':'')+
   '</span><span class="stat"><small>Owners reported</small><strong>'+m.owned+' / '+crew.length+
   '</strong></span><span class="stat"><small>Group estimate</small><strong>'+money(m.cost)+'</strong></span><span class="status">'+badge(
   m)+'</span></button>'
}
function votePanel(){
 if(room)return '<button class="ballot" data-act="result"><span class="info"><small>Room result · Ranked votes</small><b>'+esc(
   resultLabel(info.outcome))+'</b></span><span>View result →</span></button>'
 const {cast,label,leaders}=firstChoices(crew,games)
 if(!cast)return room&&crew.length>1?'<p class="sm">Open a game to vote. You can change your pick anytime.</p>':''
 const first=leaders[0]
 return '<button class="ballot" data-act="standings"><span class="info"><small>'+esc(label)+' · '+cast+' of '+crew.length+
   ' voted</small><b>'+esc(leaders.length===1?first.name:leaders.length+' games tied at '+first.votes)+
   ' </b></span><span>First choices →</span></button>'
}
function standings(){
 const {picks,cast}=firstChoices(crew,games)
 modal('Crew votes · first choices','<p>'+cast+' of '+crew.length+' voted. Open a game to change or remove your vote.</p>'+picks.map(m=>
  '<button class="mini ballot-row" data-act="game:'+m.id+'">'+art(m)+'<span class="info"><b>'+esc(m.name)+'</b><small>'+esc(m.status)+
    ' · '+money(m.cost)+' estimate · '+stamp+'</small><span class="meter"><i style="width:'+(100*m.votes/crew.length)+
    '%"></i></span></span><strong>'+m.votes+'</strong></button>'
 ).join('')+actions(btn('close','Back to picks')))
}
let pollPreview=''
function draw(reset=false){
 if(reset){heldSearch=null;missingFor='';turn++;$('#ask button').disabled=false;view='All picks';take=8;answer=null}
 list=rank(games,crew).map(m=>Object.assign(m,tally(crew,m.id)))
 if(!crew.some(p=>p.name===missingFor))missingFor=''
 const ready=list.filter(m=>m.ready&&!m.vetoes).length
 const shared=list.filter(m=>m.owned===crew.length).length
 const title=demo?'Sample crew':room?info.name:'On this device'
 document.body.dataset.catalog='ready'
 if(assistant)refreshAsk()
 $('#roomLabel').textContent=!board?'STEAM DISCOVERY · SOLO OR CREW':title+'   /   '+crew.length+' player'+(crew.length===1?'':'s')
 $('#profile').textContent=identity.account?'My account':'My library'
 const tabs=['All picks','Ready now','One copy away']
 if(crew.length>=3)tabs.push('Two copies away')
 if(!tabs.includes(view)){view='All picks';return draw()}
 const gaps=view==='One copy away'?1:view==='Two copies away'?2:0
 let items=picksForView(list,view)
 if(missingFor)items=items.filter(m=>m.needed.includes(missingFor))
 if(gaps)items.sort((a,b)=>(a.cost??Infinity)-(b.cost??Infinity)||compareVotes(a,b))
 const playerFilter='<label class="gap-filter">Missing a copy<select id="missingFor"><option value="">Anyone</option>'+crew.map((p,i)=>
   '<option value="'+i+'" '+(p.name===missingFor?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>'
 const people=crew.map((p,i)=>'<button class="person" data-act="member:'+i+'"><span class="face">'+esc(p.name[0].toUpperCase())+
   '</span><span class="info"><b>'+esc(p.name)+(p.mine&&p.name!=='You'?' (you)':'')+'</b><small>'+p.ids.length.toLocaleString()+(
   p.ids.length===1?' game · ':' games · ')+(declaredFull(p)?'Full list':p.complete?'Old list · review':'Partial list')+
   '</small></span><span>›</span></button>').join('')
 const count=tags.map((t,i)=>[t,!(themeMask&(1<<i))?0:crew.filter(p=>p.ids.some(id=>games.get(id)?.[3]&(1<<i))).length]).filter(a=>a[1]).sort((a,b)=>b[1]-a[1]).slice(0,3)
 const bars=count.map(([t,n])=>line('<small>'+esc(t)+'</small>','<small>'+n+' / '+crew.length+'</small>')+'<div class="meter"><i style="width:'+100*n/crew.length+'%"></i></div>').join('')
 const unchecked=uncheckedGames(crew,games)
 const titleCard=line('<h2>Your crew</h2>','<span class="badge">'+(demo?'Sample':room?(info.expires?roomHours+'h room':'Saved group'):'Local')+'</span>')
 const buttons=room?actions(btn('invite','Invite +','primary'),btn('leave',info.host?'Close room':'Leave')):actions(demo?btn('groups',
   'My groups'):btn('add','+ Add player'),btn('new',disk?'New crew':'Start room','soft'))
 const message=demo?'Try this sample or start with your own games.':room?'Anyone with the invite can join.'+(info.expires?' Ends '+
   new Date(info.expires).toLocaleString()+'.':''):'Only saved on this device.'
 pollPreview=crewPoll(items,stamp)
 if(demo&&pollPreview)pollPreview='Sample crew · '+pollPreview
 dash.innerHTML='<div class="grid"><section class="card">'+line('<h2 tabindex="-1">Best picks for your group</h2>',btn('random',
   '⚄  Pick one','roll'))+'<p class="sm">'+ready+' ready now · '+shared+' games with all copies reported</p>'+votePanel()+
   '<div class="tabs">'+tabs.map(x=>btn('tab:'+x,x,x===view?'active':'')).join('')+'</div><div class="tools">'+btn('ballot','Crew poll',
   'soft')+(view==='Ready now'?'':playerFilter)+'</div>'+(items.slice(0,take).map(row).join('')||'<div class="empty">'+(crew.length===1?
   'Add another player to find matches.':'No matches here yet. Try another filter or add games.')+'</div>')+(items.length>take?btn('more',
   'Show more ↓','more'):'')+(pollPreview?btn('pollText','Preview group poll','more'):'')+'<p class="secondary">'+stamp+
   ' US snapshot · Ready now uses reported Steam copies or free play and checked limits. Player declarations stay in All picks. Open a title to check access.</p></section><aside><section class="card">'+
   titleCard+'<p class="sm">'+esc(message)+'</p>'+people+buttons+(demo?btn('profile','Set up my library →','more'):local()?btn('swap',
   'Swap game lists','more')+btn('saveGroup','Save crew on this device','more'):'')+
   '</section><section class="card"><h3>Shared interests</h3><p class="sm">Players with a game in each genre</p><div class="space">'+(bars||
   'Add more games to see genres.')+'</div>'+btn('browse','Search Games','roll')+(unchecked.length?btn('pending','Check '+unchecked.length+
   ' unverified titles','more'):'')+'</section></aside></div>'
 if($('#missingFor'))$('#missingFor').onchange=e=>{
  missingFor=e.target.value===''?'':crew[Number(e.target.value)].name;take=8;draw();$('#missingFor').focus()
 }
 $('#stamp').textContent='Steam snapshot · '+stamp+' · '+rows.length.toLocaleString()+' games · Prices may have changed'
 if(!board&&!assistant&&!answer&&!$('#question').value&&!selectedGenres().length)answer={raw:'',scope:'catalog',selected:[],feed:
   onlySaved.checked?'library':identity.me.ids.length?'personal':'popular'}
 if(answer)showAnswer(answer);else $('#reply').hidden=true
}
function persist(){
 demo=false
 if(!board)switchView('home')
 if(local()){crew=pruneVotes(crew);write('local',crew)}
 draw(true)
}
function localControls(m){
 if(!local()||demo||crew.length<2)return ''
 const check=crew.map((p,i)=>{
  if(p.ids.includes(m.id)||m.free||m.states[i]==='Friend’s Pass')return ''
  const flag=p.access?.[m.id]||''
  return '<label class="access"><span class="scroll">'+esc(p.name)+'</span><select data-person="'+i+'">'+
   [['',declaredFull(p)?'Use full list':'Unknown'],['play','Possible shared access'],['buy','Confirm purchase needed']].map(([v,t])=>
     '<option value="'+v+'" '+(flag===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
 }).join('')
 const controls=check?
   '<details><summary>Confirm access for this game</summary><p class="sm">Ask each player first. These answers stay in this local crew and never change the shared files.</p>'+
   check+actions(btn('confirmAccess:'+m.id,'Update total'))+'</details>':''
 return controls+(crew.some(p=>p.ids.includes(m.id))?
   '<details><summary>Pass this device to vote</summary><p class="sm">Choose your nickname. Each person gets one vote.</p>'+crew.map((p,i)=>
   entry('cast:'+i+':'+m.id,p.name,p.vote===m.id?'Remove my vote':p.vote?'Switch my vote':'Vote')).join('')+'</details>':'')
}
function voteLabel(player,id){
 const {ranking,veto}=ballot(player)
 const place=ranking.indexOf(id)+1
 return veto===id?' · Veto':place?' · Rank '+place:''
}
function voteControls(id){
 if(!crew.some(p=>p.ids.includes(id)))return ''
 const {ranking,veto,vote:first}=ballot(own())
 const place=ranking.indexOf(id)+1
 const full=!place&&ranking.length===3
 const simple=first===id?(ranking.length>1?'Clear ranking':'Remove vote'):
  ranking.length?'Vote only for this':'▲ Vote for this'
 const rankLabel=place?'Unrank #'+place:'Rank #'+(ranking.length+1)
 const vetoLabel=veto===id?'Remove veto':veto?'Move veto here':'Veto this game'
 const help=['Rank up to three games for 3, 2 and 1 points. A veto rules a game out of the winner and random picks.']
 if(full)help.push('Unrank a game in Crew poll to add another.')
 if(place)help.push('Vetoing this game removes it from your ranking.')
 if(veto===id)help.push('Voting for this game removes your veto.')
 return '<div role="group" aria-label="Your vote" aria-describedby="voteHelp">'+
  actions(btn('vote:'+id,simple,'primary'),
   full?'<button class="soft" disabled>Ranking full</button>':btn('rank:'+id,rankLabel),
   btn('veto:'+id,vetoLabel))+
  '<p class="sm" id="voteHelp">'+help.join(' ')+'</p></div>'
}
function datasetDate(day){
 return day?'Dataset row '+day:'Export '+discovery.published+' · observation date unknown'
}
function reviewText(id){
 const r=reviewFor(id)
 if(!r){
  const row=discovery?.rows.get(id)
  return row?.[6]?row[6].toLocaleString()+' peak concurrent players · '+datasetDate(row[4]):'Popularity unknown · See Steam reviews'
 }
 if(r.source==='FronkonGames')return (100*r.rate).toFixed(1)+'% positive · '+r.total.toLocaleString()+' reviews · '+datasetDate(r.day)
 return (100*r.rate).toFixed(1)+'% positive · '+r.total.toLocaleString()+' reviews · Steam snapshot '+r.at.slice(0,10)+(r.total<reviewMinimum?' · Small sample':'')
}
function reviewDetails(id){
 const r=reviewFor(id)
 if(!r||r.source==='FronkonGames')return '<p class="sm">'+esc(reviewText(id))+' · <a href="https://store.steampowered.com/app/'+id+
   '/#app_reviews_hash" target="_blank" rel="noreferrer">Steam reviews ↗</a></p>'
 return '<p class="sm"><a href="'+r.url+'" target="_blank" rel="noreferrer">'+reviewText(id)+' ↗</a><br>Steam purchases · All languages · Retrieved '+r.at.slice(11,19)+' UTC</p>'
}
function reviewSort(a){
 const total=a.result.picks.length,eligible=a.result.sortPool?.eligible||0
 const rating='Best Reviewed ('+eligible.toLocaleString()+' of '+total.toLocaleString()+' rankable)'
 if(a.scope!=='crew'||a.result.ranked||a.result.similar||a.result.visual){
  const options=[['match','Best match'],['popular','Popularity'],['name','Title A–Z'],['best',rating],['paid','Lowest Paid Price'],
    ['price','Lowest price including free'],['standard','Original order']]
  if(a.feed==='popular')options.shift()
  if(a.result.visual){
   options[0][1]='Best Visual Match'
   options.pop()
  }
  const sort='<label>Sort <select class="reviewSort">'+options.map(([v,t])=>'<option value="'+v+'" '+(v==='best'&&!eligible?'disabled ':
    '')+((a.sort||a.defaultSort||'match')===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
  return line(a.result.showUnknown?'<h2>Close matches · Unknown</h2>':'<h2>Best picks</h2>',actions(sort,a.result.showUnknown?'':btn('pickSolo','⚄ Pick one','roll')))+
   '<small>App types may include demos or add-ons. '+(a.sort==='paid'?'US snapshot · paid first, then free, then unknown prices.':'')+'</small>'
 }
 return '<label>Sort results<select class="reviewSort"><option value="best" '+(!eligible?'disabled':'')+'>'+rating+
   '</option><option value="standard" '+(a.sort!=='best'||!eligible?'selected':'')+
   '>Original order</option></select></label><small>Best Reviewed ranks cached Steam scores with '+reviewMinimum+'+ reviews first.</small>'
}
function game(id){
 const g=games.get(id);if(!g)return
 const m=compare(g,crew)
 const totals=groupPricing(m,stamp)
 const summary=totals.exactCents===0?'$0 additional cost':totals.estimateCents===null?'Total unavailable':'Current total unavailable · Estimate '+money(totals.estimateCents)
 const msg=m.passPair?'One player needs the full game. The other can use a Friend’s Pass.':m.states.includes('Friend’s Pass')?'Check full-game ownership before joining with a Friend’s Pass.':[
  m.needed.length?'Needs a copy: '+m.needed.map(esc).join(', ')+'.':'',
  m.unknown?'Copies unknown. Total unavailable. Check the offer or review own copies with '+crew.filter((_,i)=>m.uncertain[i]).map(p=>esc(p.name)).join(', ')+'.':''
 ].filter(Boolean).join(' ')||'No additional purchases needed.'
 const desc=m.mode?m.confidence+' limit · '+m.mode[2]+' · '+m.mode[0]+'–'+m.mode[1]+' players':'Player limit unknown. Online support unverified. Check the Steam listing.'
 modal(m.name,'<div class="cluster space">'+art(m)+'<div>'+badge(m)+'<p>'+desc+'</p><small>'+esc(labels(m).slice(0,4).join(' · '))+
   '</small></div></div>'+reviewDetails(id)+line('<b>Group cost</b>','<span class="num">'+summary+'</span>')+(m.mode?
   '<p class="sm"><a target="_blank" rel="noreferrer" href="'+(sources[id]||'https://store.steampowered.com/app/'+id+'/')+
   '">Check mode details ↗</a></p>':'')+'<p>'+(m.copyCount===null?'':'Additional copies needed · '+m.copyCount+'<br>')+msg+'</p>'+(
   m.unknown?
   '<p class="sm">Edit the player’s list → Review selected games only. Confirm an independent copy or mark shared access. In a room, each player edits their own entry.</p>':
   '')+'<p class="sm">'+(m.price===0?(m.free?'Free to play':'Check store offer'):m.price===null?'Price unavailable':money(m.price)+
   ' per copy')+' · '+stamp+' US snapshot. Check private titles and shared access first. Room and file sources are player reports.</p>'+
   crew.map((p,i)=>line('<span class="scroll">'+esc(p.name)+voteLabel(p,id)+'</span>','<b class="'+(['Steam reported','Sample owner',
   'Own copy declared','Free to play','Friend’s Pass'].includes(m.states[i])?'yes':'warn')+'">'+m.states[i]+'</b>')).join('')+voteControls(
   id)+localControls(m)+actions('<a class="primary" href="https://store.steampowered.com/app/'+id+
   '/" target="_blank" rel="noreferrer">View on Steam ↗</a>')+btn('profile','Edit my games','more'))
}
let caps={steam:false,gemini:false},aiOn=false,turn=0,statusVersion=0
const crewPrompts=['What do we all own?','Scary co-op under $15','What can we play for free?']
const catalogPrompts=['Horror','Action + Horror','Scary co-op for 4 under $15']
let board=false
let assistant=false,heldSearch=null,useSample=false
const soloAsk=()=>!useSample||!crew.some(p=>p.ids.length)
const prompts=()=>soloAsk()?catalogPrompts:crewPrompts
function crewHint(){
 return soloAsk()?'Search the full catalog. Prices are US snapshots per copy. Add games in My library for crew questions.':
 (demo?'Sample crew':'Your crew')+' · Group budgets cover missing copies. Try a question below.'
}
function refreshAsk(){
 $('#askSubject').textContent=soloAsk()?'games':demo?'the sample crew':'your crew'
 $('#crewQuestion').placeholder=soloAsk()?'Try a title, genre or co-op for 4':'What can we play under $15?'
 $('#crewHint').textContent=crewHint()
 $('#quick').innerHTML=prompts().map((t,i)=>btn('quick:'+i,t,'chip')).join('')+
  (demo||crew.some(p=>p.ids.length)?btn('sampleScope',useSample?'Use full catalog':demo?'Try sample crew':'Ask my crew','chip'):'')
}
function switchView(next){
 const opening=next==='ask'
 if(opening&&!assistant)useSample=board
 board=next==='home'
 dash.hidden=!board
 $('#soloTools').hidden=board||opening
 $('#discovery').hidden=board
 $('#discovery').classList.toggle('grid',!opening)
 if(!board)$('#roomLabel').textContent='STEAM DISCOVERY · SOLO OR CREW'
 if(opening!==assistant){
  turn++;$('#ask button').disabled=false
  if(opening){heldSearch=answer;answer=null}
  else {answer=heldSearch;heldSearch=null;$('#crewQuestion').value=''}
  assistant=opening
  if(answer?.result)showAnswer(answer,true)
  else $('#reply').hidden=true
 }
 $('#assistantView').hidden=!opening
 $('#catalogView').hidden=opening
 refreshAsk()
 for(const b of document.querySelectorAll('header nav button')){
  b.classList.toggle('active',b.dataset.act===next)
  if(b.dataset.act===next)b.setAttribute('aria-current','page')
  else b.removeAttribute('aria-current')
 }
 if(next==='browse'&&ready&&!answer){
  const raw=$('#question').value.trim(),selected=selectedGenres()
  answer={raw,scope:'catalog',selected,feed:raw||selected.length?null:onlySaved.checked?'library':identity.me.ids.length?'personal':'popular'}
  showAnswer(answer)
 }
 if(next!=='home'){
  $('.hero').scrollIntoView({block:'start'})
  $(opening?'#crewQuestion':'#question').focus()
 }
}
const localLabels={model:'Gemini model not found',request:'Gemini rejected the request',waiting:'Checking Gemini',rate:
  'Minute limit reached',personal:'Your daily Ask limit was reached',quota:'Shared limit or provider cooldown',auth:
  'Gemini authorization failed',unavailable:'Gemini unavailable',private:'Kept local for privacy',unclear:'Gemini could not classify this',
  local:'Gemini is off for this session'}
async function loadStatus(){
 const token=identity.token,version=++statusVersion
 aiOn=false;caps={steam:false,gemini:false}
 $('#aiMode').hidden=true
 if(disk)return
 try{
  const data=await api('status')
  if(token!==identity.token||version!==statusVersion)return
  caps=capabilities(data)||{steam:false,gemini:false}
  if(caps.steam&&box.open&&$('#methods'))configureMethods()
  $('#aiMode').hidden=!caps.gemini
  $('#aiConsent').checked=false
 }catch{}
}
const applied=new Map()
let catalogIndex
function clearCatalogFilters(){
 $('#question').value=''
 applied.clear()
 $('#selectedTags').replaceChildren()
 $('#tagQuery').value=''
 $('#tagQuery').oninput?.()
}
const selectedGenres=()=>Array.from(applied.values(),({term,negative})=>term.filter(negative))
async function genrePicker(){
 let index,data,warning=''
 try{
  data=location.protocol==='file:'?null:await (await fetch('tag-data.json',{signal:AbortSignal.timeout(1800)})).json()
  index=tagIndex(games,tags,aliases,data)
 }catch{
  warning=' Extra metadata unavailable.'
  index=tagIndex(games,tags,aliases)
 }
 function indexContent(){
  index.adult=blockedLabels(index.terms,adultTag)
  index.software=blockedLabels(index.terms,softwareTag)
  index.extraNames=new Map()
  for(const t of index.terms)for(const id of t.ids||[]){
   if(!index.extraNames.has(id))index.extraNames.set(id,[])
   index.extraNames.get(id).push(t.label)
  }
 }
 indexContent()
 catalogIndex=index
 $('#storyExample').onclick=()=>{
  $('#question').value='story-driven games'
  $('#catalogForm').requestSubmit()
 }
 $('#contentNotes').checked=false
 $('#contentNotes').onchange=()=>{
  if(answer?.scope==='catalog'&&answer.result&&!$('#reply').hidden)showAnswer(answer,true)
 }
 const chips=$('#selectedTags'),list=$('#genres'),input=$('#tagQuery'),more=$('#moreTags')
 let terms=new Map([...index.terms,...discovery.terms].map(t=>[t.key,t]))
 const localTags=$('#localTags'),status=$('#importStatus')
 localTags.disabled=!data||!!warning
 localTags.onchange=async()=>{
  const file=localTags.files[0]
  if(!file)return
  localTags.disabled=true
  try{
   const merged=mergeTags(data,index,await readTags(file),games)
   const next=tagIndex(games,tags,aliases,merged)
   const {source,revision,rights,matched,complete}=merged.importInfo
   catalogIndex=index=next
   indexContent()
   terms=new Map([...index.terms,...discovery.terms].map(t=>[t.key,t]))
   status.textContent=source+' · '+revision+' · '+rights+' · '+matched+' catalog rows, '+complete+' complete, '+(matched-complete)+' partial, '+(games.size-matched)+' unknown.'
   turn++;answer=null;$('#reply').hidden=true;$('#ask button').disabled=false
   render()
  }catch{
   status.textContent='Import rejected. Check schema, label conflicts and AppIDs. Bundled tags retained.'
   localTags.value='';localTags.disabled=false
  }
 }
 let limit=32
 function render(){
  const words=normalize(input.value).split(' ')
  const found=[...terms.values()].filter(t=>t.count&&words.every(w=>
   labelKeys(w).some(k=>normalize(t.words).includes(k)||labelKeys(t.label).includes(k))))
   .sort((a,b)=>a.label.localeCompare(b.label,'en')||b.count-a.count)
  const shown=found.slice(0,limit)
  $('#tagStats').textContent=shown.length+' shown · '+found.length+' matching of '+terms.size+' labels · '+
    index.assignments.toLocaleString()+' base assignments across '+index.covered.toLocaleString()+' games. '+index.supplemental+
    ' games have supplemental labels. Additional dataset tags show recorded labels only. Missing labels and content ratings are unknown. − on partial supplemental lists cannot confirm absence.'+
    warning
  more.hidden=found.length<=limit
  list.innerHTML='<legend>Catalog labels</legend>'+shown.map(t=>{
   const choice=applied.get(t.key),name=esc(t.display),type=esc(t.type)
   return '<div><label><input type="checkbox" data-key="'+t.key+'" aria-label="'+name+(t.ids?' · '+type:'')+'" '+(choice&&
     !choice.negative?'checked':'')+'><span>'+name+'<small>'+type+' · '+t.count.toLocaleString()+
     '</small></span></label><button type="button" class="chip" data-key="'+t.key+'" aria-pressed="'+!!choice?.negative+
     '" aria-label="Exclude '+name+' · '+type+'">'+(choice?.negative?'Undo':'−')+'</button></div>'
  }).join('')
 }
 function update(key,active,negative=false){
  if(active)applied.set(key,{term:terms.get(key),negative})
  else applied.delete(key)
  chips.innerHTML=Array.from(applied.values(),({term:t,negative})=>{
   const label=esc((negative?'No ':'')+t.label+(t.ids?' · '+t.type:''))
   return '<button class="chip" type="button" aria-label="Remove '+label+'" data-tag="'+t.key+'">'+label+' ×</button>'
  }).join('')
  answer=null;turn++;$('#reply').hidden=true;$('#ask button').disabled=false
  render()
 }
 input.oninput=()=>{limit=32;render()}
 more.onclick=()=>{const start=limit;limit+=32;render();list.querySelectorAll('input')[start]?.focus()}
 list.onchange=({target})=>{
  const key=target.dataset.key
  if(!terms.has(key))return
  update(key,target.checked)
  list.querySelector('input[data-key="'+key+'"]').focus()
 }
 list.onclick=({target})=>{
  const key=target.dataset.key
  if(target.tagName!=='BUTTON'||!terms.has(key))return
  update(key,!applied.get(key)?.negative,true)
  list.querySelector('button[data-key="'+key+'"]').focus()
 }
 chips.onclick=e=>{
  const key=e.target.dataset.tag
  if(!applied.has(key))return
  update(key,false)
  ask($('#question').value.trim(),true)
  ;(chips.querySelector('button')||$('#blend summary')).focus()
 }
 render()
}
async function unpackFile(file){
 const r=await fetch(file)
 if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('Missing '+file)
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
async function loadDiscovery(){
 try{
  discovery=discoveryIndex(games,tags,await unpackFile('discovery.bin'))
  addDatasetReviews(discovery.reviews)
 }catch(error){
  console.error('Failed to load discovery.bin. Using base tags.',error)
  discovery=discoveryIndex(games,tags)
 }
 $('#coverage').textContent=rows.length.toLocaleString()+' catalog entries · '+reviewedIds.length.toLocaleString()+' with ratings. '+
  (discovery.revision?'FronkonGames v'+discovery.revision+' · '+discovery.terms.length+' extra tags.':'Extra dataset unavailable. Using base tags.')
 const status=$('#descriptionStatus')
 if(!discovery.revision){
  status.textContent='Local summaries require the discovery dataset.'
  return
 }
 status.textContent='Checking local descriptions…'
 summariesReady=unpackFile('descriptions.bin').then(data=>{
  if(data.revision!==discovery.revision)throw Error('Dataset revision mismatch')
  if(!data.items||typeof data.items!=='object'||Array.isArray(data.items))throw Error('Invalid summary data')
  return data.items
 }).then(items=>{
  descriptions=items
  status.textContent=Object.keys(items).length.toLocaleString()+' local summaries'
  if(answer?.result&&!$('#reply').hidden)showAnswer(answer,true)
 },error=>{
  console.error('Failed to load descriptions.bin',error)
  status.textContent='Local summaries unavailable. Open a game for the Steam listing.'
 })
}
function feedResult(feed){
 if(feed==='personal')return recommendations(games,discovery,identity.me,identity.minutes)
 const library=feed==='library'
 const source=library?identity.me.ids.map(id=>games.get(id)).filter(Boolean):rows
 return {understood:true,ranked:true,picks:source.map(catalogGame),summary:library?
  'Saved library · '+(identity.me.ids.length-source.length)+' outside this catalog':
  'Review count first, then recorded peak players, then unknown · not live'}
}
const compactHyphens=s=>s.toLowerCase().replace(/(\p{L})[-‐‑](?=\p{L})/gu,'$1')
function exclusions(raw){
 const without=[]
 if(!/\bwithout\b/i.test(raw))return {query:raw,without}
 const query=raw.replace(
   /\bwithout\s+(?!paying\b|buying\b|spending\b)(.+?)(?=[,;?!]|\s+(?:without|under|below|up to|at most|less than|for|with|but|no|avoid|excluding|budget|within|cheaper than|\d+[ -]players?)\b|\s*\$|$)/gi,
   (_,phrase)=>{
  const terms=compactHyphens(phrase).replace(/^cheap\s+/,'').match(/[\p{L}\d]+/gu)||[]
  for(const word of terms){
   if(/^(a|an|the|any|too|much|lots|of|and|or|anyone|please|being)$/.test(word))continue
   without.push(word)
  }
  // Keep recognized negative genre aliases in the original JS parser.
  return parseLocal('without '+phrase.replace(/^being /i,'')).exclude.map(t=>' no '+t+' ').join(' ')
 }).replace(/\s+/g,' ').replace(/\b(?:but|and|with)\s*$/i,'').trim()
 return {query,without}
}
function categories(a,query){
 const software=/\b(?:software|utilities|video editors?|movie studio|video production)\b/i.test(query)
 const explicit=pattern=>a.selected?.some(t=>!t.negative&&pattern.test(t.label||t))
 return {software:software||explicit(softwareTag)||a.scope==='catalog'&&!hideSoftware.checked,
  adult:includeAdult.checked}
}
function filterDiscovery(a,result){
 const {query,without}=a.constraints||exclusions(a.raw)
 const {software:allowSoftware,adult:allowAdult}=categories(a,query)
 result.picks=result.picks.filter(m=>{
  const row=games.get(m.id)
  if(!row)return false
  const names=discovery.names(row)
  if(!contentAllowed(m.name,names,{software:allowSoftware,adult:allowAdult})||
     !allowSoftware&&catalogIndex.software.has(m.id)||!allowAdult&&catalogIndex.adult.has(m.id))return false
  if(!without.length)return true
  const text=[m.name,...names,...(catalogIndex.extraNames.get(m.id)||[]),...tags.filter((_,i)=>row[3]&(1<<i)),descriptions[m.id]||''].join('\n')
  return !mentions(text,without)
 })
 if(without.length)result.summary+=' · Excluded recorded mentions of '+without.join(', ')+'. Missing details remain unknown.'
}

// Only promote within a resolved JS result set. For previously unrecognized
// prose, run the existing JS filter engine on the pilot candidates themselves.
function pilotPicks(a,options){
 const q=a.constraints.query.toLowerCase(),f=parseLocal(q)
 const limits=[]
 let rest=q.replace(
   /\b(?:under|less than|below|up to|at most|budget(?: of)?|no more than|within|cheaper than)\s*\$?\s*\d+(?:\.\d{1,2})?|\$\s*\d+(?:\.\d{1,2})?|\b(?:for \d+(?: (?:players?|people))?|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]players?|multiplayer|free to play)\b/g,
   term=>{
  limits.push(term)
  return ' '
 })
 // Never reinterpret residual quantities or unrecognized limits as vibes.
 for(const tag of f.exclude)rest=rest.replace(new RegExp('\\b(?:no|avoid|not|exclude|excluding|except) (?:'+aliases[tag]+')\\b'),' ')
 if(/[\d$]|\b(?:no|not|except|avoid|exclude|excluding|without|under|below|budget|players?|people|less than|at most|within|at least|over|cheaper|more than)\b/.test(rest))return null
 const hard=[...limits,...f.filters,...f.exclude.map(t=>'no '+t),f.coop?'co-op':'',f.free?'free':''].join(' ').trim()
 const subset=new Map(a.ids.map(id=>[id,games.get(id)]))
 if(!hard&&!a.selected.length)return {understood:true,picks:[...subset.values()].map(catalogGame),summary:'Suggested matches'}
 return search(hard,{...options,scope:'catalog',games:subset,crew:[]})
}
async function localHybrid(a){
 const {query,without}=a.constraints,f=parseLocal(query)
 if(!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)||!safePrompt(query)||f.bad||f.missing||f.owned||
    correction(query,{games,tags,index:catalogIndex,discovery})!==query||similarityTarget(query)||visualRequest(query)||usesLocalTags(catalogIndex,query)||
    /^(?:\d+|title |appid |["“])|[%+€£¥]|\b(?:crew|our|owned|library|total|reviews?|positive|steam deck|cross[ -]?play|voice chat|on sale|live price|current price|early access|eur|gbp|cad|aud|jpy)\b/i.test(
      query))return
 const {terms,players}=semanticInput(query,f)
 if(!terms)return
 try{
  const response=await fetch('/api/semantic',{method:'POST',credentials:'omit',redirect:'error',
   headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(3500),
   body:JSON.stringify({query:terms,without,...categories(a,query),budget:f.budget,inclusive:f.inclusive,exclude:f.exclude,
    players})})
  if(!response.ok)throw Error()
  const {size,ids,lexical,vector}=await response.json()
  if(![10000,50000].includes(size)||typeof lexical!=='boolean'||typeof vector!=='boolean'||!Array.isArray(ids)||ids.length>200||new Set(
    ids).size!==ids.length||ids.some(id=>!games.has(id)))throw Error()
  a.pilotSize=size
  a.ids=ids
  a.mode=lexical&&vector?'hybrid':vector?'vector':'lexical'
 }catch{a.offline=true}
}
const pageSize=10
function showAnswer(a,reuse=false){
 if(!reuse){
  const options={descriptions,discovery,includeAdult:includeAdult.checked,rerank:a.rerank,priority:a.priority,index:catalogIndex,crew,
    games,tags,browse:true,scope:a.scope,selected:a.selected,omit:a.omit}
  if(a.scope==='catalog'&&onlySaved.checked)options.saved=new Set(identity.me.ids)
  let result=a.feed?feedResult(a.feed):discover(a.constraints?.query??a.raw,options,discovery,a.intent)
  a.defaultSort=a.feed==='popular'?'popular':'match'
  if(result.unknown?.length){result.picks=result.unknown;result.showUnknown=true}
  if(a.scope!=='crew'){
   const direct=result.similar||result.visual||result.story||result.references||result.choices||result.suggestion||
    result.showUnknown||result.content||result.needsCrew||/Title search|Exact title|Steam AppID|^Title ·/i.test(result.summary)
   const pilotOnly=a.ids?.length&&!direct&&!result.understood&&
    /^(?:Search not understood|Cannot verify “)/.test(result.message||'')&&
    !/\b(?:\d+ friends?|only|must|never)\b|\d+\s*[-–]\s*\d+/i.test(a.constraints.query)
   if(pilotOnly)result=pilotPicks(a,options)??result
   filterDiscovery(a,result)
   if(a.ids&&!direct){
    const positions=new Map(a.ids.map((id,i)=>[id,i]))
    const saved=options.saved
    const matches=result.picks.some(m=>positions.has(m.id)&&(!saved||saved.has(m.id)))
    const rank=matches&&!a.order&&(!a.sort||a.sort==='match')
    if(rank)result.picks.sort((x,y)=>(positions.get(x.id)??Infinity)-(positions.get(y.id)??Infinity))
    if(pilotOnly){
     result.picks=result.picks.filter(m=>positions.has(m.id))
     if(!rank)result.picks.sort((x,y)=>games.get(x.id)[4]-games.get(y.id)[4])
    }
    result.source=matches?'Local '+a.mode+(rank?' ranking':' matches')+' · '+a.pilotSize.toLocaleString('en-US')+'-game pilot':
     'Local search · No eligible pilot matches'
   }else if(a.offline&&!direct)result.source='Local search · Hybrid unavailable'
  }
  if(!a.standard&&!a.order){
   if(a.sort==='paid')result.picks.sort(paidFirst)
   else if(a.sort==='price')result.picks.sort((x,y)=>(x.cost??Infinity)-(y.cost??Infinity))
   else if(a.sort==='best')result.picks=bestReviewed(result.picks)
   else sortDiscovery(result.picks,a.sort||a.defaultSort,discovery)
  }
  if(a.order){
   const positions=new Map(a.order.map((id,i)=>[id,i]))
   result.picks.sort((x,y)=>(positions.get(x.id)??Infinity)-(positions.get(y.id)??Infinity))
  }
  if(a.scope==='catalog'&&!a.feed&&onlySaved.checked){
   const saved=new Set(identity.me.ids)
   result.picks=result.picks.filter(m=>saved.has(m.id))
   result.summary+=' · Saved games only'
   if(!result.picks.length&&result.understood)result.message='No matches in My games. Uncheck Search my games only to try the full catalog.'
  }
  if(a.scope==='catalog'&&hideSoftware.checked){
   const before=result.picks.length
   result.picks=result.picks.filter(m=>!discovery.software(m.id))
   const hidden=before-result.picks.length
   if(hidden)result.summary+=' · '+hidden+' software-tagged hidden'
   if(hidden&&!result.picks.length)result.message='Only software-tagged results matched. Turn off Hide software & utilities by tag to see them.'
  }
  if(result.picks.length){
   const pool={total:result.picks.length,known:0,eligible:0}
   for(const item of result.picks){
    const review=reviewFor(item.id)
    if(review)pool.known++
    if(review?.total>=reviewMinimum)pool.eligible++
   }
   result.sortPool=pool
  }
  a.result=result
 }
 for(const b of document.querySelectorAll('.feeds [data-act^="feed:"]'))b.setAttribute('aria-pressed',String(b.dataset.act==='feed:'+a.feed))
 const reply=$('#reply');reply.hidden=false
 const {understood,picks,summary,message}=a.result
 const pages=Math.max(1,Math.ceil(picks.length/pageSize))
 a.page=Math.max(0,Math.min(Math.trunc(a.page)||0,pages-1))
 const start=a.page*pageSize
 let text=''
 if(message)text='<p>'+esc(message)+'</p>'
 else if(!understood)text='<p>No matching title or supported filter. Try a shorter title or one genre.</p>'
 else if(!picks.length&&a.scope!=='crew')text='<p>No catalog matches meet every filter. Unknown prices and ratings cannot pass a minimum or budget.</p>'
 else if(!picks.length)text='<p>No confirmed matches in this crew. Check the selected games, genre and budget. Unknown costs don’t count as free.</p>'
 else text=picks.slice(start,start+pageSize).map(m=>{
  const themes=m.sharedMask?tags.filter((t,i)=>m.sharedMask&(1<<i)):discovery.names(games.get(m.id))
  const weights=a.result.weights
  if(weights)m.reason='Shared with your library · '+themes.filter(t=>weights.has(t)).sort((x,y)=>weights.get(y)-weights.get(x)).slice(0,3).join(' · ')
  const detail=descriptions[m.id]?'<small class="synopsis">'+esc(descriptions[m.id])+'</small>':''
  const chips=themes.length?'<small class="gameTags">'+themes.slice(0,5).map(t=>'<span>'+esc(t)+'</span>').join('')+'</small>':''
  const evidence=m.reason?m.reason:m.sharedMask&&themes.length?'Shared catalog tags · '+themes.slice(0,3).join(' · '):themes.length?'Catalog tags · '+themes.slice(0,3).join(' · '):''
  const notice=a.scope==='catalog'&&$('#contentNotes').checked?'<small class="contentNote">'+esc(contentNotes.has(m.id)?
    'Steam developer notice · '+contentNotes.get(m.id):'Mature content · Unknown')+'</small>':''
  const note=a.scope==='crew'||detail?'':catalogIndex?.notes.get(m.id)
  const visual=(note?'<small>'+esc(note)+'</small>':'')+(m.visual?'<small class="visualPoints">'+esc(m.visual.label)+'</small><small>'+esc(m.visual.reason)+'</small>':'')
  const who=m.visual?'Visual fit · '+m.visual.points+' of '+m.visual.possible+' style points · '+modeNote(m):m.catalog?(evidence||
    'Catalog'):m.passPair?'One copy + Friend’s Pass':m.unknown?'Copies unknown · Review access':m.needed.length?'Missing: '+m.needed.join(
    ', '):m.states.includes('Friend’s Pass')?'One guest uses Friend’s Pass':m.owned===crew.length?'All report a copy':m.free?'Free to play':
    'Everyone has access'
  return '<article class="gameResult"><button class="mini pick" data-act="'+(a.scope==='solo'?'soloGame:':'game:')+m.id+'">'+art(m)+
    '<span class="info"><b>'+esc(m.name)+'</b>'+(m.unverified?'<small class="uncertain">Unknown · '+esc(m.unverified)+'</small>':'')+
    '<small>'+esc(who+(m.catalog?'':' · '+modeNote(m)))+'</small>'+detail+chips+visual+notice+'<small>'+esc(reviewText(m.id))+
    '</small></span><span class="price">'+money(m.cost)+'<small>'+(m.catalog?'per copy':'group estimate · '+stamp)+
    '</small></span></button><a class="reviewLink" target="_blank" rel="noreferrer" href="https://store.steampowered.com/app/'+m.id+
    '/#app_reviews_hash">Steam reviews ↗</a></article>'
 }).join('')
 if(a.result.suggestion)text+=actions(btn('correctQuery','Did you mean “'+esc(a.result.suggestion)+'”?','soft'))
 if(a.result.references)text+=actions(...a.result.references.map(({name,id,unclassified},i)=>
  btn('reference:'+i,esc(name)+' · AppID '+id+(unclassified?' · Visuals unknown':''),'soft')))
 if(a.result.choices)text+=actions(...a.result.choices.map(({players},i)=>btn('askSize:'+i,players+' players','chip')))
 if(a.result.estimates?.length)text+='<p>US snapshot · '+esc(stamp)+' · estimates only. A strict group budget needs a confirmed total. '+
   a.result.estimates.map(m=>esc(m.name)+' · '+m.copyCount+' × '+money(m.price)+' = '+money(m.cost)).join(' / ')+'</p>'
 const count=(a.result.showUnknown?'0 verified · Unknown · ':'')+picks.length.toLocaleString()+' '+(a.result.showUnknown?'alternatives':picks.length===1?'match':'matches')
 const progress=a.result.references?'Choose a reference game':count+(pages>1?' · Page '+(a.page+1)+' of '+pages:'')+(a.order?' · Shuffled':'')
 const nav=(page,label)=>'<button class="soft" data-act="resultPage:'+page+'" '+(page===a.page?'disabled':'')+'>'+label+'</button>'
 const paging=pages>1?'<nav class="actions" aria-label="Search pages">'+nav(0,'First')+nav(Math.max(0,a.page-1),'Previous')+nav(Math.min(
   pages-1,a.page+1),'Next')+nav(pages-1,'Last')+
   '</nav><form id="jumpResults" class="actions"><label>Page <input type="number" style="width:7em" min="1" max="'+pages+'" value="'+(
   a.page+1)+'" required></label><button class="soft" type="submit">Go</button></form>':''
 const pool=onlySaved.checked&&a.scope==='catalog'?a.result.sortPool:a.result.reviewPool||a.result.sortPool
 let coverage=''
 if(pool){
  const n=value=>value.toLocaleString()
  const missing=pool.total-pool.known
  const evidence='Review data for '+n(pool.known)+' of '+n(pool.total)+(pool.total===1?' game.':' games.')
  const threshold=pool===a.result.reviewPool
  const ranked=!a.order&&a.sort==='best'
  const detail=threshold?n(missing)+' without snapshots excluded.':
   ranked?n(pool.eligible)+' ranked by score ('+reviewMinimum+'+ reviews). '+n(pool.total-pool.eligible)+' kept unranked.':
   n(missing)+' kept without snapshots.'
  coverage='<p class="reviewCoverage"><b>'+evidence+'</b> '+detail+'</p>'
 }
 if(a.result.visual){
  const target=a.result.similar?'the reference game':'the full set of style cues'
  coverage='<p class="sm">Editorial style match against '+target+'. Points count shared visual cues. Open a game for sources or compare another title.</p>'+coverage
 }
 const tools=line('<strong id="resultCount" tabindex="-1">'+progress+'</strong>',picks.length>1&&!a.order&&a.reason!=='waiting'?btn('mixResults','Shuffle'):'')
 const source=a.result.source||(a.scope==='solo'&&a.intent?'Gemini interpreted filters · Local catalog':a.intent?(a.cached?
   'Saved Gemini filters · Crew results':'Gemini filters · Crew results'):(a.reason?localLabels[a.reason]+' · ':'')+'Local search')
 const refining=a.refinement?'<p>Refining “'+esc(a.refinement.previous)+'” '+btn('fresh','Start fresh')+'</p>':''
 reply.innerHTML=refining+line('<span class="scroll"><b>'+esc(a.raw||(a.feed?({personal:'For you',library:'My games',popular:
   'Popular'})[a.feed]:'Selected genres'))+'</b></span>',btn('hide','×','x'))+'<p class="sm">'+esc(source)+(a.scope==='crew'?'':
   ' · Steam US price snapshot '+esc(stamp))+(summary?' · '+esc(a.order||!a.standard?summary.replace('Crew first + catalog',
   'Crew + catalog'):summary):'')+'</p>'+(picks.length?reviewSort(a):'')+coverage+tools+text+paging+(picks.length?
   '<small>Genre matches use catalog tags. A tag can be a secondary theme.</small>':'')
 if(a.scope==='solo'){
  const controls=a.result.needsCrew?actions(btn('profile','Add my games','primary'),btn('browse','Browse catalog')):''
  reply.insertAdjacentHTML('beforeend',controls)
 }
 if(a.result.content&&a.scope!=='crew')reply.insertAdjacentHTML('beforeend',
   '<p><a href="https://store.steampowered.com/account/preferences/" target="_blank" rel="noreferrer">Steam store preferences ↗</a></p>')
 if(a.result.story){
  const plan=a.result.story
  reply.insertAdjacentHTML('beforeend',actions(
   ...(plan.emotional&&plan.cinematic?[btn('prefer:story','Prioritize emotion','chip'),btn('prefer:visual','Prioritize visuals','chip')]:[]),
   btn('prefer:broad','Story Rich only · keep limits','chip'),btn('prefer:edit','Edit limits','chip')))
 }
 if(a.scope==='solo'||a.scope==='crew')$('#reply .line').insertAdjacentHTML('beforeend',btn('editAsk','Edit question','chip'))
 if(a.scope==='crew'&&picks.length&&a.reason!=='waiting'){
  const first=picks[start]
  const next=first.unknown?'Check access':first.confidence!=='Verified'||!first.fits?'Check player limits':first.copyCount?'Review copy estimates':'Review and vote'
  reply.insertAdjacentHTML('beforeend',actions(btn('game:'+first.id,esc(next+' · '+first.name),'soft')))
 }
 if(a.result.similar&&(a.order||['price','paid','best','popular','name'].includes(a.sort))){
  const note=reply.querySelector('p.sm')
  note.textContent=note.textContent.replace('shared themes first','shared themes').replace('shared tags weighted by rarity','shared tags')
 }
 const sort=reply.querySelector('select')
 if(sort&&a.order){
  const shuffled=new Option('Shuffled','shuffled',true,true)
  shuffled.disabled=true
  sort.add(shuffled,0)
 }
 if(sort)sort.onchange=()=>{
  a.order=null
  a.sort=sort.value
  a.standard=sort.value==='standard'
  a.page=0
  showAnswer(a)
  reply.querySelector('select').focus()
 }
 if(/\bcomedy\b/i.test(a.raw))reply.insertAdjacentHTML('afterbegin','<small>Comedy uses the broader Funny tag. There is no separate Comedy tag in this catalog.</small>')
 if(a.omit)reply.insertAdjacentHTML('afterbegin',line('<b>Close matches · Omitted '+esc(a.omit)+'</b>',btn('exactTags','Back to exact matches')))
 else if(!picks.length&&a.result.alternatives?.length){
  reply.insertAdjacentHTML('beforeend','<p>Try close matches without one required tag. Other filters stay on.</p>'+actions(...a.result.alternatives.map((tag,i)=>btn('omitTag:'+i,'Omit '+esc(tag)))))
 }
 if(pages>1)$('#jumpResults').onsubmit=e=>{
  e.preventDefault()
  action('resultPage:'+(e.target.querySelector('input').valueAsNumber-1))
 }
}
async function ask(raw,localOnly=false){
 const ticket=++turn
 if(board&&!assistant)switchView('browse')
 const state={raw,scope:assistant?(soloAsk()?'solo':'crew'):'catalog',selected:assistant?[]:selectedGenres()}
 if(state.scope!=='crew'&&answer?.scope===state.scope&&!answer.feed&&answer.sort){
  state.sort=answer.sort
  state.standard=answer.standard
 }
 if(state.scope!=='crew'&&!state.selected.length&&/^(?:what (?:game )?should i play|recommend (?:me )?(?:a game|some games|something)|pick (?:me )?a game)(?: tonight)?[?!.]*$/i.test(raw.trim())){
  state.feed=state.scope==='catalog'&&onlySaved.checked?'library':identity.me.ids.length?'personal':'popular'
  answer=state;showAnswer(state);revealAnswer();return
 }
 if(!localOnly&&answer?.scope===state.scope&&answer.result?.understood&&answer.raw&&raw!==answer.raw){
  const combined=refine(answer.raw,raw)
  if(combined!==raw)state.refinement={previous:answer.raw,input:raw}
  state.raw=raw=combined
  $(assistant?'#crewQuestion':'#question').value=raw
 }
 const hint=$(assistant?'#crewHint':'#searchHint')
 if(!assistant&&!raw&&!state.selected.length){
  answer={raw:'',scope:'catalog',selected:[],feed:onlySaved.checked?'library':identity.me.ids.length?'personal':'popular'}
  showAnswer(answer)
  hint.textContent='Enter a title, Steam AppID or genre, or choose tags.'
  $('#question').focus()
  return
 }
 if(!raw&&!state.selected.length){
  answer=null;$('#reply').hidden=true
  hint.textContent=assistant?'Type a question or choose an example below.':'Enter a title, Steam AppID or genre, or select tags below.'
  $(assistant?'#crewQuestion':'#question').focus()
  return
 }
 hint.textContent=assistant?crewHint():''
 answer=state
 $('#ask button').disabled=false
 if(contentRequest(raw)){showAnswer(state);revealAnswer();return}
 const plan=state.scope==='solo'&&storyPlan(raw)
 if(plan){
  showAnswer(state)
  revealAnswer()
  const ids=state.result.ids
  if(!room&&!localOnly&&aiOn&&caps.gemini&&!disk&&ids?.length>=2&&safePrompt(raw)){
   state.reason='waiting'
   showAnswer(state,true)
   try{
    const result=await api('ask',{consent:true,rank:{ids,emotional:plan.emotional,cinematic:plan.cinematic}})
    if(validOrder(ids,result.order)){state.rerank=result.order;state.reason=null}
    else state.reason=result.reason||'unclear'
   }catch(e){state.reason=e.status===429?'quota':'unavailable'}
   if(answer===state&&ticket===turn&&!state.priority)showAnswer(state)
  }
  return
 }
 const optIn=assistant&&!usesLocalTags(catalogIndex,raw)&&correction(raw,{games,tags,index:catalogIndex,discovery})===raw&&!localOnly&&
   !visualRequest(raw)&&!similarityTarget(raw)&&aiOn&&caps.gemini&&!disk&&!state.selected.length&&!raw.includes("+")
 if(optIn&&(!safePrompt(raw)||crew.some(p=>p.name.length>1&&raw.toLowerCase().split(/[^a-z0-9]+/).includes(p.name.toLowerCase()))))state.reason='private'
 if(optIn&&!state.reason&&!parseLocal(raw).bad){
  state.reason='waiting'
  showAnswer(state)
  revealAnswer()
  $('#ask button').disabled=true
  try{
   const result=await api('ask',{question:raw,consent:true})
   state.intent=result.intent
   state.cached=!!result.cached
   state.reason=result.reason
  }catch(e){state.reason=e.status===429?'quota':'unavailable'}
  finally{if(ticket===turn)$('#ask button').disabled=false}
 }
 if(state.scope!=='crew'&&!optIn&&raw){
  $('#reply').hidden=true
  hint.textContent='Searching locally…'
  state.constraints=exclusions(raw)
  await Promise.all([localHybrid(state),state.constraints.without.length||/^[\p{L}]+$/u.test(raw)?summariesReady:null])
  if(ticket===turn)hint.textContent=assistant?crewHint():''
 }
 if(answer===state&&ticket===turn){
  showAnswer(state)
  if(!optIn||state.reason==='private'||parseLocal(raw).bad)revealAnswer()
 }
}
function revealAnswer(){
 const reply=$('#reply')
 reply.tabIndex=-1
 reply.focus({preventScroll:true})
 reply.scrollIntoView({block:'start'})
}
async function setup(){
 const currentRoom=room,token=identity.token,version=++statusVersion
 let status=null
 if(!disk){
  try{status=await api('status')}catch{/* Keep the guide available when the local server is down. */}
 }
 if(currentRoom!==room||token!==identity.token||version!==statusVersion)return
 caps=capabilities(status)||{steam:false,gemini:false}
 $('#aiMode').hidden=!caps.gemini
 if(!caps.gemini){aiOn=false;$('#aiConsent').checked=false}
 modal('Connections',connections(status,{room:!!room,disk}))
}
function find(q){
 const s=q.trim().toLowerCase()
 const exact=games.get(Number(s)),out=[]
 if(exact)out.push(exact)
 for(const g of rows){if(out.length>=40)break;if(g!==exact&&(!s||g[1].toLowerCase().includes(s)))out.push(g)}
 return out
}
let incomingList=null
function swapLists(){
 if(!local()||demo)return
 incomingList=null
 const me=crew.find(p=>p.mine)
 modal('Swap game lists','<p>Each player saves their own library and sends one file privately. Add your friend’s file here to compare games on this device.</p>'+
  '<div class="swap-card"><b>'+esc(me?.name||'My games')+'</b><small>'+(me?.ids.length||0)+' games · '+(me&&declaredFull(me)?'Full':'Partial')+' list</small>'+
  actions(me?.ids.length?btn('previewList','Review my list','soft'):btn('profile','Set up my library','soft'))+'</div>'+
  '<div class="swap-card"><b>Friend’s list</b><small>Preview a Game Night JSON file before saving.</small>'+
  actions(btn('chooseList','Choose a list','primary'))+'<input hidden id="incoming" type="file" accept=".json,application/json"></div>'+
  '<p class="sm">Only the nickname, selected Steam AppIDs, sources, copy declarations and full or partial setting travel with a list. Shared files don’t update automatically.</p>')
 const input=$('#incoming')
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  try{
   if(file.size>listBytes)throw Error('That file is too large for a Game Night list.')
   const friend=parseList(await file.text())
   if(!input.isConnected||!box.open)return
   const {index,added,removed}=listChange(crew,friend)
   incomingList=friend
   const meIds=new Set(me?.ids)
   const shared=friend.ids.filter(id=>meIds.has(id)).length
   listPreview(friend,index<0?'Add player':'Update player',
    shared+' in common with you · '+added+' added · '+removed+' removed',
    index<0?btn('acceptList','Add to crew','primary'):btn('acceptList','Replace this player’s list','primary'))
  }catch(err){if(input.isConnected){$('#error').textContent=err.message;input.value=''}}
 }
}
function listPreview(p,title,note,button){
 modal(title,'<h3 class="scroll">'+esc(p.name)+'</h3><p>'+p.ids.length.toLocaleString()+' games · '+(declaredFull(p)?'Full':p.complete?
   'Unconfirmed':'Partial')+' list</p><p class="sm">'+esc(note)+
   '</p><label>Search this list<input id="lookup" placeholder="Title or AppID"></label><div id="choices"></div><div id="pager"></div>'+
   actions(btn('swap','Back'),button))
 const show=page=>{
  const result=libraryPage(p.ids,games,$('#lookup').value,page)
  $('#choices').innerHTML=result.rows.map(([id,name])=>line('<span class="scroll">'+esc(name)+'</span>','<small>'+id+'</small>')).join('')||'No matches'
  $('#choices').scrollTop=0
  pager(result)
 }
 $('#lookup').oninput=()=>show(0)
 $('#lookup').showPage=show
 show(0)
}
function downloadList(){
 const text=encodeList(crew.find(p=>p.mine))
 const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
 const link=document.createElement('a')
 link.href=url;link.download='Game-Night-list.json'
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
 $('#error').textContent='List prepared. Send the downloaded file privately to your friend.'
}
function pager({index,total,pages}){
 $('#pager').innerHTML=actions(index?btn('page:'+(index-1),'← Back','roll'):'','<small>'+total+' games · '+(index+1)+' / '+pages+'</small>',index+1<pages?btn('page:'+(index+1),'Next →','roll'):'')
}
function draftFields(){
 const complete=$('#full').checked
 return {ids:draft.ids,complete,confirmedFull:complete&&draft.confirmedFull,
  evidence:draft.ids.map(id=>draft.proof.get(id)||'u').join('')}
}
function copyChoice(id,name){
 const {source,claim}=decode(draft.proof.get(id))
 const options=['Use source only','Own independent copy','Families / shared access']
 return '<label class="access"><small>'+sourceNames[source]+'</small><select aria-label="Copy for '+esc(name)+'" data-copy="'+id+'">'+
  options.map((t,i)=>'<option value="'+i+'" '+(claim===i?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
}
function reviewLibrary(ids,editable,page=0){
 const {rows:found,index,pages,total}=libraryPage(ids,games,$('#lookup').value,page)
 const label=editable?'✓ Remove':'View'
 $('#choices').innerHTML=found.map(([id,name])=>games.has(id)||editable?entry((editable?'toggle:':'game:')+id,name,label)+(editable?
   copyChoice(id,name):''):line('<span>App '+id+'</span>','<small>Outside catalog</small>')).join('')||'<p>No games found.</p>'
 pager({index,total,pages})
 $('#choices').scrollTop=0
}
function choices(page=0){
 const set=new Set(draft.ids),s=$('#lookup').value
 $('#total').textContent=set.size.toLocaleString()+' selected'
 draft.page=page
 if($('#selectedOnly').checked){reviewLibrary(draft.ids,true,page);return}
 $('#pager').innerHTML=''
 const found=s?find(s):[...draft.ids.slice(0,20).map(id=>games.get(id)||[id,'App '+id]),...rows.filter(g=>modes[g[0]]&&!set.has(g[0])).slice(0,12)]
 $('#choices').innerHTML=found.map(g=>entry('toggle:'+g[0],g[1],set.has(g[0])?'✓ Remove':'+ Add')).join('')||'No matches'
}
function libraryMethods(self){
 return '<div id="methods" role="group" aria-label="Add games"></div>'+
  '<p class="sm" id="steamAvailability"></p>'+
  '<div id="manualHelp"><p class="sm">Search by title or Steam AppID. Select games, check Review selected games only, then save. New lists start partial. Missing titles stay unknown.</p></div>'+
  '<div id="installedHelp" hidden><p class="sm">In Steam, open Settings → Storage to find each library. In File Explorer open its steamapps folder, for example C:&#92;Program Files (x86)&#92;Steam&#92;steamapps or D:&#92;SteamLibrary&#92;steamapps.</p>'+
  '<p class="sm">Select one or more appmanifest_*.acf files. Repeat for other drives. Only filenames are read here. Local manifests may include borrowed games and cannot prove ownership or a complete library. Review before saving.</p>'+
  btn('import','Choose manifest files')+'<input hidden id="files" type="file" multiple accept=".acf"></div>'+
  (self?
    '<div id="steamHelp" hidden><p class="sm">Open your own Steam Community profile in a browser. Copy the address bar URL and paste it below, or enter your 17-digit SteamID. Never enter a password.</p>'+
  '<label>Profile URL or SteamID<input id="steam" autocomplete="off" placeholder="https://steamcommunity.com/id/…"></label>'+
  '<label class="check"><input id="mine" type="checkbox"> This is my profile. Send it through this server to Steam to fetch my visible games and playtime. Playtime is saved only on this device when saving My library.</label>'+
  '<label class="check"><input id="merge" type="checkbox"> Keep my current picks too</label>'+
  '<p class="sm">Fetch replaces your draft unless you keep your picks. Visible IDs cannot establish profile privacy or full coverage. Review the partial list before saving.</p>'+
    btn('sync','Fetch my games','primary')+'</div>':'')+
  '<p class="sm" id="importNote" role="status" tabindex="-1"></p>'
}
function importNote(text,focus=false){
 const note=$('#importNote')
 if(!note)return
 note.textContent=text
 if(focus)note.focus()
}
function configureMethods(){
 const group=$('#methods')
 if(!group)return
 const self=!!$('#steamHelp')
 const enabled=self&&!disk&&caps.steam===true
 const labels={manual:'Pick Manually',installed:'Installed Games',steam:'Steam Profile'}
 const methods=enabled?['steam','manual','installed']:['manual','installed',...(self?['steam']:[])]
 group.innerHTML=methods.map(id=>'<button class="soft" aria-controls="'+id+'Help" data-method="'+id+'" '+(id==='steam'&&!enabled?'disabled':'')+'>'+labels[id]+'</button>').join('')
 $('#steamAvailability').textContent=self&&!enabled?(disk?'Steam Profile needs the local server.':
   'Steam Profile is unavailable. This server has not confirmed Steam access. Keyless mode supports manual picks and installed games.'):''
 function choose(method){
  for(const b of group.querySelectorAll('button')){
   const active=b.dataset.method===method
   b.setAttribute('aria-pressed',String(active))
   $('#'+b.getAttribute('aria-controls')).hidden=!active
  }
  draft.method=method
 }
 group.onclick=e=>{
  if(!e.target.dataset.method||busy)return
  draft.chosen=true
  choose(e.target.dataset.method)
  importNote('')
  if(draft.method==='manual'){
   $('#selectedOnly').checked=false;$('#lookup').value='';choices()
  }
 }
 choose(draft.chosen?draft.method:methods[0])
}
function edit(index,mode='edit',code='',profile=identity.me){
 const current=index>=0?crew[index]:(mode==='join'||mode==='new'||mode==='profile'?profile:blank())
 draft={...current,proof:evidenceMap(current),confirmedFull:declaredFull(current),ids:[...current.ids],index,mode,code}
 const online=mode==='join'||(!local()&&mode==='edit')
 const self=index<0?mode!=='edit':!!current.mine
 const main=mode==='join'?'Join room':mode==='new'?'Start a crew':mode==='profile'?'My library':index<0?'Add player':'Edit player'
 const submit=mode==='new'?'Start crew':mode==='join'?'Share & join':'Save'
 const roomNote=
   'Starting or joining a server room, or saving your room entry, shares your nickname, selected game IDs, sources, copy declarations and full or partial status with everyone who joins. Votes are visible in the room.'
 modal(main,(mode==='new'?'<label>Room name<input maxlength="'+maxRoomName+'" id="roomName" value="Friday crew"></label>':'')+
  '<label>Nickname<input id="nick" maxlength="'+maxNickname+'" autocomplete="off" placeholder="Your name" value="'+esc(current.name||'')+'"></label>'+
  libraryMethods(self)+line('<label for="lookup">Choose games</label>','<small id="total"></small>')+
  '<input id="lookup" placeholder="Search Steam games or AppID"><label class="check"><input id="selectedOnly" type="checkbox"> Review selected games only</label><p class="sm">Review to declare your own copy or Steam Families access. Picks and installations alone leave ownership unknown. Shared games may lack simultaneous seats.</p><div id="choices"></div><div id="pager"></div>'+
  btn('clear','Clear selection','roll')+
  '<label class="check"><input id="full" type="checkbox" '+(current.complete?'checked':'')+
    '> This is a complete list. Mark absent paid games as missing.</label><p class="sm">Leave unchecked for a partial list. Older full lists need a fresh confirmation. Uncheck and recheck to confirm. Steam Families access can be shared, and simultaneous play may need another copy.</p>'+
  (mode==='new'&&!disk?'<label>Room type<select id="kind"><option value="temporary">'+roomHours+
    '-hour invite</option><option value="permanent">Saved group (account required)</option><option value="local">On this device only</option></select></label>':
    '')+
  (mode==='profile'&&!disk?'<label class="check"><input type="checkbox" id="account" '+(identity.account?'checked disabled':'')+
    '> Save account on this server with a recovery code</label><p class="sm">Save updates this browser and your active local crew. If the sample crew is showing, you replace it. An account also saves your nickname, game IDs, sources, copy declarations, list status and saved group links on the server. Saving here does not update room entries.</p>':
    '')+
  (!disk&&(mode==='profile'||online||mode==='new')?'<p class="sm">'+roomNote+' Temporary rooms last '+roomHours+
    ' hours. Saved groups keep your entry until you leave or the host closes them.</p>':
    '<p class="sm">Saved in this browser. No room entry is shared.</p>')+
  actions(btn('apply',submit,'primary'),index>=0&&!current.mine?btn('remove','Remove player','danger'):'')+
  (mode==='profile'?actions(!disk&&!identity.account?btn('restore','Restore account','roll'):'',identity.account?btn('manage','Recovery & account','roll'):'',btn('new','New crew','roll')):''))
 configureMethods()
 $('#full').onchange=e=>draft.confirmedFull=e.target.checked
 $('#choices').onchange=e=>{
  if(!e.target.matches('select[data-copy]'))return
  const id=Number(e.target.dataset.copy)
  draft.proof.set(id,encode(decode(draft.proof.get(id)).source,Number(e.target.value)))
 }
 if(index>=0)$('#panel').insertAdjacentHTML('beforeend',btn('library:'+index,'View selected library','more'))
 $('#lookup').oninput=()=>choices()
 $('#selectedOnly').onchange=()=>choices()
 $('#files').onchange=e=>{
  const ids=installedIds(e.target.files)
  e.target.value=''
  const merged=new Set([...draft.ids,...ids])
  const added=merged.size-draft.ids.length
  if(merged.size>maxGames)return importNote('Choose up to '+gameLimitText+' games. Your selection is unchanged.',true)
  if(added>0){
   for(const id of ids)if(!draft.proof.has(id))draft.proof.set(id,'i')
   draft.ids=[...merged]
   $('#full').checked=false;$('#selectedOnly').checked=true;$('#lookup').value='';choices()
   importNote('Added '+added+' installed game'+(added===1?'':'s')+'. List marked partial. Review your selections below.',true)
  }else{
   importNote(ids.length?'All these games are already selected.':'Select appmanifest_*.acf files in steamapps. Your selection is unchanged.',true)
  }
 }
 choices()
}
async function saveAccount(next){
 if(next.account)await api('save',{player:next.me,groups:next.groups},next.token)
 identity=next;acct()
}
async function rememberRoom(id,data){
 if(!data.expires&&identity.account){
  const next=[{id,name:data.name},...identity.groups.filter(g=>g.id!==id)].slice(0,maxGroups)
  await saveAccount({...identity,groups:next})
 }
}
let opening=0
function syncRoomURL(){
 if(!disk)history.replaceState(null,'',location.pathname+location.search+(room?'#'+room:''))
}
function enter(id,data){
 synced();opening++;room=id;info=data;crew=data.players;demo=false
 loadStatus()
 syncRoomURL()
 refresh++;box.close();switchView('home');draw(true)
}
function offline(){
 synced();opening++;refresh++;room='';info=null
 loadStatus()
 syncRoomURL()
 ;({crew,demo}=restoreCrew())
 box.close();draw(true)
}
async function apply(){
 const {index,ids,mode,code}=draft
 const p={name:$('#nick').value.trim(),...draftFields(),mine:mode!=='edit'||!!crew[index]?.mine}
 if(!p.name)throw Error('Enter a nickname.')
 if(ids.length>maxGames)throw Error('Choose up to '+gameLimitText+' games.')
 if(mode==='profile'){
  if(local()&&!demo&&crew.some(m=>!m.mine&&m.name.toLowerCase()===p.name.toLowerCase()))throw Error('Choose a different name.')
  const was=identity.account,showPersonal=local()&&!board&&p.ids.length
  const minutes={}
  for(const id of p.ids){
   const value=(draft.importedMinutes??identity.minutes)?.[id]
   if(Number.isSafeInteger(value)&&value>0)minutes[id]=value
  }
  await saveAccount({...identity,minutes,me:p,account:was||!!$('#account')?.checked})
  if(demo||local()&&!crew.length){crew=[p];persist()}
  else if(local()){crew=crew.map(x=>x.mine?{...p,...ballot(x),access:x.access}:x);persist()}
  else tell('Profile saved. Edit your room entry separately to share changes.')
  box.close()
  if(showPersonal){
   onlySaved.checked=false
   clearCatalogFilters()
   heldSearch=null
   switchView('browse')
  }
  if(!was&&identity.account)manage()
  return
 }
 if(mode==='new'){
  const kind=$('#kind')?.value||'local'
  if(kind==='local'){
   if(!identity.me.name)await saveAccount({...identity,me:p})
   offline();crew=[p];persist();return
  }
  if(kind==='permanent'&&!identity.account)throw Error('Set up an account in My library first, or choose a '+roomHours+'-hour invite.')
  const id=random()
  const result=await api('create',{room:id,player:p,name:$('#roomName').value,permanent:kind==='permanent'})
  enter(id,result);await rememberRoom(id,result);invite();return
 }
 if(mode==='join'||room){
  const id=code||room
  const result=await api('join',{room:id,player:p})
  enter(id,result);await rememberRoom(id,result);return
 }
 if(crew.some((m,i)=>i!==index&&m.name.toLowerCase()===p.name.toLowerCase()))throw Error('Choose a different name.')
 if(index<0){if(crew.length>=maxPlayers)throw Error('Maximum '+maxPlayers+' players.');crew.push(p)}
 else {crew[index]={...p,...ballot(crew[index]),access:crew[index].access};if(p.mine&&!identity.account){identity.me=p;acct()}}
 box.close();persist()
}
function manage(){
 modal('Your account',
   '<p>This code gives full access to your profile and rooms. Keep it private in a password manager.</p><label>Recovery code<input type="password" readonly id="secret" autocomplete="off"></label>'+
   actions(btn('reveal','Show / hide'),btn('copy','Copy code'))+
   '<p>Leave or close rooms before deleting your profile. Room entries are stored separately.</p>'+actions(btn('delete','Delete account',
   'danger'),btn('signout','Sign out')))
 $('#secret').value=identity.token
}
function invite(){
 modal('Invite friends',
   '<p>Share this link with your crew. Anyone who has it can join and view the room’s selected games.</p><label>Invite link<input readonly id="secret" autocomplete="off"></label>'+
   actions(btn('copy','Copy invite','primary'),btn('sharePoll','Share poll'))+(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?
   '<p>This server is running on your PC. This link works on this PC only until you deploy.</p>':'')+'<p class="sm">'+(info.expires?
   'Expires '+new Date(info.expires).toLocaleString():'Saved until the host closes the room.')+'</p>')
 $('#secret').value=pollURL()
}
function memberLibrary(index){
 const p=crew[index]
 if(!p)return
 modal((demo?'Sample · ':'')+p.name,'<p>'+p.ids.length+' selected · '+(declaredFull(p)?'Full':p.complete?'Unconfirmed':'Partial')+
   ' list</p><label>Search this library<input type="search" id="lookup" placeholder="Name or AppID"></label><div id="choices"></div><div id="pager"></div>')
 $('#lookup').sharedIds=p.ids
 $('#lookup').oninput=()=>reviewLibrary(p.ids,false)
 reviewLibrary(p.ids,false)
 $('#lookup').focus()
}
function resultLabel(outcome){
 if(!outcome)return 'Check room result'
 const {state,cast,total,leaders}=outcome
 if(state==='invite')return 'Invite another player'
 if(state==='waiting')return cast+' of '+total+' voted'
 if(state==='vetoed')return 'All ranked games vetoed'
 if(state==='tie')return 'Tied at '+leaders[0].points+' points'
 return (outcome.hostChoice?'Host tie-break · ':'Vote winner · ')+(games.get(leaders[0].id)?.[1]||'Unknown game')
}
function resultPanel(){
 const plan=roomPlan(info,games,stamp),outcome=info.outcome
 const scores=(outcome?.leaders||[]).map(m=>line('<b>'+esc(games.get(m.id)?.[1]||'Unknown game')+'</b>','<span>'+m.votes+' ranked · '+
   m.points+' pts</span>'+(info.host&&outcome.state==='tie'?btn('resolve:'+m.id,'Choose as host'):''))).join('')
 const pending=outcome?.state==='tie'?'No final pick. The host can choose a tied leader, or players can change rankings.':
   outcome?.state==='winner'?'The winning title is missing from this catalog.':
   'At least two players must rank a game each. Vetoed games cannot win.'
 const content=plan?
  '<div class="cluster space">'+art(plan.m)+'<div><h3>'+esc(plan.m.name)+'</h3><p>'+esc(plan.score)+'</p>'+badge(plan.m)+'</div></div>'+
  '<p>'+esc(plan.mode)+'</p><p>'+esc(plan.access+' '+plan.condition)+'</p>'+
  crew.map((p,i)=>line('<span class="scroll">'+esc(p.name)+'</span>','<b>'+esc(plan.m.states[i])+'</b>')).join('')+
  '<p class="sm">Current vote. Changes to votes or members can change the result. The preview omits names and the invite.</p>'+
  '<label>Discord preview<textarea readonly id="planText" rows="7">'+esc(plan.preview)+'</textarea></label>'+
  actions(btn('copyPlan','Copy for Discord','primary'),'<a class="soft" href="'+plan.link+'" rel="noreferrer" target="_blank">View on Steam ↗</a>'):
  '<p>'+esc(pending)+'</p>'+scores
 modal(plan?plan.heading:resultLabel(outcome),'<section id="decision">'+content+'</section>'+actions(btn('result','Refresh'),btn('ballot','Crew poll'),btn('close','Back to picks')))
}
async function checkResult(copy=false){
 if(!room||demo)return
 const id=room,previous=info.revision
 let current
 try{current=await api('poll')}
 catch{
  if(room===id&&(!copy||$('#decision')))modal('Result unavailable','<p>Could not verify the room. Reconnect before sharing.</p>'+actions(btn('result','Retry')))
  return
 }
 if(id!==room||copy&&(!box.open||!$('#decision')))return
 refresh++;synced();info=current;crew=current.players;draw()
 const plan=roomPlan(current,games,stamp),field=$('#planText')
 if(!copy||!plan||current.revision!==previous||field?.value!==plan.preview){
  resultPanel()
  if(copy)$('#error').textContent='The result changed. Review it again before copying.'
  return
 }
 try{
  await navigator.clipboard.writeText(plan.preview)
  $('#error').textContent='Copied.'
 }catch{
  field.focus();field.select()
  $('#error').textContent='Press Ctrl+C to copy the selected preview.'
 }
}

const voteOrder=()=>list.filter(m=>m.ready&&!m.vetoes).sort(compareVotes)
function pollPanel(){
 const ordered=voteOrder()
 const text=room?btn('result','View room result','primary'):'Vote totals below reflect the current local crew.'
 const mine=ballot(own())
 const picks=mine.ranking.map((id,i)=>entry('game:'+id,(i+1)+'. '+(games.get(id)?.[1]||'App '+id),(3-i)+' pts')).join('')
 const veto=mine.veto?entry('game:'+mine.veto,'Veto · '+(games.get(mine.veto)?.[1]||'App '+mine.veto),'Edit'):''
 const voted=list.filter(m=>m.votes||m.vetoes).sort(compareVotes)
 modal('Crew poll','<p>'+text+
   '</p><p class="sm">Select a game to rank up to three picks for 3, 2 and 1 points. Each player has one veto. Vetoed games sit out the winner and random picks. Equal top scores stay tied.</p><h3>Your picks</h3>'+
   (picks||'<p>Choose a game below to start.</p>')+veto+'<h3>Results</h3>'+(voted.map(m=>entry('game:'+m.id,m.name,(m.vetoes?'Vetoed':
   m.votes+' ranked'+(!m.ready?' · Check fit':''))+' · '+m.points+' pts')).join('')||'<p>No votes yet.</p>')+'<h3>Ready to play</h3>'+
   ordered.slice(0,12).map(m=>entry('game:'+m.id,m.name,'Choose')).join('')+actions(room?btn('sharePoll','Share poll','primary'):'',btn(
   'close','Back to picks')))
}
function sharePoll(){
 if(!room)return
 const options=voteOrder().slice(0,5)
 const lines=options.map((m,i)=>(i+1)+'. '+m.name.replace(/[\r\n@]/g,' '))
 modal('Share poll',
   '<p>Copy this message into Discord or WhatsApp. Anyone with the invite can join and see shared games. Votes are counted in Game Night.</p><textarea readonly rows="8" id="secret" aria-label="Poll message"></textarea>'+
   actions(btn('copy','Copy poll','primary')))
 $('#secret').value=['What are we playing tonight?',...lines,'Join and open Crew poll to vote.',pollURL()].join('\n')
}
function groupPanel(){
 modal('Game night',actions(btn('new','New crew','primary'),btn('profile','My library'))+(room?actions(btn('invite','Invite friends'),
   btn('offline','Back to local crew')):'')+'<h3>On this device</h3>'+groups.map((g,i)=>line(entry('load:'+i,g.name,g.players.length+
   ' players'),btn('forget:'+i,'×','x'))).join('')+(groups.length?'':'<p>No crews saved here yet.</p>')+(identity.groups.length?
   '<h3>Account groups</h3>'+identity.groups.map((g,i)=>line(entry('open:'+i,g.name,'Open →'),btn('unlink:'+i,'×','x'))).join(''):'')+
   actions(btn('demo','Try the sample crew','roll'))+'<p class="sm">'+(disk?
   'This file supports local groups. Live invites and accounts need the server version.':
   'Open an invite link to join friends, or save an account in My library to create permanent groups.')+'</p>')
}
async function openRoom(id){
 const ticket=++opening
 try{
  const data=await api('poll',{room:id})
  if(ticket===opening)enter(id,data)
 }catch(e){
  if(ticket!==opening)return
  if(e.status===403)edit(-1,'join',id)
  else {syncRoomURL();throw e}
 }
}
let polling=false,nextPoll=0,missed=0
function synced(){
 missed=0;nextPoll=0;$('#syncState').hidden=true
}

async function poll(){
 const watching=box.open&&!!$('#decision')
 if(!room||document.hidden||busy||(box.open&&!watching)||polling||Date.now()<nextPoll)return
 polling=true
 const version=refresh
 try{
  const data=await api('poll',{revision:info.revision})
  if(version!==refresh||busy||(box.open&&!watching)||(watching&&(!box.open||!$("#decision"))))return
  synced()
  if(!data.unchanged){info=data;crew=data.players;draw();if(watching)resultPanel()}
 }catch(e){
  if(version!==refresh||busy||(box.open&&!watching)||(watching&&(!box.open||!$("#decision"))))return
  if(e.status===404||e.status===403){offline();tell(e.message);return}
  if(watching)modal('Result unavailable','<p>Room updates paused. Check again before sharing.</p>'+actions(btn('result','Retry')))
  const wait=Math.max(e.status===429?60:0,Math.min(120,15*2**missed++))
  nextPoll=Date.now()+wait*1000
  $('#syncState').textContent='Room updates paused. Showing the last synced picks. Retrying in '+wait+' seconds.'
  $('#syncState').hidden=false
 }finally{polling=false}
}
async function action(str){
 const [a,arg]=str.split(':'),n=Number(arg)
 switch(a){
 case 'close':box.close();break
 case 'home':box.close();switchView('home');draw(true);$('#dash').scrollIntoView();$('#dash h2')?.focus({preventScroll:true});break
 case 'blendOpen':{
  const picker=$('#blend')
  picker.open=!picker.open
  if(picker.open)picker.querySelector('input').focus()
  break
 }
 case 'example':{
  const q=['A scary game under $15','Something cozy','Like Lethal Company','90% positive','Free to play','Cinematic Visuals'][n]
  $('#question').value=q
  await ask(q,true)
  break
 }
 case 'visualLike':case 'moreLike':{
  const filters=answer?.result.visualFilters||carryFilters(answer?.raw||'')
  box.close()
  switchView('browse')
  $('#question').value='Like '+n+(a==='visualLike'?' visually':'')+(filters?' '+filters:'')
  await ask($('#question').value,true)
  break
 }
 case 'pickSolo':{
  const picks=answer?.result.picks
  if(picks?.length)await action('soloGame:'+picks[Math.floor(Math.random()*picks.length)].id)
  break
 }
 case 'ask':switchView('ask');break
 case 'connections':case 'setup':await setup();break
 case 'sampleScope':
  useSample=!useSample;turn++;answer=null;$('#reply').hidden=true
  $('#ask button').disabled=false;refreshAsk();$('#crewQuestion').focus();break
 case 'prefer':{
  if(!answer?.result?.story)break
  const input=$(assistant?'#crewQuestion':'#question')
  if(arg==='edit'){input.focus();input.select();break}
  if(arg==='broad'){
   input.value=('story rich '+answer.result.story.hard).trim()
   await ask(input.value,true)
   break
  }
  answer.reason=null;answer.priority=arg;answer.rerank=null;answer.sort='match';answer.order=null;answer.page=0
  showAnswer(answer)
  break
 }
 case 'correctQuery':
  if(answer?.result.suggestion){
   $(assistant?'#crewQuestion':'#question').value=answer.result.suggestion
   await ask(answer.result.suggestion,true)
  }
  break
 case 'reference':case 'askSize':{
  const choice=(a==='reference'?answer?.result.references:answer?.result.choices)?.[n]
  if(choice){
   $(assistant?'#crewQuestion':'#question').value=choice.query
   ask(choice.query,true)
  }
  break
 }
 case 'editAsk':
  if(answer){$('#crewQuestion').value=answer.raw;$('#crewQuestion').focus();$('#crewQuestion').select()}
  break
 case 'fresh':{
  const input=answer.refinement.input
  $(assistant?'#crewQuestion':'#question').value=input
  await ask(input,true)
  break
 }
 case 'quick':$('#crewQuestion').value=prompts()[n];ask(prompts()[n]);break
 case 'omitTag':case 'exactTags':
  if(answer){
   answer.omit=a==='omitTag'?answer.result.alternatives[n]:null
   answer.page=0;answer.order=null
   showAnswer(answer)
   $('#resultCount').focus()
  }
  break
 case 'mixResults':{
  if(!answer||answer.order)break
  const picks=answer.result.picks
  for(let i=picks.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   const tmp=picks[i];picks[i]=picks[j];picks[j]=tmp
  }
  answer.order=picks.map(m=>m.id)
  answer.page=0
  showAnswer(answer,true)
  $('#resultCount').focus()
  break
 }
 case 'resultPage':
  if(answer){
   answer.page=n
   showAnswer(answer,true)
   $('#resultCount').focus()
  }
  break
 case 'hide':answer=null;$('#reply').hidden=true;break
 case 'tab':view=arg;missingFor='';take=8;draw();break
 case 'more':take+=12;draw();break
 case 'game':if(answer?.scope==='catalog')return action('soloGame:'+n);game(n);break
 case 'soloGame':{
  const m=answer?.result?.picks.find(p=>p.catalog&&p.id===n)
  if(!m)break
  const price=m.free?'Free to play':m.cost==null?'Price unavailable':money(m.cost)+' per copy'
  const profile=visualFor(n)
  const sourcesPanel=profile?'<p><b>Cinematic Visuals</b> · '+esc(profile.reason)+'</p><small>Editorial evidence checked '+profile.checked+' · '+
   profile.links.map((url,i)=>'<a href="'+esc(url)+'" target="_blank" rel="noreferrer">'+(i?'Publisher notes':'Steam listing')+' ↗</a>').join(' · ')+'</small>':''
  modal(m.name,art(m)+(descriptions[n]?'<p>'+esc(descriptions[n])+'</p>':'')+sourcesPanel+'<p>'+esc(discovery.names(games.get(n)).join(
    ' · '))+'</p><p>'+esc(modeNote(m))+'</p>'+reviewDetails(n)+'<p>'+price+' · '+stamp+' US snapshot</p>'+
   actions('<a class="primary" href="https://store.steampowered.com/app/'+n+'/" target="_blank" rel="noreferrer">View on Steam ↗</a>',
     btn('moreLike:'+m.id,'Similar gameplay tags')+(profile?btn('visualLike:'+m.id,'Similar visuals'):''),btn('profile','My library')))
  break
 }
 case 'random':{
  const pool=list.filter(m=>m.ready&&!m.vetoes)
  if(!pool.length)tell('No verified, ready picks remain. Check player limits, copies and vetoes.')
  else game(pool[Math.floor(Math.random()*pool.length)].id)
  break
 }
 case 'vote':case 'rank':case 'veto':{
  const id=a==='vote'&&own().vote===n?0:n
  const updated=vote(own(),id,a)
  if(room){const data=await api('vote',{id,kind:a});synced();info=data;crew=data.players}
  else {Object.assign(own(),updated);if(!demo)write('local',crew)}
  refresh++;box.close();draw()
  // Redrawing replaces the button that opened the dialog.
  const target=$('#dash [data-act="game:'+n+'"]')||$('#dash [data-act="ballot"]')
  target?.focus()
  tell(a==='vote'?(id?'Vote recorded':'Vote removed'):a==='rank'?'Ranking updated':'Veto updated');break
 }
 case 'pollText':{
  const text=pollPreview
  modal('Game night poll',
    '<p>Up to five picks from this filter with checked player limits and group estimates. Only titles and cost estimates are included.</p><textarea id="secret" aria-label="Poll preview" readonly rows="8">'+
    esc(text)+'</textarea>'+actions(btn('copy','Copy poll','primary'),btn('close','Back')))
  break
 }
 case 'confirmAccess':{
  if(room||demo||!games.has(n))return
  for(const el of box.querySelectorAll('select[data-person]')){
   const p=crew[Number(el.dataset.person)]
   p.access??={}
   if(el.value)p.access[n]=el.value
   else delete p.access[n]
  }
  write('local',crew);draw();game(n);break
 }
 case 'cast':{
  if(room||demo||!crew[n])return
  const id=Number(str.split(':')[2])
  if(!games.has(id)||!crew.some(x=>x.ids.includes(id)))return
  const p=crew[n]
  Object.assign(p,vote(p,p.vote===id?0:id))
  write('local',crew);box.close();draw();tell(p.vote?'Vote recorded':'Vote removed');break
 }
 case 'result':await checkResult();break
 case 'resolve':{
  const currentRoom=room
  if(!room||!info.host||info.outcome?.state!=='tie')break
  const data=await api('resolve',{id:n,revision:info.revision})
  if(room!==currentRoom)break
  refresh++;synced();info=data;crew=data.players;draw();resultPanel()
  break
 }
 case 'copyPlan':await checkResult(true);break
 case 'standings':standings();break
 case 'ballot':pollPanel();break
 case 'sharePoll':sharePoll();break
 case 'library':memberLibrary(n);break
 case 'invite':invite();break
 case 'browse':box.close();switchView('browse');break
 case 'pending':{
  const ids=uncheckedGames(crew,games)
  modal('Player limits to check',
    '<p>Most shared titles first. Copy the top 20 titles to request more mode checks. No player names or profile IDs included.</p><textarea readonly id="secret" rows="5">'+
    esc(ids.slice(0,20).map(id=>games.get(id)[1]+' ('+id+')').join('\n'))+'</textarea>'+actions(btn('copy','Copy titles'))+ids.slice(0,
    20).map(id=>entry('game:'+id,games.get(id)[1],'Details')).join(''))
  break
 }
 case 'feed':{
  if(arg!=='popular'&&!identity.me.ids.length){edit(-1,'profile');break}
  onlySaved.checked=arg==='library'
  clearCatalogFilters()
  turn++;answer={raw:'',scope:'catalog',selected:[],feed:arg}
  showAnswer(answer);revealAnswer();break
 }
 case 'profile':edit(-1,'profile');break
 case 'new':{
  const fromProfile=box.open&&draft?.mode==='profile'&&$('#nick')
  const profile=fromProfile?{name:$('#nick').value,...draftFields()}:identity.me
  edit(-1,'new','',profile);break
 }
 case 'add':if(demo)edit(-1,'new');else edit(-1);break
 case 'member':{
  const p=crew[n]
  if(demo)memberLibrary(n)
  else if(!room||p.mine)edit(n)
  else memberLibrary(n)
  break
 }
 case 'swap':swapLists();break
 case 'chooseList':$('#incoming').click();break
 case 'previewList':{
  const p=crew.find(x=>x.mine)
  listPreview(p,'Review my list','Anyone with the file can read these game IDs and your nickname. Edit your crew entry first to remove games.',btn('downloadList','Download my list','primary'))
  break
 }
 case 'downloadList':downloadList();break
 case 'acceptList':{
  if(!local()||demo||!incomingList)break
  const next=addList(crew,incomingList)
  incomingList=null;crew=next;box.close();persist();tell('Crew updated on this device.');break
 }
 case 'page':if($('#lookup').showPage)$('#lookup').showPage(n);else if($('#selectedOnly'))choices(n);else reviewLibrary($('#lookup').sharedIds,false,n);break
 case 'remove':crew.splice(draft.index,1);box.close();persist();break
 case 'clear':if(draft.ids.length&&!confirm('Clear the selected games?'))break;importNote('');draft.ids=[];draft.proof.clear();$('#selectedOnly').checked=false;$('#full').checked=false;choices();break
 case 'toggle':{
  importNote('')
  const removing=draft.ids.includes(n)
  if(removing)$('#full').checked=false
  if(removing)draft.proof.delete(n);else draft.proof.set(n,'m')
  draft.ids=removing?draft.ids.filter(x=>x!==n):[n,...draft.ids]
  const offset=$('#choices').scrollTop
  choices(draft.page);$('#choices').scrollTop=offset;break
 }
 case 'apply':await apply();break
 case 'import':importNote('');$('#files').click();break
 case 'sync':{
  if(!caps.steam||!$('#steam'))return
  const target=draft,profile=$('#steam').value.trim(),merge=$('#merge').checked
  if(!profile)return importNote('Paste your profile URL or enter your 17-digit SteamID.',true)
  if(!$('#mine').checked)return importNote('Confirm this is your own profile before importing.',true)
  importNote('Checking visible Steam games…')
  let out
  try{out=await api('steam',{profile})}
  catch(err){
   if(!box.open||draft!==target||!$('#steam'))return
   const reason=err.status===422?'Steam could not confirm a library.':err.status===429?'Steam limited this request. Try again later.':
     err.status===400||err.status===404?'Check your profile URL or SteamID.':'Steam import is unavailable. Try again later.'
   return importNote(reason+' Your selection is unchanged. Try Pick Manually or Installed Games.',true)
  }
  if(!box.open||draft!==target||!$('#steam'))return
  if(profile!==$('#steam').value.trim()||!$('#mine').checked||merge!==$('#merge').checked)return importNote('Import settings changed. Your selection is unchanged. Try again.',true)
  if(!validLibrary(out.ids)||!out.ids.length)
   return importNote('Steam could not confirm a library. Your selection is unchanged. Try Pick Manually or Installed Games.',true)
  const ids=[...new Set(merge?[...draft.ids,...out.ids]:out.ids)]
  if(ids.length>maxGames)return importNote('Choose up to '+gameLimitText+' games. Your selection is unchanged.',true)
  const prior=draft.proof
  draft.proof=merge?new Map(prior):new Map()
  for(const id of out.ids)draft.proof.set(id,encode(3,decode(prior.get(id)).claim===2?2:0))
  if(draft.mode==='profile')draft.importedMinutes={...(merge?draft.importedMinutes??identity.minutes:{}),...out.minutes}
  draft.ids=ids
  $('#steam').value='';$('#mine').checked=false
  $('#full').checked=false;$('#selectedOnly').checked=true;$('#lookup').value='';choices()
  importNote(out.ids.length+' visible games · '+out.ids.filter(id=>games.has(id)).length+' in catalog. Review the partial list below before saving.',true)
  break
 }
 case 'copy':{
  const el=$('#secret')
  try{await navigator.clipboard.writeText(el.value);$('#error').textContent='Copied.'}
  catch{if(el.tagName==='INPUT')el.type='text';el.select();$('#error').textContent='Press Ctrl+C to copy.'}
  break
 }
 case 'reveal':$('#secret').type=$('#secret').type==='text'?'password':'text';break
 case 'groups':groupPanel();break
 case 'saveGroup':modal('Save on this device','<label>Crew name<input id="saveName" maxlength="'+maxRoomName+
   '" placeholder="Friday crew"></label>'+actions(btn('saveLocal','Save crew','primary')));break
 case 'saveLocal':{
  const name=$('#saveName').value.trim()
  if(!name)throw Error('Give this crew a name.')
  groups.unshift({name,players:structuredClone(crew)})
  write('groups',groups);groupPanel();break
 }
 case 'load':offline();crew=structuredClone(groups[n].players);persist();break
 case 'forget':if(confirm('Remove this saved copy?')){groups.splice(n,1);write('groups',groups);groupPanel()}break
 case 'unlink':if(confirm('Remove this bookmark only? To delete shared entries use Leave in the room.')){await saveAccount({...identity,groups:identity.groups.filter((g,i)=>i!==n)});groupPanel()}break
 case 'open':await openRoom(identity.groups[n].id);break
 case 'leave':if(confirm(info.host?'Close the room for everyone?':'Remove your entry and leave?')){
  const id=room;await api('leave');offline()
  if(identity.account)await saveAccount({...identity,groups:identity.groups.filter(g=>g.id!==id)})
 }break
 case 'offline':offline();break
 case 'demo':offline();demo=true;crew=structuredClone(sample);draw(true);break
 case 'manage':manage();break
 case 'restore':modal('Restore account','<label>Private recovery code<input type="password" id="code" autocomplete="off"></label>'+actions(btn('recover','Restore','primary')));break
 case 'recover':{
  const token=$('#code').value.trim()
  if(!/^[a-f0-9]{64}$/.test(token))throw Error('Enter the 64-character recovery code.')
  const data=await api('restore',{},token)
  identity={...data,me:{...data.me,mine:true},token,account:true};acct();loadStatus()
  offline();crew=[identity.me];persist();groupPanel();break
 }
 case 'delete':case 'signout':
  if(!confirm(a==='delete'?'Delete your server profile and sign out? Separate shared entries remain until you leave their rooms.':'Sign out? You will need your recovery code.'))break
  if(a==='delete')await api('deleteAccount')
  identity={me:blank(),groups:[],token:random(),account:false};acct();loadStatus();write('local',null);offline();break
 case 'privacy':modal('Privacy & data',
   '<p>Independent project. Not affiliated with Valve. Game data and artwork belong to their respective owners. Catalog prices are a US snapshot, not live offers. Steam data is provided as is, without warranties. Verify prices, access and player counts before buying.</p><p>Local crews and account codes stay in this browser. Matching runs here. Opt-in Ask can send sanitized game wording to Google for filters. Solo story ranking can send two preferences and public evidence for up to eight catalog games. The host shares a limited request allowance. Free AI inputs may be reviewed or used to improve Google services. Never enter sensitive or personal information. Visible covers can request artwork from Steam, which can see the requested game and your network address. Covers from Steam are off by default. The server uses short-lived counters keyed by a hash of the network address to limit abuse. Steam import sends the profile you enter to Valve through the Worker. The profile URL is not saved. My library saves positive playtime minutes locally for recommendations. The server processes the session code for authentication. Only a derived identifier is stored. Steam import returns visible game IDs and available minutes. Playtime is excluded from rooms, account saves and exported lists.</p><p>Members with a room link can see the names, selected game IDs, sources, copy declarations, list status and votes you share. Leave to remove your entry. Hosts can close rooms. Temporary rooms expire after '+
   roomHours+
   ' hours. Permanent groups and accounts remain until removed. Saving an account stores your nickname, selected games, sources, copy declarations, list status and group links. Remove room entries separately before deleting an account. Cloudflare recovery backups may retain earlier data for up to 30 days.</p><p>Player limits use selected PC modes. Community tags alone cannot establish party size. A shared library, private game or special access may change what you actually need to buy.</p>'+
   actions(btn('wipe','Clear local data','danger')));break
 case 'wipe':if(confirm('Clear this browser’s saved crews, session and recovery code? Save any account code first. Server data is separate.')){
  for(const k of ['identity','groups','local','remoteArt'])localStorage.removeItem('hop:'+k)
  if(!disk)history.replaceState(null,'',location.pathname)
  location.reload()
 }break
 }
}
let ready=false,failed=false,pending=null
function loadingHint(){
 const hint=$(assistant?'#crewHint':'#searchHint')
 hint.textContent=failed?'Catalog unavailable. Use Try again below.':
  pending?'Opening the catalog… Your search will run when ready.':'Opening the catalog…'
}
function submitWhenReady(){
 const input=$(assistant?'#crewQuestion':'#question')
 if(ready)return ask(input.value.trim())
 pending={input,value:input.value}
 loadingHint()
}
function bindNavigation(){
 refreshAsk()
 $('#aiConsent').onchange=e=>{
  aiOn=e.target.checked
  if(!aiOn&&assistant&&answer)ask(answer.raw)
 }
 $('#ask').onsubmit=e=>{
  e.preventDefault()
  submitWhenReady()
 }
 $('#blend').ontoggle=()=>document.querySelector('[data-act=blendOpen]').setAttribute('aria-expanded',String($('#blend').open))
 $('#catalogForm').onsubmit=async e=>{
  e.preventDefault()
  await submitWhenReady()
  if(e.submitter?.closest('#blend')&&answer)$('#resultCount')?.focus()
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]')
  if(!b||busy)return
  if(!ready){
   if(['home','ask','browse'].includes(b.dataset.act)){
    pending=null
    switchView(b.dataset.act)
   }
   if(b.dataset.act.startsWith('quick:')){
    $('#crewQuestion').value=prompts()[Number(b.dataset.act.split(':')[1])]
    submitWhenReady()
   }else if(b.dataset.act!=='retry')loadingHint()
   return
  }
  busy=true;b.disabled=true;$('#error').textContent=''
  try{await action(b.dataset.act)}catch(err){if(box.open)$('#error').textContent=err.message;else tell(err.message)}
  finally{
   busy=false;b.disabled=false
   if(box.open&&$('#error').textContent)$('#error').scrollIntoView({block:'nearest'})
  }
 })
}
bindNavigation()
async function init(){
 const raw=window.hopData?Uint8Array.from(atob(window.hopData),c=>c.charCodeAt(0)):(await fetch('games.bin',{signal:AbortSignal.timeout(30000)})).body
 const stream=window.hopData?new Blob([raw]).stream():raw
 const data=await new Response(stream.pipeThrough(new DecompressionStream("gzip"))).json()
 checkCatalog(data.tags)
 rows=data.rows;tags=data.tags;stamp=data.date;games=new Map();rows.forEach((g,i)=>{g[4]=i;games.set(g[0],g)})
 await loadDiscovery()
 await genrePicker()
 draw()
 loadStatus()
 ready=true
 $('#searchHint').textContent=''
 if(pending&&pending.input.value===pending.value)submitWhenReady()
 pending=null
 if(!disk){
  box.addEventListener('close',()=>{
   if(box.open)return
   if(draft?.mode==='join'&&location.hash==='#'+draft.code)syncRoomURL()
   $('#panel').replaceChildren()
   draft=null
  })
  window.addEventListener('hashchange',()=>{
   const id=location.hash.slice(1)
   if(box.open&&draft?.mode==='join')box.close()
   if(/^[a-f0-9]{64}$/.test(id))openRoom(id).catch(e=>tell(e.message))
   else {opening++;syncRoomURL()}
  })
  setInterval(poll,15000)
  document.addEventListener('visibilitychange',poll)
  window.addEventListener('online',poll)
  if(/^[a-f0-9]{64}$/.test(initial))await openRoom(initial).catch(e=>tell(e.message))
 }
}
init().catch(()=>{
 failed=true;dash.hidden=false;loadingHint()
 dash.innerHTML='<p>The catalog couldn’t load. Check your connection or open the offline edition. Your saved crews are unchanged.</p>'+btn('retry','Try again','primary')
 dash.querySelector('button').onclick=()=>location.reload()
})
