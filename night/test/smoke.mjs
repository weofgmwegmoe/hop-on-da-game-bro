import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
const origin='http://localhost:'+(process.env.HOP_LOCAL_SMOKE==='1'?18787:8787)
let step='local page'
async function get(path,options={}){
 const r=await fetch(origin+path,{...options,redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error()
 return r
}
try{
 const home=await (await get('/')).text()
 if(!home.includes('id="catalogForm"')||!home.includes('id="assistantView"'))throw Error()
 step='catalog'
 const catalog=Buffer.from(await (await get('/games.bin')).arrayBuffer())
 if(!catalog.equals(await readFile(new URL('../public/games.bin',import.meta.url))))throw Error()
 const {rows}=JSON.parse(gunzipSync(catalog))
 if(!rows.length)throw Error()
 step='health'
 if((await (await get('/api/health')).json()).status!=='ok')throw Error()
 step='keyless status'
 const status=await (await get('/api/status',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({token:'0'.repeat(64)})})).json()
 if(status.steam!==false||status.gemini!==false)throw Error()
 step='keyless Ask fallback'
 const local=await get('/api/ask',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({token:'0'.repeat(64),question:'horror',consent:true})})
 if((await local.json()).reason!=='local')throw Error()
 if(process.env.HOP_LOCAL_SMOKE==='1'){
  step='room tie-break'
  const room=crypto.randomUUID().replaceAll('-','').repeat(2)
  const call=async(action,user,data={})=>(await get('/api/'+action,{method:'POST',
   headers:{Origin:origin,'Content-Type':'application/json'},
   body:JSON.stringify({token:user.repeat(64),room,...data})})).json()
  const player=name=>({name,ids:[620,548430],evidence:'ss'})
  await call('create','a',{name:'Fixture',player:player('A')})
  await call('join','b',{player:player('B')})
  await call('vote','a',{id:620})
  const tie=await call('vote','b',{id:548430})
  if(tie.outcome.state!=='tie')throw Error()
  await call('resolve','a',{id:620,revision:tie.revision})
  const result=await call('poll','b')
  if(!result.outcome.hostChoice||result.outcome.leaders[0].id!==620)throw Error()
  await call('leave','a')
 }
 console.log('Keyless Game Night passed. Catalog matches the extracted file ('+rows.length+' games).')
}catch{
 console.error('Check failed at '+step+'. Run Start-Local.cmd from this copy and wait for Game Night ready.')
 process.exitCode=1
}
