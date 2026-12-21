import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {connections,capabilities} from '../public/connections.js'

const id=randomBytes(32).toString('hex')
const status={steam:false,gemini:false,tester:id}
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
test('Connections gives two optional routes and keyless alternatives without an editable field',()=>{
 const html=connections(status)
 assert.ok(html.includes('No keys required')&&html.includes('Pick Manually')&&html.includes('Installed Games'))
 assert.equal(html.match(/<section>/g).length,2)
 assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['https://aistudio.google.com/apikey','https://steamcommunity.com/dev/apikey'])
 assert.ok(html.includes('Copy browser ID')&&html.includes(id))
 const inputs=html.match(/<(?:input|textarea|form)\b[^>]*>/g)
 assert.ok(inputs.length===1&&inputs[0].includes('readonly'))
 assert.ok(!html.includes('contenteditable'))
 assert.ok(read('public/index.html').includes('data-act="connections"'))
})
test('room, offline, malformed and unavailable statuses never display browser approval data',()=>{
 for(const [response,options,label] of [
  [{...status,gemini:true},{room:true},'Configured · unverified'],
  [status,{room:true},'Off for this room'],
  [{...status,steam:true},{disk:true},'Off · offline edition'],
  [null,{},'Status unavailable'],
  [{...status,steam:'yes'},{},'Status unavailable']
 ]){
  const html=connections(response,options)
  assert.ok(html.includes(label)&&!html.includes(id)&&!html.includes('<input'))
  if(options.room)assert.ok(!html.includes('tester ID'))
 }
 const marker=randomBytes(16).toString('hex')
 const injected={...status,extra:marker,tester:'"><img src=x>'+marker}
 assert.deepEqual(capabilities(injected),{steam:false,gemini:false})
 assert.ok(!connections(injected).includes(marker))
})
test('Windows guide follows masked launcher order, saving, sharing and removal',()=>{
 const host=read('private-launch.ps1'),guide=connections(status)
 assert.ok(host.indexOf("Select-Provider 'Steam'")<host.indexOf("Select-Provider 'Gemini'"))
 assert.ok(host.includes('Read-Host $label -AsSecureString'))
 for(const step of ['Approved tester ID','Remember or replace','Share Gemini']){
  assert.ok(host.includes(step)&&guide.includes(step))
 }
 assert.match(host,/S use saved, F forget, N skip/)
 assert.match(guide,/S to load, N to skip, Enter then Y after new input to replace, or F then Y to forget/)
 assert.ok(guide.includes('Start-Local.cmd ignores saved keys'))
 assert.ok(guide.includes('Private local server ready')&&read('start-private.mjs').includes('Private local server ready'))
 assert.ok(read('Start-Private.cmd').includes('private-launch.ps1'))
})
