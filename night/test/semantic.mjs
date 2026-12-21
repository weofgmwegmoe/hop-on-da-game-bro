// Exercise the real same-origin gateway, Worker, Chrome and cached pilot.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {modes,verifiedFit} from '../public/match.js'
import {supportsCoop} from '../public/catalog.js'

const {chromium}=createRequire(import.meta.url)('playwright')
const read=file=>JSON.parse(gunzipSync(readFileSync(new URL('../public/'+file,import.meta.url))))
const games=new Map(read('games.bin').rows.map(row=>[row[0],row]))
const {rows,labels}=read('discovery.bin')
const tags=new Map(rows.map(([id,keys])=>[id,keys]))
const descriptions=read('descriptions.bin').items
const pilotSize=process.env.HOP_TEST_50K==='1'?50000:10000
const origin='http://localhost:18787'
const launcher=fork(new URL('../start-local.mjs',import.meta.url),[],{
 env:{...process.env,HOP_LOCAL_SMOKE:'1'},silent:true,windowsHide:true})
let log='',browser
launcher.stdout.on('data',data=>{log+=data})
launcher.stderr.on('data',data=>{log+=data})
async function waitFor(text){
 const deadline=Date.now()+90000
 while(!log.includes(text)){
  if(launcher.exitCode!==null||Date.now()>deadline||log.includes('search stopped')&&!text.includes('stopped'))
   throw Error('Waiting for '+text+'\n'+log)
  await delay(100)
 }
}
try{
 await waitFor('Game Night ready')
 if(!process.env.HOP_TEST_NO_PYTHON)await waitFor('Local hybrid search ready')
 browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'})
 const page=await browser.newPage({locale:'en-US',serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
 await page.goto(origin)
 await page.waitForSelector('body[data-catalog=ready]')
 assert.equal(await page.isChecked('#remoteArt'),false)
 const readPage=()=>page.locator('#reply .pick').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.act.split(':')[1])))
 const sort=page.locator('#reply .reviewSort')
 let hybridSeen=false
 async function ask(query,online=true){
  const close=page.locator('#reply [data-act="hide"]')
  if(await close.isVisible())await close.click()
  await page.fill('#question',query)
  const [res]=await Promise.all([page.waitForResponse(origin+'/api/semantic'),page.press('#question','Enter')])
  await page.waitForSelector('#reply #resultCount')
  const status=await page.locator('#reply p.sm').first().innerText()
  assert.equal(res.status(),online?200:503,status)
  const ids=await readPage()
  assert.ok(ids.length,await page.innerText('#reply'))
  if(online){
   const body=await res.json()
   assert.equal(body.size,pilotSize)
   const mode=body.vector&&body.lexical?'hybrid':body.vector?'vector':'lexical'
   assert.ok(status.includes('Local '+mode+' ranking')&&status.includes(pilotSize.toLocaleString('en-US')+'-game pilot'),status)
   if(mode==='hybrid')hybridSeen=true
   const promoted=ids.filter(id=>body.ids.includes(id))
   assert.ok(promoted.length)
   assert.deepEqual(ids.slice(0,promoted.length),body.ids.filter(id=>ids.includes(id)))
  }else assert.match(status,/Local search · Hybrid unavailable/)
  console.log(query,'→',status,ids.slice(0,3).map(id=>games.get(id)[1]))
  return ids
 }
 if(process.argv.includes('--benchmark')){
  const {benchmark}=await import('./retrieval.mjs')
  await benchmark(page,games,tags,labels,descriptions)
 }else if(process.env.HOP_TEST_NO_PYTHON){
  await ask('zombie',false)
 }else{
 // Stall a single gateway request beyond the browser deadline, then retry.
 await page.route('**/api/semantic',async route=>{
  await delay(3800)
  await route.abort().catch(()=>{})
 },{times:1})
 await page.fill('#question','zombie')
 await page.press('#question','Enter')
 await page.waitForSelector('#reply #resultCount')
 assert.match(await page.innerText('#reply'),/Hybrid unavailable/)
 const recovered=await ask('zombie')
 const seeded=recovered.slice(0,2)
 const restricted=await browser.newPage()
 await restricted.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
 await restricted.addInitScript(ids=>{
  localStorage.setItem('hop:identity',JSON.stringify({token:'0'.repeat(64),account:false,groups:[],
   me:{name:'Local test',mine:true,complete:false,ids}}))
 },seeded)
 await restricted.goto(origin)
 await restricted.waitForSelector('body[data-catalog=ready]')
 await restricted.check('#onlySaved')
 await restricted.fill('#question','zombie')
 await restricted.press('#question','Enter')
 await restricted.waitForSelector('#reply #resultCount')
 assert.ok((await restricted.innerText('#reply')).includes(pilotSize.toLocaleString('en-US')+'-game pilot'))
 assert.deepEqual(new Set(await restricted.locator('#reply .pick').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.act.split(':')[1])))),new Set(seeded))
 await restricted.close()
 assert.ok(recovered.every(id=>tags.get(id)?.some(k=>labels[k]==='Zombies')))
 assert.equal(await page.isChecked('#includeAdult'),false)
 await page.fill('#question','Sexual Content')
 await page.press('#question','Enter')
 assert.deepEqual(await readPage(),[])
 await page.check('#includeAdult')
 const opted=await readPage()
 assert.ok(opted.length&&opted.every(id=>tags.get(id)?.some(k=>labels[k]==='Sexual Content')))
 await page.uncheck('#includeAdult')
 assert.deepEqual(await readPage(),[])
 const ranked=await ask('I want to build a sprawling automated factory')
 assert.ok(ranked.length>=2)
 await sort.selectOption('name')
 const names=(await readPage()).map(id=>games.get(id)[1])
 assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'en')))
 await sort.selectOption('match')
 assert.deepEqual(await readPage(),ranked)
 const prompt='horror under $30 without cheap jumpscares'
 function check(ids){
  assert.ok(ids.length)
  for(const id of ids){
   const [,title,price,flags]=games.get(id)
   assert.ok(price!==null&&price<3000&&(price>0||flags&64),title)
   const names=(tags.get(id)||[]).map(k=>labels[k])
   assert.doesNotMatch([title,...names,descriptions[id]].join(' '),/jump[ -]?scare|VEGAS Movie Studio/i)
   assert.ok(!names.some(t=>/^(?:NSFW|Adult|Nudity|Sexual Content|Hentai|Software|Utilities|Video Production)$/i.test(t)),title)
  }
 }
 const horror=await ask(prompt)
 check(horror)
 await sort.selectOption('price')
 const cheap=await readPage()
 check(cheap)
 assert.notDeepEqual(cheap,horror)
 const prices=cheap.map(id=>games.get(id)[2])
 assert.deepEqual(prices,[...prices].sort((a,b)=>a-b))
 await sort.selectOption('match')
 assert.deepEqual(await readPage(),horror)
 for(const id of await ask('co-op for 4 players under $60')){
  const [,title,price,flags]=games.get(id)
  assert.ok(verifiedFit(id,4)&&supportsCoop({id,flags,mode:modes[id]})&&price!==null&&price<6000,title)
 }
 assert.ok(hybridSeen,'Expected a real combined lexical and vector search')
 launcher.send('stop-pilot')
 await waitFor('Local hybrid search stopped')
 check(await ask(prompt,false))
 await ask('zombie',false)
 console.log('PASS: live pilot ranking, explicit sorts, hard filters and stopped-service fallback')
 }
 assert.deepEqual(errors,[])
}finally{
 if(launcher.connected)launcher.disconnect()
 await browser?.close()
 if(launcher.exitCode===null&&launcher.signalCode===null)await once(launcher,'exit')
}
