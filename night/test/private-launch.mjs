// Run separately with port 8787 free. Only synthetic data and loopback requests.
import {randomBytes,createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {connections} from '../public/connections.js'

const random=()=>randomBytes(32).toString('hex')
const approved=random(),other=random(),steam=random(),gemini=random()
const tester=createHash('sha256').update('tester:'+approved).digest('hex')
const origin='http://localhost:8787'
function check(ok){if(!ok)throw Error('Private launch regression')}
function clean(text){check(![steam,gemini].some(v=>text.includes(v)))}
async function request(action,token){
 const res=await fetch(origin+'/api/'+action,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
  headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({token,question:'horror'})})
 const body=await res.text()
 clean(body)
 check(res.ok)
 return JSON.parse(body)
}
async function run(useSteam,useGemini,invalid=false){
 const env={...process.env,STEAM_API_KEY:useSteam?steam:'',GEMINI_API_KEY:useGemini?gemini:'',GEMINI_TESTERS:useGemini&&!invalid?tester:''}
 delete env.NODE_OPTIONS
 const child=spawn(process.execPath,['start-private.mjs'],{env,stdio:['ignore','pipe','pipe']})
 const ended=once(child,'close')
 let log=''
 for(const pipe of [child.stdout,child.stderr])pipe.on('data',c=>log+=c)
 try{
  for(let i=0;i<250&&child.exitCode===null&&!log.includes('Private local server ready');i++)await delay(100)
  if(invalid||!useSteam&&!useGemini){check(child.exitCode===1);return}
  check(log.includes('Private local server ready'))
  const status=await request('status',approved)
  check(status.steam===useSteam&&status.gemini===useGemini)
  const alternate=await request('status',other)
  check(alternate.gemini===false)
  for(const snapshot of [status,alternate]){
   const cards=connections(snapshot)
   clean(cards)
   const labels=[...cards.matchAll(/class="state">([^<]*)/g)].map(m=>m[1])
   check(labels.length===2&&labels[0]===(snapshot.gemini?'Configured · unverified':'Off for this browser'))
   check(labels[1]===(useSteam?'Configured · unverified':'Off'))
  }
  // No approved Ask request and no Steam import. Never contact a provider.
  check((await request('ask',other)).reason==='local')
  for(const path of ['/','/app.js','/connections.js','/api/health','/private-launch.ps1','/start-private.mjs']){
   const res=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(5000)})
   const data=await res.text()
   clean(data)
   if(path.includes('private'))check(!data.includes('Protect-Record')&&!data.includes('process.env'))
   else check(res.ok)
  }
 }finally{
  if(child.exitCode===null)child.kill('SIGTERM')
  await ended
  clean(log)
 }
}
try{
 const cmd=readFileSync(join(import.meta.dirname,'../Start-Private.cmd'),'utf8')
 check(cmd.includes('private-launch.ps1')&&!cmd.includes('Read-Host'))
 await run(false,false)
 await run(true,true,true)
 await run(true,false)
 await run(false,true)
 await run(true,true)
 console.log('Synthetic session checks passed. Steam only, Gemini only, both, missing inputs, tester gate, output and response isolation.')
}catch{
 console.error('Synthetic private backend check failed. Verify Node 24, local dependencies and a free port 8787.')
 process.exitCode=1
}
