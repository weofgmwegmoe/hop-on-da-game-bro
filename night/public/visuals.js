import metadata from './catalog-data.json' with {type:'json'}
// Hand-coded visual evidence only. Missing traits are unknown. No image or model inference.
const traits={
 vista:['Scenic vistas',2],pov:['First-person framing',2],
 camera:['Cinematic framing',2],real:['Naturalistic rendering',2],
 setting:['Detailed settings',1],town:['Town and city streets',2],reclaimed:['Overgrown ruins',2],
 light:['Light and shadow',2],fog:['Atmospheric fog',2],dread:['Unsettling mood',1]
}
const steam=id=>'https://store.steampowered.com/app/'+id+'/'
const records=new Map()
function add(checked,id,features,reason,...links){
 if(records.has(id))throw Error("Duplicate visual record")
 records.set(id,{id,features,reason,checked,links:[steam(id),...links]})
}
for(const scene of metadata.scenes)add(...scene)
export const visualFor=id=>records.get(id)
export const visualIds=Object.freeze([...records.keys()])
export const visualRequest=q=>/\b(?:cinematic visuals|visually)\b/i.test(q)
export function visualMatch(id,seed){
 const record=records.get(id)
 if(!record||id===seed||seed!=null&&!records.has(seed))return null
 const target=seed==null?Object.keys(traits):records.get(seed).features
 const shared=record.features.filter(k=>target.includes(k))
 // Atmosphere and generic setting alone cannot establish this style.
 if(!shared.some(k=>traits[k][1]===2))return null
 const points=keys=>keys.reduce((sum,k)=>sum+traits[k][1],0)
 const label=shared.map(k=>traits[k][0]+' +'+traits[k][1]).join(' · ')
 return {points:points(shared),possible:points(target),label,reason:record.reason}
}
