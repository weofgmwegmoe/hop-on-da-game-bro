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
add('2026-12-20',1888930,['town','camera','real','setting','reclaimed','light','dread'],
 'Life-like movement and seamless cinematic transitions frame the shadowed streets of Boston and overgrown homes in Bill’s Town.',
 'https://blog.playstation.com/2022/07/21/how-naughty-dog-rebuilt-the-last-of-us-part-i/')
add('2026-12-20',2531310,['town','camera','setting','reclaimed'],
 'Cinematic scenes contrast intimate character moments with the scale of downtown Seattle reclaimed by vegetation.',
 'https://www.playstation.com/en-us/games/the-last-of-us-part-ii-remastered/')
add('2026-12-20',2124490,['town','camera','real','setting','light','fog','dread'],
 'An over-the-shoulder camera follows James through thick fog and expanded buildings. Ray-traced lighting adds realism to the deserted town.')
add('2026-12-20',2947440,['town','setting','fog','dread'],
 'Fog transforms a 1960s Japanese town into a disturbing landscape populated by folklore-inspired creatures.',
 'https://www.konami.com/games/eu/en/topics/18839/')
add('2026-12-20',1693980,['setting','fog','light','dread'],
 'Volumetric fog and shifting light deepen the horror aboard the industrial mining ship Ishimura.',
 'https://www.ea.com/en-au/inside-ea/news/inside-dead-space-6-back-to-the-beginning')
add('2026-12-20',2461850,['real','setting','dread'],
 'Scans of Icelandic rocks ground the landscape in reality before familiar shapes distort into human faces.',
 'https://news.xbox.com/en-us/2024/05/20/hellblade-2-environmental-design-inspired-by-iceland/')
add('2026-12-20',1659420,['camera','setting','light'],
 'Cinematic action moves across detailed landscapes with environmental shadows and reflections.')
add('2026-12-20',1086940,['camera','setting'],
 'Character-focused cinematics sit alongside layered fantasy environments, from Underdark caverns to city rooftops.')
add('2026-12-20',739630,['real','setting','dread'],
 'Realistic rendering and a minimal interface keep the haunted locations and their hiding places in view.')

add('2026-12-20',1174180,['setting', 'light', 'vista'],
 'Long views across the American frontier show changes in daylight, shadow and the texture of grass.',
 'https://www.rockstargames.com/newswire/article/398a45525ka319/Red-Dead-Redemption-2-For-PC-Now-Available-to-Pre-Purchase-via-the-Roc?linkId=100000008480160')
add('2026-12-20',2677660,['camera', 'setting', 'pov'],
 'First-person cinematic staging brings Egyptian pyramids and submerged Thai temples close to eye level.')
add('2026-12-20',1196590,['pov', 'setting', 'dread'],
 'The first-person view keeps village pursuers close to the frame, making each chase feel confined.')
add('2026-12-20',638230,['vista', 'setting'],
 'Sweeping movement above ancient ruins gives way to long glides across open sand.')
add('2026-12-20',383870,['vista', 'pov', 'setting'],
 'A high lookout frames the Wyoming forest from above before the first-person view drops into the trees.')
add('2026-12-20',2215430,['vista', 'setting'],
 'Wind moves through broad sweeps of grass and pampas, giving the landscape a rhythm of its own.',
 'https://blog.playstation.com/2021/01/12/how-stunning-visual-effects-bring-ghost-of-tsushima-to-life/')
add('2026-12-20',2420110,['vista', 'setting'],
 'Sunken cities sit alongside thick forest and high mountain ridges in a future American landscape.',
 'https://www.playstation.com/en-us/games/horizon-forbidden-west/')
add('2026-12-20',2322010,['vista', 'setting'],
 'A journey across the Nine Realms uses contrasting mythic landscapes to set the scale of the Norse world.',
 'https://www.playstation.com/en-us/games/god-of-war-ragnarok')
add('2026-12-20',1850570,['vista', 'setting'],
 'Rocky terrain stretches out across the frame, putting the distances of Sam’s journey in view.',
 'https://www.playstation.com/en-us/games/death-stranding-directors-cut/jcr%3Acontent/')
add('2026-12-20',1182900,['light', 'dread'],
 'Deep shadow offers cover from human pursuers while making the threat of rats more immediate.',
 'https://community.focus-entmt.com/focus-entertainment/a-plague-tale-series/tutorials/8-a-plague-tale-requiem/22-gameplay/59-stealth/41-a-plague-tale-requiem-stealth')
add('2026-12-20',1055540,['vista', 'setting'],
 'The view opens from forest trails into a downhill glide from the summit over the trees of Hawk Peak.')

add('2026-12-20',2713000,['setting','light'],
 'Light guides the puzzle solving through the maze of Minoan structures on the island.')
add('2026-12-20',258520,['pov','real','setting','dread'],
 'Photogrammetry gives the eerie woods of Red Creek Valley a lifelike texture in the first-person view.')
add('2026-12-20',264710,['light','setting','vista'],
 'Sunlight washes over shallow reefs while glowing rivers wind through a seascape of trenches and lava fields.')
add('2026-12-20',1262350,['setting','light','dread'],
 'Shifting shadows make the stark concrete spaces and retro machinery of the facility feel menacing.')
add('2026-12-20',1373960,['vista','setting'],
 'Beyond the monastery walls, familiar Russian landscapes take on strange, distorted shapes.')
add('2026-12-20',1332010,['town','setting','light'],
 'Neon picks out the details of narrow city alleys above a much darker network of passages.')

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
