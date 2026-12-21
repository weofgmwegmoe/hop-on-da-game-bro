import test from 'node:test'
import assert from 'node:assert/strict'
import {paidFirst} from '../public/price-sort.js'
test('paid ascending across the pool, free then unknown, stable ties',()=>{
 const rows=[null,0,299,49,299,undefined].map((cost,id)=>({cost,id}))
 assert.deepEqual(rows.sort(paidFirst).map(x=>x.id),[3,2,4,1,0,5])
})
