const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require(process.env.HOP_PLAYWRIGHT || 'playwright')
const basedir=path.resolve(__dirname,'../public'), pack=process.argv[2]
if(!pack)throw Error('Pass the path to the verified private FronkonGames tag pack.')
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'}
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'), name=url.pathname==='/'?'index.html':url.pathname.slice(1)
 if(name.startsWith('api/')){res.setHeader('Content-Type','application/json');res.end('{"steam":false,"gemini":false}');return}
 const f=path.resolve(basedir,name)
 if(!f.startsWith(basedir+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return}
 res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const url='http://127.0.0.1:'+server.address().port+'/'
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking']})
 try{
  const p=await browser.newPage()
  p.setDefaultTimeout(18000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await p.goto(url)
  const ask=async q=>{
   const i=p.locator('#question')
   await i.fill(q);await i.press('Enter')
   await p.locator('#reply .scroll').filter({hasText:q}).waitFor()
   const s=await p.locator('#resultCount').innerText()
   console.log(JSON.stringify({query:q,result:s}))
   return s
  }
  await ask('Souls-like')
  assert.match(await p.locator('#reply').innerText(),/not indexed/i)
  await p.locator('[data-act="blendOpen"]').click()
  await p.locator('#blend details summary').filter({hasText:'Import local tags'}).click()
  await p.locator('#localTags').setInputFiles(pack)
  const status=p.locator('#importStatus').filter({hasText:'78739 catalog rows'})
  await status.waitFor()
  assert.match(await status.innerText(),/0 complete, 78739 partial/)
  for(const q of ['include Souls-like','include Steam Story Rich','include Steam Cinematic']){
   const s=await ask(q)
   assert.doesNotMatch(s,/^0 matches/)
  }
  await ask('include Souls-like exclude Boss Rush')
  assert.match(await p.locator('#reply').innerText(),/unknown|unverified|partial/i)
  await ask('a great story like The Last of Us, but not horror')
  assert.ok(await p.locator('#reply .pick').count())
  await ask('something with the mood of Silent Hill but not horror')
  assert.ok(await p.locator('#reply .pick').count())
  await p.reload()
  await ask('Souls-like')
  assert.match(await p.locator('#reply').innerText(),/not indexed/i)
  assert.deepEqual(errors,[])
  console.log('PASS real pack import, selectable tags, partial exclusion, existing story queries, and reload reset')
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())

