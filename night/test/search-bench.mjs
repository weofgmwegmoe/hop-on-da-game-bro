import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {tagIndex} from '../public/tag-index.js'
const {search,aliases}=await import(pathToFileURL(resolve(process.argv[2]||'public/search.js')))
const {tags,rows}=JSON.parse(gunzipSync(readFileSync('public/games.bin')))
const games=new Map(rows.map(g=>[g[0],g]))
const index=tagIndex(games,tags,aliases,JSON.parse(readFileSync("public/tag-data.json")))
const run=q=>search(q,{index,games,tags,crew:[],scope:'catalog',browse:true})
const all=f=>r=>r.picks.length>0&&r.picks.every(f)
const unknown=(key,f)=>r=>!r.picks.length&&r.unknown?.length>0&&r.unknown.every(m=>m.unverified.includes(key)&&f(m))
const cases=[
 ...[['620',620],['Portal 2',620],['stardew val',413150],['Stardwe Valley',413150],['Phasmophbia',739630],['Subnautcia',264710],['Red Dead Redempton 2',1174180],['TLOU 1',1888930],['Baldurs Gate 3',1086940],['Hades',1145360]].map(([q,id])=>[q,r=>r.picks[0]?.id===id]),
 ['something with the mood of Silent Hill but not horror',all(m=>!(m.flags&256)&&m.reason)],
 ['I want to explore an abandoned town with no jump scares',r=>unknown('jump scares',m=>m.flags&1<<28)(r)&&r.unknown[0].id===2124490&&!/No Horror/i.test(r.summary)],
 ['a story that makes you feel alone without being scary',all(m=>!(m.flags&256)&&m.reason)],
 ['find me games like last of us',r=>r.references?.length===2],
 ['like The Last of Us visually, under $15, not early access',r=>r.references?.length===2&&r.references.every(c=>unknown('Early Access',m=>m.visual&&m.cost!=null&&m.cost<1500)(run(c.query)))],
 ['like TLOU 1 visually under $15',all(m=>m.visual&&m.cost!=null&&m.cost<1500)],
 ['like Portal 2 no horror',all(m=>m.sharedMask&&!(m.flags&256))],
 ['horror under $15 not action',all(m=>m.flags&256&&!(m.flags&524288)&&m.cost!=null&&m.cost<1500)],
 ['puzzle under $10 per copy',all(m=>m.flags&65536&&m.cost!=null&&m.cost<1000)],
 ['puzzle under $10 total',r=>!r.picks.length&&/library/i.test(r.message)],
 ['under $10 each total',r=>!r.picks.length&&/whole crew/.test(r.message)],
 ['horror no jump scares',unknown('jump scares',m=>m.flags&256)],
 ['adventure not early access under $5',unknown('Early Access',m=>m.cost!=null&&m.cost<500&&m.flags&1024)],
 ['horror under €10',r=>!r.picks.length&&!!r.message],
 ['co-op for 4 under $15',all(m=>m.mode&&m.cost!=null&&m.cost<1500)],
 ['puzzel no horor under $8 each',r=>r.suggestion==='puzzle no horror under $8 each'],
 ['like abcxyz',r=>!r.picks.length&&/not indexed/.test(r.message)],
 ['exploration without jump scares under $10',unknown('jump scares',m=>m.cost!=null&&m.cost<1000&&m.flags&1<<28)]
]
const times=[]
let passed=0
for(const [q,check] of cases){
 const t=performance.now(),r=run(q)
 times.push(performance.now()-t)
 if(check(r))passed++
 else console.log('FAIL',q,r.message||r.picks[0]?.name||r.references?.length)
}
const cold=times.shift(),firstTitleMs=times[0]
times.sort((a,b)=>a-b)
console.log({passed,total:cases.length,firstIdMs:cold,firstTitleMs,medianMs:times[13],p95Ms:times[25],maxMs:times.at(-1)})
if(passed!==cases.length)process.exitCode=1
