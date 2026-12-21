import test from 'node:test'
import assert from 'node:assert/strict'
import {bestReviewed,normalizeReview,reviewFor} from '../public/match.js'

const at='2026-01-01T00:00:00.000Z'
const fixture=(id,p,n)=>normalizeReview(id,{total_positive:p,total_negative:n,total_reviews:p+n,author:'discard'},at)
test('sufficient reviews precede tiny samples while unknowns stay stable',()=>{
 const records=new Map([[1,fixture(1,2,0)],[2,fixture(2,9600,400)],[3,fixture(3,960,40)]])
 const items=[9,1,3,8,2].map(id=>({id}))
 const order=()=>bestReviewed(items,id=>records.get(id)).map(x=>x.id)
 assert.deepEqual(order(),[2,3,9,1,8])
 assert.deepEqual(order(),[2,3,9,1,8])
 assert.equal('author' in records.get(2),false)
})
test('malformed counts, dates and absent reviews never become ratings',()=>{
 assert.equal(fixture(1,0,0),null)
 assert.equal(fixture(1,-1,4),null)
 assert.equal(normalizeReview(1,{total_positive:4,total_negative:1,total_reviews:4},at),null)
 assert.equal(normalizeReview(1,{total_positive:4,total_negative:1,total_reviews:5},'bad'),null)
 assert.equal(reviewFor(620),undefined)
 assert.equal(reviewFor(550).total,829890)
})
