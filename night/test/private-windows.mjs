import {cpSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {createServer} from 'node:net'
import {createHash} from 'node:crypto'

// Run from night after npm ci. Never invoke the real credential selectors.
assert.equal(process.platform,'win32')
const probe=createServer()
await new Promise((ok,fail)=>probe.once('error',fail).listen(0,'127.0.0.1',ok))
const port=probe.address().port
await new Promise(ok=>probe.close(ok))
const dir=mkdtempSync(resolve('private smoke-'))
const read=name=>readFileSync(name,'utf8')
const write=(name,s)=>writeFileSync(join(dir,name),s)
try{
 for(const f of ['Start-Private.cmd','worker.js','logic.js','gemini.js','wrangler.jsonc','public'])cpSync(f,join(dir,f),{recursive:true})
 // Resolve installed dependencies from parent without linking any runtime state.
 const tester=createHash('sha256').update('tester:'+'0'.repeat(64)).digest('hex')
 const ps=read('private-launch.ps1')
 assert.ok(ps.includes('function Start-PrivateBackend {'))
 const backend=ps.slice(ps.indexOf('function Start-PrivateBackend {')).replace('node_modules\\miniflare','..\\node_modules\\miniflare')
 assert.doesNotMatch(backend,/Get-PrivateFolder|Read-Record|Save-Record|LocalApplicationData/)
 write('private-launch.ps1',[
  "$ErrorActionPreference='Stop'",
  "if ($PSVersionTable.PSVersion.ToString() -notlike '5.1.*') {exit 2}",
  "Write-Host ('Policy: '+$env:PSExecutionPolicyPreference)",
  "function Select-Provider($name) { return @{key='dummy-only';tester='"+tester+"'} }",
  "function Confirm-RoomSharing { return $false }",backend].join('\r\n'))
 const js=read('start-private.mjs').replaceAll('8787',String(port))
 assert.ok(js.includes('const res=await fetch('))
 write('start-private.mjs',js.replace('if(!res.ok||','if(!(await res.clone().json()).gemini||!res.ok||')
  .replace(/(\s*console\.log\('Private local server ready[^\n]+)/,'$1\n await stop()\n'))
 const run=spawnSync('cmd.exe',['/d','/c','Start-Private.cmd'],{cwd:dir,input:'\r\n',encoding:'utf8',timeout:45000,windowsHide:true})
 console.log(run.stdout,run.stderr)
 assert.equal(run.status,0)
 assert.match(run.stdout,/Policy: RemoteSigned/)
 assert.ok(run.stdout.includes('Private local server ready. Open http://localhost:'+port+'/'))
 assert.ok(!run.stdout.includes('dummy-only'))
}finally{rmSync(dir,{recursive:true,force:true})}
