// One normalized title per row. Reuse the catalog Map for AppIDs and flags.
const cache=new WeakMap()
const normalize=s=>s.toLowerCase().replace(/[™®’']/g,'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export function oneEdit(a,b){
 if(Math.abs(a.length-b.length)>1)return false
 let i=0
 while(i<a.length&&a[i]===b[i])i++
 if(a.length!==b.length)return a.slice(i+(a.length>b.length))===b.slice(i+(b.length>a.length))
 return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
}
// Chained hash table for exact names. Offsets stay local to this catalog.
function hash(text){
 let h=0
 for(let i=0;i<text.length;i++)h=(Math.imul(h,31)+text.charCodeAt(i))>>>0
 return h
}
export function lookup(games,text,reference=false,exactOnly=false){
 if(/^\d+$/.test(text))return games.has(+text)?[games.get(+text)]:[]
 const q=normalize(text)
 if(!q)return []
 let index=cache.get(games)
 if(!index){
  const rows=Array.from(games.values())
  const names=rows.map(g=>normalize(g[1]))
  const head=new Int32Array(rows.length||1),next=new Int32Array(rows.length)
  names.forEach((name,i)=>{
   const slot=hash(name)%head.length
   next[i]=head[slot]
   head[slot]=i+1
  })
  index={rows,names,head,next}
  cache.set(games,index)
 }
 const {rows,names}=index,exact=[],partial=[],near=[],edition=[]
 const {head,next}=index
 for(let p=head[hash(q)%head.length];p;p=next[p-1])if(names[p-1]===q)exact.push(rows[p-1])
 if(exactOnly||exact.length)return exact.reverse()
 const words=q.split(' ')
 const shorthand=q.match(/^([a-z]{3,8})(?: (?:part )?(\d+))?$/)
 const expanded=[]
 const roman=q.replace(/part (\d+)$/,(_,v)=>'part '+numeral(v))
 for(let i=0;i<names.length;i++){
  const n=names[i]
  if(q.length<(reference?3:2))continue
  if(shorthand&&(reference||shorthand[2])&&n[0]===q[0]){
   const [base,part]=n.split(' part ')
   if(part&&base.split(' ').map(w=>w[0]).join('')===shorthand[1]&&
      (!shorthand[2]||part.split(' ')[0]===numeral(shorthand[2])))expanded.push(rows[i])
  }
  if(n.includes(q)||roman!==q&&(' '+n+' ').includes(' '+roman+' ')){
   if(reference&&n.startsWith(q+' ')&&/^(?:game of the year|definitive|complete|standard|enhanced|special|ultimate) edition$/.test(n.slice(q.length+1)))edition.push(rows[i])
   partial.push([i,(n.startsWith(q)?8:n.includes(' '+q)?5:2)+q.length/n.length])
  }else if(q.length>=5&&q.length<=80&&oneEdit(n,q))near.push(rows[i])
  else if(!reference&&words.length>1&&words.every(w=>w.length>=3&&n.includes(w)))partial.push([i,1+q.length/n.length])
 }
 if(!partial.length&&expanded.length)return expanded
 return edition.length?edition:partial.length?partial.sort((a,b)=>b[1]-a[1]).map(([i])=>rows[i]):near
}

const numeral=n=>['','i','ii','iii','iv','v','vi','vii','viii','ix','x'][+n]||n
export function titleSuggestion(games,word){
 const index=cache.get(games)
 if(!index)return ''
 if(!index.words){
  index.words=new Set()
  for(const name of index.names)for(const token of name.split(' '))if(token.length>=4)index.words.add(token)
 }
 if(index.words.has(word))return ''
 let best=''
 for(const token of index.words)if(oneEdit(token,word)){
  if(best)return ''
  best=token
 }
 return best
}
