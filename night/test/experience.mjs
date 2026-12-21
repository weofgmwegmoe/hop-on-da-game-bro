// node test/experience.mjs with Playwright available locally or via NODE_PATH.
// Uses an isolated browser and intercepted static files. No server or external requests.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const read=name=>readFileSync(new URL(name,import.meta.url))
const fixture=JSON.parse(read('./experience.json'))
const ids=new Set(JSON.parse(gunzipSync(read('../public/games.bin'))).rows.map(g=>g[0]))
assert.equal(fixture.queries.length,30)
assert.equal(new Set(fixture.queries.map(q=>q.query)).size,30)
for(const {query,relevant} of fixture.queries){
 assert.ok(query.trim()&&relevant.length&&new Set(relevant).size===relevant.length)
 assert.ok(relevant.every(id=>ids.has(id)),query)
}

const discount=i=>1/Math.log2(i+2)
function score(ranked,relevant){
 const hits=ranked.flatMap((id,i)=>relevant.includes(id)?[i]:[])
 const ideal=relevant.slice(0,10).reduce((s,_,i)=>s+discount(i),0)
 return {recall:hits.length/relevant.length,
  ndcg:hits.filter(i=>i<10).reduce((s,i)=>s+discount(i),0)/ideal}
}
assert.deepEqual(score([1,2],[1,2]),{recall:1,ndcg:1})
assert.deepEqual(score([2,3],[1]),{recall:0,ndcg:0})
assert.deepEqual(score([...Array(10).fill(0),1],[1]),{recall:1,ndcg:0})

const origin='http://localhost'
const browser=await chromium.launch(process.env.CHROMIUM_PATH?
 {executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'})
try{
 const page=await browser.newPage({locale:'en-US',serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin!==origin)return route.abort()
  if(url.pathname==='/api/status')return route.fulfill({json:{steam:false,gemini:false}})
  const file=url.pathname.slice(1)||'index.html'
  // Optional prose is display-only. Keep the same inputs on fresh clones.
  if(file==='descriptions.bin'||!/^(?:data\/)?[\w.-]+\.(js|html|css|bin|json)$/.test(file))return route.fulfill({status:404})
  const body=read('../public/'+file)
  return route.fulfill({body,contentType:({'js':'text/javascript','css':'text/css','html':'text/html',
   'json':'application/json'})[file.split('.').pop()]||'application/octet-stream'})
 })
 await page.goto(origin)
 await page.waitForSelector('body[data-catalog=ready]')
 assert.match(await page.innerText('#coverage'),/FronkonGames/)
 assert.equal(await page.isChecked('#remoteArt'),false)
 const results=[]
 let checkedShuffle=false
 for(const {query,relevant} of fixture.queries){
  // Clear the previous answer to prevent follow-up interpretation across cases.
  const close=page.locator('#reply [data-act="hide"]')
  if(await close.isVisible())await close.click()
  await page.fill('#question',query)
  await page.press('#question','Enter')
  await page.waitForSelector('#reply #resultCount')
  const count=await page.innerText('#resultCount')
  const total=Number(count.match(/^(?:0 verified · Unknown · )?([\d,]+) (?:match(?:es)?|alternatives)\b/)?.[1].replaceAll(',',''))
  assert.ok(Number.isInteger(total),count)
  const picks=page.locator('#reply .pick')
  const readPage=()=>picks.evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.act.split(':')[1])))
  const ranked=await readPage()
  const sort=await page.locator('#reply select.reviewSort').evaluateAll(nodes=>nodes[0]?.value)
  if(total>10){
   await page.locator('#reply [data-act="resultPage:1"]').first().click()
   ranked.push(...await readPage())
  }
  assert.equal(ranked.length,Math.min(20,total),query)
  assert.equal(new Set(ranked).size,ranked.length,query)
  assert.ok(ranked.every(id=>ids.has(id)),query)
  assert.deepEqual(errors,[])
  const reason=total?undefined:(await page.locator('#reply p').allTextContents()).at(-1)
  const row={query,total,sort,ranked,reason,...score(ranked,relevant)}
  if(!checkedShuffle&&total>1&&sort==='match'){
   await page.click('#reply [data-act="mixResults"]')
   const control=page.locator('#reply select.reviewSort')
   assert.equal(await control.inputValue(),'shuffled')
   await control.selectOption('match')
   assert.deepEqual(await readPage(),ranked.slice(0,10))
   checkedShuffle=true
  }
  results.push(row)
  console.log(JSON.stringify(row))
 }
 assert.ok(checkedShuffle,'Expected a sortable search result')
 const mean=k=>results.reduce((s,r)=>s+r[k],0)/results.length
 console.log(JSON.stringify({version:fixture.version,queries:results.length,empty:results.filter(r=>!r.total).length,
  withHit:results.filter(r=>r.recall>0).length,'Recall@20':mean('recall'),'NDCG@10':mean('ndcg')}))
}finally{await browser.close()}
