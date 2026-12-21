import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizeDeal,currentDeals,normalizeReview,maxQuoteAge} from '../public/match.js'

const now=Date.parse('2026-01-02T00:10:00Z')
const at=n=>new Date(n).toISOString()
const games=new Map(),packages=new Map(),ratings=new Map()
function fixture(id,currentCents,positive,total){
 const packageId=1000+id
 const edition='Example '+id
 games.set(id,[id,edition,1,0])
 packages.set(packageId,{id,edition})
 if(total)ratings.set(id,normalizeReview(id,{total_positive:positive,total_negative:total-positive,total_reviews:total},at(now)))
 return {id,packageId,edition,store:'Steam',region:'US',currency:'USD',baseCents:1000,currentCents,
  available:true,url:'https://store.steampowered.com/sub/'+packageId+'/',fetchedAt:at(now-1000)}
}
const quotes=[fixture(1,100,2,2),fixture(2,300,400,500),fixture(3,500,960,1000),fixture(4,200,0,0),fixture(5,400,399,500)]
const options={quotes,packages,now,lookup:id=>ratings.get(id)}
const normalized=changes=>normalizeDeal({...quotes[0],...changes},packages,now)
test('discount and review rankings differ, with unknown and tiny samples only in discount results',()=>{
 assert.deepEqual(currentDeals(games,'discount',options).map(d=>d.id),[1,4,2,5,3])
 assert.deepEqual(currentDeals(games,'reviewed',options).map(d=>d.id),[3,2])
 assert.equal(normalized({}).savings,0.9)
 assert.equal(normalized({}).currentCents,100)
 assert.equal(normalized({}).groupCost,undefined)
})
test('require exact store, package, edition, currency, availability and real positive cent amounts',()=>{
 for(const changes of [{region:'CA'},{currency:'CAD'},{store:'Other'},{available:false},{id:2},{packageId:1002},{edition:'Deluxe'},{edition:''},{url:'https://example.org/'},{baseCents:null},{currentCents:null},{baseCents:'1000'},{currentCents:0},{currentCents:1000},{currentCents:1200},{currentCents:1.1},{currentCents:-1}]){
  assert.equal(normalized(changes),null)
 }
 assert.deepEqual(currentDeals(new Map(),'discount',options),[])
})
test('reject invalid, expired, stale or future observations and ambiguous duplicates',()=>{
 for(const changes of [{expiresAt:at(now)},{expiresAt:'bad'},{fetchedAt:at(now+1)},{fetchedAt:at(now-maxQuoteAge)},{fetchedAt:'2026-02-31T12:00:00Z'},{fetchedAt:undefined}]){
  assert.equal(normalized(changes),null)
 }
 assert.equal(normalized({expiresAt:at(now+500)}).until,now+500)
 assert.deepEqual(currentDeals(games,'discount',{...options,quotes:[quotes[0],{...quotes[0],available:false}]}),[])
 assert.deepEqual(currentDeals(games,'discount',{...options,quotes:Array(41).fill(quotes[1])}),[])
})
test('no quotes from plain catalog data or event participation',()=>{
 assert.deepEqual(currentDeals(games,'discount'),[])
 assert.deepEqual(currentDeals(games,'reviewed'),[])
 assert.deepEqual(currentDeals(games,'discount',{...options,quotes:[{id:1,event:'Fest'}]}),[])
})
