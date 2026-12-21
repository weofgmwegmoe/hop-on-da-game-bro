// Offline build step only. Never fetch data or read credentials.
import {readFileSync,statSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {reviewSnapshot} from '../public/review-data.js'
import {normalizeReview} from '../public/match.js'

const keys=['appid','observedAt','source','scope','total_positive','total_negative','total_reviews']
export function mergeSummaries(batch,catalog,now=Date.now(),existing=reviewSnapshot){
 if(!Array.isArray(batch)||batch.length<1||batch.length>50)throw Error('Expected 1–50 approved summaries')
 const current=new Map(existing.map(row=>[row[0],row])),seen=new Set()
 for(const item of batch){
  if(!item||Object.keys(item).length!==keys.length||!keys.every(k=>Object.hasOwn(item,k)))throw Error('Unknown or missing fields')
  const {appid:id,observedAt:at,source}=item
  const record=normalizeReview(id,item,at)
  if(!record||!catalog.has(id)||seen.has(id)||item.scope!=='steam-all-languages-default-filter-v1'||source!=='https://store.steampowered.com/app/'+id+'/#app_reviews_hash')throw Error('Invalid or duplicate summary')
  if(Date.parse(at)>now||Date.parse(at)<Date.UTC(2003,8,12)||current.has(id)&&at<=current.get(id)[4])throw Error('Invalid or stale timestamp')
  seen.add(id)
  current.set(id,[id,record.positive,item.total_negative,record.total,at])
 }
 return [...current.values()]
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [, ,input,output]=process.argv
  if(process.argv.length!==4||!output.endsWith('.js')||!statSync(input).isFile()||statSync(input).size>65536)throw Error()
  const data=JSON.parse(readFileSync(input,'utf8'))
  const {rows}=JSON.parse(gunzipSync(readFileSync(new URL('../public/games.bin',import.meta.url))))
  const merged=mergeSummaries(data,new Set(rows.map(row=>row[0])))
  const module='export const reviewSnapshot=[\n'+merged.map(row=>' '+JSON.stringify(row)).join(',\n')+'\n]\n'
  writeFileSync(output,module,{flag:'wx'})
  console.log('Candidate only. Validated '+data.length+' records. Total '+merged.length+'.')
 }catch{
  console.error('Review import failed. Check the approved schema, dates, catalog IDs and unused output path.')
  process.exitCode=1
 }
}
