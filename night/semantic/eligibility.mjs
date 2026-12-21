// Read-only bridge. Keep the actual predicates in the browser modules.
import {createInterface} from 'node:readline'
import {contentAllowed} from '../public/content-policy.js'
import {catalogGame,matchesExclusions,withinBudget} from '../public/search.js'
import {verifiedFit} from '../public/match.js'
import {mentions} from '../public/discovery.js'

const rows=new Map()
for await(const line of createInterface({input:process.stdin})){
 const {batch,ids,filters,without}=JSON.parse(line)
 if(batch){
  for(const row of batch){
   const {appid,title,price,flags,tags}=row
   row.game=catalogGame([appid,title,price,flags])
   row.allowed=[{},{adult:true},{software:true},{adult:true,software:true}]
    .map(opts=>contentAllowed(title,tags,opts))
   rows.set(appid,row)
  }
  console.log(rows.size)
 }else if(without){
  console.log(JSON.stringify(ids.filter(id=>mentions(rows.get(id).text,without))))
 }else{
  const f=filters,setting=Number(f.adult)+2*Number(f.software)
  const accepted=ids.filter(id=>{
   const {game,tags,allowed}=rows.get(id)
   return allowed[setting]&&withinBudget(game,f)&&
    matchesExclusions(f,game.flags,tags,t=>tags.includes(t))&&
    (f.players===null||verifiedFit(id,f.players))
  })
  console.log(JSON.stringify(accepted))
 }
}
