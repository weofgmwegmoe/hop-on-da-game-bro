import metadata from './catalog-data.json' with {type:'json'}
// games.bin encodes these flags in order before the theme tags.
const prefix=['Multiplayer','Online Co-Op','Co-op','Local Co-Op','Local Multiplayer','Massively Multiplayer','Free to Play']
const bit=name=>1<<prefix.indexOf(name)
export const freeFlag=bit('Free to Play')
export const multiplayerMask=freeFlag-1
export const themeMask=~(multiplayerMask|freeFlag)
export const isFree=(price,flags)=>price===0&&Boolean(flags&freeFlag)
export function checkCatalog(tags){
 if(prefix.some((name,i)=>tags[i]!==name)||tags.length>30)throw Error('Unsupported game catalog flags.')
}

// Competitive team modes with co-op store tags. Do not recommend them
// for co-op requests based on those tags alone.
const competitiveTeams=new Set(metadata.competitiveTeams)
const coopMask=bit('Online Co-Op')|bit('Co-op')
export function supportsCoop(game){
 return !competitiveTeams.has(game.id)&&
  (Boolean(game.flags&coopMask)||/co-op/i.test(game.mode?.[2]||''))
}
