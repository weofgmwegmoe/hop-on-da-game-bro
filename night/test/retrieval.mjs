import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {verifiedFit} from '../public/match.js'
import {contentAllowed} from '../public/content-policy.js'
import {parseLocal} from '../public/search.js'

const {queries}=JSON.parse(readFileSync(new URL('experience.json',import.meta.url)))
const keywords=['zombie','vampire','dinosaur','pirate','cooking','detective','platform']
const vague=[
 'something that makes me forget what time it is',
 'rainy sunday afternoon vibes',
 'me and the boys screaming in a dark hallway',
 'sad but somehow makes me feel better',
 'turn my brain off and click things',
 'feels like exploring an abandoned mall at 2am',
 'a game that hits like a movie with tough choices',
 'give me goosebumps without cheap jumpscares'
]
const discount=i=>1/Math.log2(i+2)
export async function benchmark(page,games,tags,labels,descriptions){
 assert.equal(queries.length,30)
 await page.waitForFunction(()=>document.querySelector('#descriptionStatus').textContent.includes('local summaries'))
 const records=[],probes=[]
 let response
 page.on('response',r=>{if(r.url().endsWith('/api/semantic'))response=r})
 let violations=0,live=0
 async function run(query){
  response=null
  const close=page.locator('#reply [data-act="hide"]')
  if(await close.isVisible())await close.click()
  const ms=await page.evaluate(q=>new Promise(resolve=>{
   const reply=document.querySelector('#reply')
   document.querySelector('#question').value=q
   const observer=new MutationObserver(()=>{
    if(!reply.hidden&&reply.querySelector('#resultCount')){
     observer.disconnect()
     resolve(performance.now()-start)
    }
   })
   observer.observe(reply,{childList:true,attributes:true})
   const start=performance.now()
   document.querySelector('#catalogForm').requestSubmit()
  }),query)
  const status=await page.locator('#reply p.sm').first().innerText()
  if(status.includes(process.env.HOP_TEST_50K==='1'?'50,000-game pilot':'10,000-game pilot'))live++
  if(!process.env.HOP_TEST_NO_PYTHON)assert.ok(!status.includes('Hybrid unavailable'),query)
  const read=()=>page.locator('#reply .pick').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.act.split(':')[1])))
  const ids=await read()
  const next=page.locator('#reply [data-act="resultPage:1"]').first()
  if(await next.isVisible()){await next.click();ids.push(...await read())}
  assert.equal(ids.length,new Set(ids).size)
  const {budget}=parseLocal(query)
  for(const id of ids){
   const [,title,price,flags]=games.get(id)
   const names=(tags.get(id)||[]).map(i=>labels[i])
   if(!contentAllowed(title,names)||
     budget!==null&&(price===null||price>=budget||!price&&!(flags&64))||
     /three friends/i.test(query)&&!verifiedFit(id,4)||
     /without killing/i.test(query)&&/\bkillings?\b/i.test([title,...names,descriptions[id]].join(' '))){
    console.error('Violation',query,title);violations++
   }
  }
  return {ids,ms}
 }
 const rows=[]
 for(const {query,relevant} of queries){
  const {ids,ms}=await run(query)
  if(process.env.HOP_REPORT)records.push({query,ids,ms,payload:response?.request().postDataJSON(),
   service:response?.ok()?(await response.json()).ids:[]})
  if(!ids.length)console.log('Empty',query)
  const hits=ids.flatMap((id,i)=>relevant.includes(id)?[i]:[])
  const dcg=hits.filter(i=>i<10).reduce((s,i)=>s+discount(i),0)
  rows.push({ms,empty:+!ids.length,recall:hits.length/relevant.length,
   ndcg:dcg/relevant.slice(0,10).reduce((s,_,i)=>s+discount(i),0)})
 }
 const mean=key=>rows.reduce((s,r)=>s+r[key],0)/rows.length
 const p95=rows.map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(.95*rows.length)-1]
 console.log(process.env.HOP_TEST_RANK||'default',{recall:mean('recall'),ndcg:mean('ndcg'),zero:mean('empty'),mean:mean('ms'),p95,violations,live})
 assert.equal(!!live,!process.env.HOP_TEST_NO_PYTHON)
 if(process.env.HOP_REPORT||!process.env.HOP_TEST_RANK)for(const q of [...keywords,...vague]){
  const {ids}=await run(q)
  const top=ids.slice(0,5).map(id=>games.get(id)[1])
  console.log(q,JSON.stringify(top))
  if(keywords.includes(q))probes.push(ids.slice(0,5))
  if(q.includes('without cheap'))for(const id of ids)
   assert.doesNotMatch([games.get(id)[1],...(tags.get(id)||[]).map(k=>labels[k]),descriptions[id]].join(' '),/jump[ -]?scare/i)
  if(keywords.includes(q))assert.ok(ids.length>=5,q)
 }
 assert.equal(violations,0)
 if(process.env.HOP_REPORT)writeFileSync(process.env.HOP_REPORT,JSON.stringify({records,probes,p95}))
}
