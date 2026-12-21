// One backend process, no CLI secrets, npm, browser subprocess or dotenv loader.
import {readFileSync} from 'node:fs'
import {createServer} from 'node:net'

process.chdir(import.meta.dirname)
const host='127.0.0.1',port=8787
const bindings={}
for(const name of ['STEAM_API_KEY','GEMINI_API_KEY','GEMINI_TESTERS','HOP_SHARE_ASK']){
 const value=process.env[name]?.trim()
 delete process.env[name]
 if(value)bindings[name]=value
}
function fail(message){
 console.error(message)
 process.exit(1)
}
if(process.versions.node.split('.')[0]!=='24')fail('Use Node.js 24 for private mode.')
if(!bindings.STEAM_API_KEY&&!bindings.GEMINI_API_KEY)fail('Choose a provider or use Start-Local.cmd for keyless play.')
if(!!bindings.GEMINI_API_KEY!==!!bindings.GEMINI_TESTERS||
   (bindings.GEMINI_TESTERS&&!/^[a-f0-9]{64}$/.test(bindings.GEMINI_TESTERS)))
 fail('For Gemini, enter both a valid tester ID and a key, or leave both blank.')
if([bindings.STEAM_API_KEY,bindings.GEMINI_API_KEY].some(v=>v&&!/^[!-~]{1,512}$/.test(v)))
 fail('Invalid private input. Check for whitespace or unexpected characters.')

let server
async function stop(){
 try{await server?.dispose()}catch{process.exitCode=1}
}
try{
 const probe=createServer()
 await new Promise((ok,reject)=>probe.once('error',reject).listen(port,host,ok))
 await new Promise(ok=>probe.close(ok))
}catch{fail('Port 8787 is unavailable. Stop the other local server first.')}

try{
 // Load the same locked runtime and Worker modules as the local app.
 const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=await import('miniflare')
 const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
 const paths=[
  'worker.js','logic.js','gemini.js',
  'public/content-policy.js','public/catalog.js','public/limits.js','public/lists.js','public/match.js','public/data/modes.js',
  'public/review-data.js','public/title-index.js','public/search.js','public/visuals.js','public/voting.js'
 ]
 const entry=`import worker,{Night} from './worker.js'
 export {Night}
 export default {fetch(request,env,ctx){
  const {host}=new URL(request.url)
  if(host!=='localhost:8787'&&host!=='127.0.0.1:8787')return new Response(null,{status:403})
  return worker.fetch(request,env,ctx)
 }}`
 server=new Miniflare(convertV4MiniflareOptions({
  host,port,name:config.name,compatibilityDate:config.compatibility_date,
  modules:[{type:'ESModule',path:'private-entry.js',contents:entry},
   // Miniflare's explicit module list accepts JS, not JSON modules.
   {type:'ESModule',path:'public/catalog-data.json',
    contents:'export default '+JSON.stringify(JSON.parse(readFileSync('public/catalog-data.json','utf8')))},
   ...paths.map(path=>({type:'ESModule',path,
    contents:readFileSync(path,'utf8').replace("from './catalog-data.json' with {type:'json'}","from './catalog-data.json'")}))],
  bindings,assets:{directory:'./public',binding:'ASSETS',routerConfig:{has_user_worker:true}},
  durableObjects:{NIGHTS:{className:'Night',useSQLite:true}},
  resourcePersistencePath:'.wrangler/state/v3',cf:false,telemetry:{enabled:false},
  unsafeLocalExplorer:false,logRequests:false,log:new Log(LogLevel.NONE)
 }))
 const url=await server.ready
 if(url.hostname!==host||Number(url.port)!==port)throw Error()
 const res=await fetch('http://localhost:8787/api/status',{method:'POST',redirect:'error',
  signal:AbortSignal.timeout(5000),headers:{Origin:'http://localhost:8787','Content-Type':'application/json'},
  body:JSON.stringify({token:'0'.repeat(64)})})
 if(!res.ok||(await res.json()).steam!==!!bindings.STEAM_API_KEY)throw Error()
 process.once('SIGINT',stop)
 process.once('SIGTERM',stop)
 console.log('Steam Profile '+(bindings.STEAM_API_KEY?'configured':'off')+' | Gemini '+(bindings.GEMINI_API_KEY?(bindings.HOP_SHARE_ASK==='rooms'?'host room sharing on':'configured for approved tester only'):'off')+'. No provider authentication tested.')
 console.log('Private local server ready. Open http://localhost:8787/ on this PC. Press Ctrl+C to stop.')
}catch{
 await stop()
 fail('Private startup failed. Check the local tools and port 8787. No provider check was made.')
}
