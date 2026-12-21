// Shared by the browser, file exchange and room Worker.
export const maxGames=10_000
export const maxPlayers=12
export const maxGroups=24
export const maxNickname=24
export const maxRoomName=32
export const roomHours=12
export const validAppId=id=>Number.isSafeInteger(id)&&id>0&&id<2**31
export const validLibrary=ids=>Array.isArray(ids)&&ids.length<=maxGames&&ids.every(validAppId)
export const gameLimitText=maxGames.toLocaleString('en-US')
