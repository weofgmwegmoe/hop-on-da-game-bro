import test from 'node:test'
import assert from 'node:assert/strict'
import {steam} from '../logic.js'
import {installedIds} from '../public/lists.js'

test('empty and absent Steam data use the same neutral response',async()=>{
 for(const response of [{},{game_count:0,games:[]}]){
  const result=await steam('76561190000000001','fixture',async()=>Response.json({response}))
  assert.equal(result.status,422)
  const body=await result.json()
  assert.match(body.error,/could not confirm a library/)
  assert.doesNotMatch(body.error,/private|zero|empty/i)
  assert.equal(body.ids,undefined)
 }
})
test('manifest filenames only, multiple folders and duplicate IDs',()=>{
 assert.deepEqual(installedIds(['not.acf','appmanifest_0.acf','appmanifest_620.acf','appmanifest_620.ACF','appmanifest_550.acf'].map(name=>({name,get text(){throw Error()}}))),[620,550])
})
