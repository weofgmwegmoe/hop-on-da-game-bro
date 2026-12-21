import test from 'node:test'
import assert from 'node:assert/strict'
import {tagIndex} from '../public/tag-index.js'
import {search,aliases} from '../public/search.js'
const tags=['Multiplayer','Online Co-Op','Co-op','Local Co-Op','Local Multiplayer','Massively Multiplayer','Free to Play','Horror']
const games=new Map([1,2,3,4,5].map(id=>[id,[id,'Fixture '+id,id===3?2500:100,id===5?0:128]]))
const data={version:1,source:'Synthetic only',revision:'v1',
 terms:[{kind:'genre',id:1,label:'Café'},...Array.from({length:80},(_,i)=>({kind:'tag',id:i+1,label:i?'Label '+(i+1):'Café'}))],
 apps:[{appId:1,genre:[1],tag:[1,80,80],completeKinds:['tag']},{appId:2,tag:[1]},{appId:3,genre:[1],tag:[80],completeKinds:['tag']},{appId:4,genre:[1],tag:[80]}]}
const index=tagIndex(games,tags,aliases,data)
const filter=(key,negative=false)=>index.terms.find(t=>t.key===key).filter(negative)
const run=(q,...selected)=>search(q,{games,tags,selected,scope:'catalog',crew:[],browse:true}).picks.map(m=>m.id)
test('typed IDs, Unicode, distinct assignments and more than 32 labels',()=>{
 assert.equal(index.terms.length,89)
 assert.equal(index.assignments,12)
 assert.equal(index.covered,4)
 assert.equal(index.find('  ＣＡＦＥ\u0301 ').length,2)
 assert.equal(index.find('community   Café').length,1)
 assert.deepEqual(run('',filter('genre:1'),filter('tag:1')),[1])
 assert.deepEqual(run('',filter('tag:80')),[1,3,4])
 assert.deepEqual(run('horror under $15',filter('tag:80')),[1,4])
 assert.deepEqual(run('Fixture 2',filter('tag:80')),[])
})
test('exclusion requires complete source coverage and ignores unclassified games',()=>{
 assert.deepEqual(run('',filter('tag:1',true)),[3])
 assert.deepEqual(run('',filter('genre:1',true)),[])
 assert.deepEqual(run('',filter('bit:7',true)),[])
 assert.deepEqual(run('no horror'),[])
})
test('invalid assignments cannot create false negative evidence',()=>{
 assert.throws(()=>tagIndex(games,tags,aliases,{...data,apps:[{appId:1,tag:[81]}]}))
 assert.throws(()=>tagIndex(games,tags,aliases,{...data,terms:[...data.terms,{kind:'tag',id:99,label:' CAFÉ '}]}))
 assert.equal(tagIndex(games,tags,aliases).terms.length,8)
})
