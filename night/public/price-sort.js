// Preserve ties and all matches, including unpriced entries.
const bucket=cost=>cost>0?0:cost===0?1:2
export const paidFirst=(a,b)=>bucket(a.cost)-bucket(b.cost)||(a.cost>0?a.cost-b.cost:0)
