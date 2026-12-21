// One character per ID keeps a 10k library inside the existing exchange limit.
// Columns are source (unknown, manual, installed, Steam). Rows are declarations.
// These are reports, never authenticated Steam credentials or profile visibility.
const codes=['umis','UMIS','1234']
export const sourceNames=['Source unknown','Manual pick','Installed','Steam reported']
export function decode(code){
 const row=codes.findIndex(r=>typeof code==='string'&&code.length===1&&r.includes(code))
 return row<0?{source:0,claim:0}:{source:codes[row].indexOf(code),claim:row}
}
export function encode(source,claim=0){return codes[claim]?.[source]||'u'}
export function evidenceMap(p){
 const valid=typeof p.evidence==='string'&&p.evidence.length===p.ids.length
 const result=new Map()
 p.ids.forEach((id,i)=>result.set(id,valid&&!result.has(id)?p.evidence[i]:'u'))
 return result
}
export function evidenceFields(p){
 if(typeof p.evidence!=='string'||p.evidence.length!==p.ids.length||/[^umisUMIS1234]/.test(p.evidence)||new Set(p.ids).size!==p.ids.length)return {}
 return {evidence:p.evidence,confirmedFull:p.complete===true&&p.confirmedFull===true}
}
export function declaredFull(p){return p.complete===true&&p.confirmedFull===true&&typeof p.evidence==='string'&&p.evidence.length===p.ids.length}
// The exchange format deliberately excludes sessions, room links, votes and other members.
const listFormat='hop-on-library/1'
export const listBytes=128*1024
export function parseList(text){
 const invalid=()=>{throw Error('Choose a Game Night list saved with Download my list. No games changed.')}
 if(typeof text!=='string'||text.length>listBytes)invalid()
 let data
 try{data=JSON.parse(text)}catch{invalid()}
 if(data?.format!==listFormat||typeof data.name!=='string'||typeof data.complete!=='boolean'||
    !Array.isArray(data.ids)||data.ids.length>10000||!data.ids.length||
    !data.ids.every(id=>Number.isSafeInteger(id)&&id>0&&id<2147483648)||
    Object.keys(data).some(k=>!['format','name','complete','ids','evidence','confirmedFull'].includes(k)))invalid()
 const name=data.name.trim()
 if(!name||name.length>24||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(name))invalid()
 return {...evidenceFields(data),name,ids:[...new Set(data.ids)],complete:data.complete,mine:false,vote:0}
}
export function encodeList(player){
 if(!player?.mine||!player.ids.length)throw Error('Save your own games first.')
 const text=JSON.stringify({format:listFormat,...evidenceFields(player),name:player.name,ids:player.ids,complete:player.complete===true})
 parseList(text)
 return text
}
export function listChange(crew,incoming){
 const index=crew.findIndex(p=>p.name.toLowerCase()===incoming.name.toLowerCase())
 if(crew[index]?.mine)throw Error('That is your nickname. Have your friend choose another before sharing.')
 if(index<0&&crew.length>=12)throw Error('This crew already has 12 players.')
 const previous=crew[index]
 const next=new Set(incoming.ids),prior=new Set(previous?.ids)
 return {index,added:incoming.ids.filter(id=>!prior.has(id)).length,removed:[...prior].filter(id=>!next.has(id)).length}
}
export function addList(crew,incoming){
 const {index}=listChange(crew,incoming)
 const member={...evidenceFields(incoming),name:incoming.name,ids:[...incoming.ids],complete:incoming.complete,mine:false,vote:crew[index]?.vote||0,ranking:crew[index]?.ranking,veto:crew[index]?.veto}
 return index<0?[...crew,member]:crew.map((p,i)=>i===index?member:p)
}
export function installedIds(files){
 const ids=new Set()
 for(const file of files){
  const id=Number(file.name.match(/^appmanifest_(\d+)\.acf$/i)?.[1])
  if(Number.isSafeInteger(id)&&id>0&&id<2147483648)ids.add(id)
 }
 return [...ids]
}
