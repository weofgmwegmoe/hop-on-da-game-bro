// games.bin encodes these flags in order before the theme tags.
const prefix=['Multiplayer','Online Co-Op','Co-op','Local Co-Op','Local Multiplayer','Massively Multiplayer','Free to Play']
const bit=name=>1<<prefix.indexOf(name)
const freeFlag=bit('Free to Play')
export const multiplayerMask=freeFlag-1
export const themeMask=~(multiplayerMask|freeFlag)
export const isFree=(price,flags)=>price===0&&Boolean(flags&freeFlag)
export function checkCatalog(tags){
 if(prefix.some((name,i)=>tags[i]!==name)||tags.length>32)throw Error('Unsupported game catalog flags.')
}

// Competitive team modes with co-op store tags. Do not recommend them
// for co-op requests based on those tags alone.
const competitiveTeams=new Set([730,570,1172470,2357570,578080,252950])
const coopMask=bit('Online Co-Op')|bit('Co-op')
export function supportsCoop(game){
 return !competitiveTeams.has(game.id)&&
  (Boolean(game.flags&coopMask)||/co-op/i.test(game.mode?.[2]||''))
}
