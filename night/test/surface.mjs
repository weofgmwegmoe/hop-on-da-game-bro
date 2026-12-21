// Run with cwd night on an already running keyless launcher. No browser or rendering.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
const origin='http://localhost:8787',request=globalThis.fetch
const html=await (await request(origin)).text()
for(const path of ['app.js','tag-index.js','tag-data.json','connections.js','search.js','review-data.js','visuals.js','night.css','index.html']){
 const served=path==='index.html'?html:await (await request(origin+'/'+path)).text()
 assert.ok(served===readFileSync('public/'+path,'utf8'),path)
}
const events={},nodes=new Map(),noop=()=>{}
const ctx=new Proxy({},{get:()=>()=>({addColorStop:noop})})
function node(k){
 if(!nodes.has(k)){
  const el={value:'',dataset:{},innerHTML:'',textContent:'',classList:{toggle:noop},getContext:()=>ctx,
   addEventListener:noop,querySelector:node,focus(){document.activeElement=el},setAttribute:noop,removeAttribute:noop,scrollIntoView:noop,close(){el.open=false},showModal(){el.open=true},
   insertAdjacentHTML(where,markup){el.innerHTML+=markup}}
  nodes.set(k,el)
 }
 return nodes.get(k)
}
for(const [,id] of html.matchAll(/id="([^"]+)"/g))node('#'+id)
Object.assign(globalThis,{window:{addEventListener:noop},location:new URL(origin),document:{body:node('body'),querySelector:node,querySelectorAll:()=>[],addEventListener(k,f){events[k]=f}},localStorage:{getItem:()=>null,setItem:noop},setInterval:noop})
globalThis.fetch=(url,opts={})=>{
 const target=new URL(url,origin)
 assert.equal(target.origin,origin)
 return request(target,{...opts,headers:{...opts.headers,origin}})
}
await import(pathToFileURL(process.cwd()+'/public/app.js'))
for(let i=0;i<100&&!node('#reply').innerHTML;i++)await sleep(100)
const results=()=>node('#reply').innerHTML
assert.match(results(),/Best picks/)
assert.doesNotMatch(results(),/Sample crew|group estimate|Missing:|[0-9] ready now/)
const click=async act=>{
 const b={dataset:{act}}
 await events.click({target:{closest:()=>b}})
 assert.ok(!node('#notice').textContent,node('#notice').textContent)
}
const list=node('#genres'),query=node('#tagQuery')
assert.match(node('#tagStats').textContent,/30 labels · 919,471 assignments across 206,207 games/)
const pick=(key,checked)=>list.onchange({target:{dataset:{key},checked}})
const exclude=key=>list.onclick({target:{dataset:{key},tagName:'BUTTON'}})
query.value='  ＨＯＲＲＯＲ  ';query.oninput()
assert.match(list.innerHTML,/Horror/)
assert.doesNotMatch(list.innerHTML,/Racing/)
pick('bit:8',true)
query.value='online co-op';query.oninput()
pick('bit:1',true)
exclude('bit:20')
assert.match(node('#selectedTags').innerHTML,/Remove Horror/)
await node('#catalogForm').onsubmit({preventDefault:noop})
assert.match(results(),/1,923 matches/)
exclude('bit:20')
await node('#catalogForm').onsubmit({preventDefault:noop})
assert.match(results(),/2,312 matches/)
pick('bit:8',false);pick('bit:1',false)
query.value='';query.oninput()
console.log('Searchable picker retained hidden selections and enforced exclusions')
for(const action of ['connections','setup']){
 await click(action)
 assert.equal(node('#heading').textContent,'Connections')
 const guide=node('#panel').innerHTML
 assert.ok(guide.includes('No keys required')&&guide.includes('Off for this browser'))
 assert.ok(guide.includes('Start-Private.cmd')&&guide.includes('Copy browser ID'))
 assert.ok(!guide.includes('Configured · unverified'))
 await click('close')
}
for(const [q,expected] of [['Portal 2',/Portal 2<\/b>/],['Horror',/24,929 matches/],['like Lethal Company',/shared ·/],['games like Phasmophobia under $15',/DEVOUR/],['90% positive',/4 matches/],['horror with crossplay',/Cannot verify crossplay/]]){
 node('#question').value=q
 await node('#catalogForm').onsubmit({preventDefault:noop})
 assert.ok(expected.test(results()),q)
 assert.doesNotMatch(results(),/group estimate/)
 if(q==='Horror'){
  assert.match(results(),/4 of 24,929 rankable/)
  node('select').value='paid'
  node('select').onchange()
  assert.match(results(),/24,929 matches/)
  assert.doesNotMatch(results(),/class="price">(?:Unknown|\$0<)/)
  node('select').value='best'
  node('select').onchange()
  assert.match(results(),/Steam review snapshots for 4 of 24,929 games/)
  assert.match(results(),/24,925 kept unranked/)
 }
 if(q==='90% positive')assert.match(results(),/215,488 without snapshots excluded/)
}
node('#question').value='Portal 2 with 100 reviews'
await node('#catalogForm').onsubmit({preventDefault:noop})
assert.match(results(),/No review snapshots for these games/)
assert.match(results(),/0 of 1 game/)
node('#question').value='DLC Quest'
await node('#catalogForm').onsubmit({preventDefault:noop})
node('select').value='paid'
node('select').onchange()
assert.match(results(),/game:230050"/)
assert.match(results(),/value="best" disabled/)
assert.match(results(),/App types unknown/)
assert.match(results(),/paid first/)
assert.match(html,/<button [^>]*data-act="example:5">Cinematic Visuals/)
await click('example:5')
assert.match(results(),/Best Visual Match/)
assert.match(results(),/Visual fit/)
assert.match(results(),/20 of 215,492/)
assert.match(results(),/Atmospheric fog/)
node('select').value='price'
node('select').onchange()
assert.match(results(),/game:2124490/)
assert.ok(results().indexOf('game:1693980')<results().indexOf('game:2124490'))
node('select').value='match'
node('select').onchange()
assert.ok(results().indexOf('game:1693980')>results().indexOf('game:2124490'))
await click('game:2124490')
assert.match(node('#panel').innerHTML,/Editorial evidence checked/)
assert.match(node('#panel').innerHTML,/app\/2124490\//)
await click('visualLike:2124490')
assert.match(results(),/Like SILENT HILL 2 visually/)
await click('example:2')
await click('resultPage:1')
assert.match(results(),/Page 2/)
await click('pickSolo')
assert.match(node('#panel').innerHTML,/store.steampowered.com\/app/)
assert.doesNotMatch(node('#panel').innerHTML,/Group cost/)
await click('home')
assert.equal(node('#dash').hidden,false)
assert.match(node('#dash').innerHTML,/Ready now/)
await click('browse')
assert.equal(node('#dash').hidden,true)
await click('ask')
assert.equal(document.activeElement,node('#crewQuestion'))
node('#crewQuestion').value='horror'
await node('#ask').onsubmit({preventDefault:noop})
assert.match(results(),/Local search/)
async function askSolo(q){
 node('#crewQuestion').value=q
 await node('#ask').onsubmit({preventDefault:noop})
 assert.match(results(),/Local search/)
 assert.doesNotMatch(results(),/Similarity search is unavailable/)
}
assert.match(html,/data-act="blendOpen"[^>]*>Genres</)
assert.match(html,/class="primary">Search</)
await askSolo('horrorr')
assert.match(results(),/Did you mean Horror/)
assert.doesNotMatch(results(),/24,929 matches/)
await click('suggestHorror')
assert.match(results(),/24,929 matches/)
await askSolo('find me games like silent hill visually under $20 no PvP')
assert.match(results(),/Visuals unknown/)
assert.match(results(),/Choose a reference game/)
await click('reference:0')
assert.match(results(),/Like SILENT HILL 2 visually/)
assert.match(results(),/No PvP · Under \$20 per copy/)
assert.match(results(),/Best Visual Match/)
await click('soloGame:1693980')
await click('visualLike:1693980')
assert.match(results(),/No PvP · Under \$20 per copy/)
await click('ask')
await askSolo('find me games like last of us')
assert.match(results(),/Which reference game/)
assert.doesNotMatch(results(),/0 matches/)
assert.match(results(),/The Last of Us™ Part I · AppID 1888930/)
assert.match(results(),/The Last of Us™ Part II Remastered · AppID 2531310/)
assert.doesNotMatch(results(),/class="mini pick"/)
await click('reference:0')
assert.match(results(),/shared ·/)
await askSolo('find me games like the last of us part 1')
assert.match(results(),/Like The Last of Us™ Part I · shared themes/)
await askSolo('like TLOU part 2')
assert.match(results(),/Like The Last of Us™ Part II Remastered · shared themes/)
await askSolo('show us games like TLOU under $15 no PvP')
await click('reference:1')
assert.match(results(),/No PvP · Under \$15 per copy/)
console.log('Standalone Ask resolved both Last of Us seeds, interactive disambiguation and retained limits')
console.log('Served assets and app.js synthetic DOM event checks passed')
const token=()=>randomBytes(32).toString('hex'),room=token(),a=token(),b=token()
async function api(act,who,data={}){
 const response=await fetch('/api/'+act,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:who,room,...data})})
 assert.ok(response.ok,act)
 return response.json()
}
const player=name=>({name,ids:[548430,413150],evidence:'mm'})
await api('create',a,{player:player('Host'),name:'Test'})
await api('join',b,{player:player('Guest')})
await api('vote',a,{kind:'vote',id:548430})
assert.equal((await api('vote',b,{kind:'vote',id:413150})).outcome.state,'tie')
const win=await api('vote',b,{kind:'vote',id:548430})
assert.equal(win.outcome.state,'winner')
assert.equal(win.outcome.leaders[0].points,6)
assert.deepEqual((await api('poll',a)).outcome,win.outcome)
await api('leave',a)
console.log('Two real loopback sessions created, joined, tied, voted, polled winner, closed')
