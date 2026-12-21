import {spawn,spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {createServer} from 'node:net'
import {createServer as httpServer,request} from 'node:http'
import {createInterface} from 'node:readline'
import {devNull} from 'node:os'
import {setTimeout as delay} from 'node:timers/promises'

// Never pass ambient provider credentials to npm, Wrangler or the default browser.
for(const name of ['STEAM_API_KEY','GEMINI_API_KEY','GEMINI_TESTERS','HOP_SHARE_ASK'])delete process.env[name]
process.chdir(import.meta.dirname)
const win=process.platform==='win32'
const smoke=process.env.HOP_LOCAL_SMOKE==='1'
const port=smoke?18787:8787, inspector=smoke?19230:9230
const origin='http://localhost:'+port
const cli='node_modules/wrangler/wrangler-dist/cli.js'
const quiet={stdio:'ignore',windowsHide:true}
function fail(message){
 console.error(message)
 process.exit(1)
}
async function checkPort(port){
 const probe=createServer()
 try{
  await new Promise((ok,reject)=>probe.once('error',reject).listen(port,'127.0.0.1',ok))
 }catch{
  fail('Local port '+port+' is unavailable. Close the other Game Night window or the program using this port and try again.')
 }
 await new Promise(ok=>probe.close(ok))
}

// The original Worker and the in-progress Worker both serve these three routes.
async function ready(){
 const options={redirect:'error',signal:AbortSignal.timeout(2000)}
 try{
  const home=await fetch(origin,options)
  if(!home.ok||!(await home.text()).includes('<title>Hop On Da Game Bro</title>'))return false
  const catalog=await fetch(origin+'/games.bin',{...options,method:'HEAD'})
  if(!catalog.ok||catalog.headers.get('content-type')?.includes('text/html')||catalog.headers.get('content-length')==='0')return false
  const res=await fetch(origin+'/api/status',{...options,method:'POST',
   headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({token:'0'.repeat(64)})})
  const status=await res.json()
  return res.ok&&status.steam===false&&status.gemini===false
 }catch{return false}
}

if(!['package.json','package-lock.json','wrangler.jsonc','public/index.html','public/games.bin','worker.js'].every(x=>existsSync(x)))
 fail('Project files are missing. Extract the full project before launching.')
await checkPort(port)
await checkPort(inspector)
if(!existsSync(cli)){
 console.log('Installing the locked local tools from the npm cache.')
 const args=['ci','--offline','--no-audit','--no-fund']
 const install=win?spawnSync('cmd.exe',['/d','/c','npm.cmd',...args],quiet):spawnSync('npm',args,quiet)
 if(install.status!==0||!existsSync(cli))fail('Offline install failed. Check Node 24, the npm cache and folder write permissions.')
}
console.log('Starting Game Night on this PC...')
process.env.WRANGLER_SEND_METRICS='false'
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV='false'
process.env.CLOUDFLARE_INCLUDE_PROCESS_ENV='false'
// Keep the browser on one origin (including the existing self-only CSP).
// The Worker still owns all assets, account and room requests.
const probe=createServer()
await new Promise((ok,reject)=>probe.once('error',reject).listen(0,'127.0.0.1',ok))
const workerPort=probe.address().port
await new Promise(ok=>probe.close(ok))
const staged=smoke&&process.env.HOP_TEST_50K==='1'
let pilot,pilotPort
const python='semantic/.venv/m2/'+(win?'Scripts/python.exe':'bin/python')
if(!(smoke&&process.env.HOP_TEST_NO_PYTHON)&&existsSync(python)&&existsSync(staged?'semantic/staged-50k.lancedb':'semantic/pilot.lancedb')&&existsSync('semantic/.venv/models')){
 pilot=spawn(python,['-B','semantic/server.py'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 pilot.stdin.on('error',()=>{})
 createInterface({input:pilot.stdout}).on('line',line=>{
  const ready=/^READY (\d+)$/.exec(line)
  if(ready){
   pilotPort=Number(ready[1])
   console.log('Local hybrid search ready ('+(staged?'50,000':'10,000')+' games).')
  }
 })
 pilot.on('error',()=>{pilotPort=null;console.log('Local hybrid search unavailable.')})
 pilot.on('exit',()=>{pilotPort=null;console.log('Local hybrid search stopped.')})
}
const gateway=httpServer((req,res)=>{
 const host=req.headers.host
 const reject=code=>res.writeHead(code,{'Cache-Control':'no-store'}).end()
 if(host!=='localhost:'+port&&host!=='127.0.0.1:'+port)return reject(403)
 const semantic=req.url==='/api/semantic'
 if(semantic){
  if(req.method!=='POST'||req.headers.origin!=='http://'+host||
     req.headers['content-type']!=='application/json'||!(Number(req.headers['content-length'])<=4096))return reject(403)
  if(!pilotPort)return reject(503)
 }
 const upstream=request({hostname:'127.0.0.1',port:semantic?pilotPort:workerPort,
  path:semantic?'/search':req.url,method:req.method,
  headers:semantic?{'Content-Length':req.headers['content-length'],'Content-Type':'application/json'}:req.headers},
  response=>{
   res.writeHead(response.statusCode,semantic?{'Content-Type':'application/json','Cache-Control':'no-store'}:response.headers)
   response.on('error',()=>res.destroy()).pipe(res)
  })
 upstream.on('error',()=>res.headersSent?res.destroy():reject(503))
 if(semantic)upstream.setTimeout(4000,()=>upstream.destroy())
 req.pipe(upstream)
})
gateway.listen(port,'127.0.0.1')
// Explicit empty env file bypasses automatic .dev.vars loading. Never echo server output.
const server=spawn(process.execPath,[cli,'dev','--local','--ip','127.0.0.1','--port',String(workerPort),
 '--inspector-port',String(inspector),...(smoke?['--persist-to','.wrangler/rc-smoke']:[]),'--env-file',devNull],quiet)
let stopping=false
function stop(){
 if(stopping)return
 stopping=true
 gateway.close()
 gateway.closeAllConnections()
 pilot?.stdin.end()
 if(server.exitCode===null&&!server.signalCode)server.kill()
}
if(smoke&&process.send){
 process.on('message',message=>{if(message==='stop-pilot')pilot?.stdin.end()})
 process.on('disconnect',stop)
}
process.on('SIGINT',stop)
process.on('SIGTERM',stop)
server.on('error',()=>fail('Cannot start the local Worker. Check your Node 24 installation.'))
server.on('exit',()=>{
 if(!stopping)fail('Game Night stopped. Check ports 8787 and 9230 and run npm ci in the night folder to repair the local tools.')
})
const deadline=Date.now()+60000
while(!stopping){
 if(await ready()){
  if(stopping)break
  if(!pilotPort)console.log('Using local JS search. Hybrid pilot unavailable or still loading.')
  console.log('Game Night ready at '+origin+'/  Keep this window open. Press Ctrl+C to stop.')
  if(!smoke&&win&&spawnSync('cmd.exe',['/d','/c','start',origin+'/'],quiet).status!==0)
   console.log('Open the address above in your browser.')
  break
 }
 if(Date.now()>=deadline){
  console.error('Startup timed out. Check the catalog, local Worker and ports 8787 and 9230, then retry.')
  process.exitCode=1
  stop()
  break
 }
 await delay(350)
}
