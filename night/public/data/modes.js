export const sources={
 1245620:'https://en.bandainamcoent.eu/elden-ring/news/elden-ring-introduction-the-multiplayer-system',
 2357570:'https://overwatch.blizzard.com/en-us/news/24104605/director-s-take-opening-up-the-conversation-on-5v5-and-6v6/',
 2881650:'https://landfall.se/content-warning-press-kit',
 381210:'https://deadbydaylight.com/game/characters/?category=survivor',
 1172470:'https://apexdb.gg/modes/',
 230410:'https://www.warframe.com/en/news/the-shadowgrapher-available-now',
 570:'https://www.dota2.com/international/watch/',
 578080:'https://support.pubg.com/hc/en-us/articles/115004198834-How-to-play-PUBG',
 1426210:'https://www.ea.com/games/it-takes-two/it-takes-two/faq',
 2001120:'https://www.ea.com/games/split-fiction/split-fiction/features/friends-pass',
 1326470:'https://www.gamesradar.com/sons-of-the-forest-guide/',
 252950:'https://www.epicgames.com/help/c-37599050/c-32343914/quick-play-rocket-league-a24215159',
 413150:'https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/',
 440:'https://www.teamfortress.com/mvm/faq/',
 2622380:'https://en.bandainamcoent.eu/elden-ring/news/how-play-the-new-duo-expeditions-mode-elden-ring-nightreign'
}
export const modes={
 218620:[2,4,"Heist co-op"],
 361420:[2,4,"Online exploration"],
 386940:[2,4,"Online party"],
 394510:[2,4,"Squad co-op"],
 477160:[2,8,"Online puzzles"],
 728880:[2,4,"Online kitchens"],
 1217060:[2,4,"Adventure co-op"],
 1599600:[2,4,"Restaurant co-op"],
 1943950:[2,4,"Backrooms co-op"],
 1962700:[2,4,"Survival co-op"],
 2074920:[2,4,"Mission co-op"],
 2709570:[2,16,"Shop co-op"],
 2868840:[2,4,"Spire co-op"],
 1245620:[2,3,"Summon co-op"],2357570:[2,5,"5v5 team"],1172470:[2,3,"Battle Royale trios"],
 3241660:[2,6,"Online co-op"],2881650:[2,4,"Online co-op"],381210:[2,4,"Survivor team"],
 1274570:[2,4,"Online co-op"],1304930:[2,4,"Group trial"],493520:[2,4,"Expedition with bot fill"],
 1326470:[2,8,"Online survival"],230410:[2,4,"Follie’s Hunt"],570:[2,5,"5v5 unranked team"],
 582010:[2,4,"Quest co-op"],578080:[2,4,"Squads"],252950:[2,3,"Casual 3v3 team"],
 1426210:[2,2,"Friend’s Pass co-op"],2001120:[2,2,"Friend’s Pass co-op"],2622380:[2,3,"Expedition co-op"],
 548430:[2,4,"Online co-op"],413150:[2,8,"Farm co-op"],892970:[2,10,"Online survival"],
 1623730:[2,4,"Hosted co-op"],739630:[2,4,"Online co-op"],1966720:[2,4,"Online co-op"],
 632360:[2,4,"Online co-op"],553850:[2,4,"Squad co-op"],620:[2,2,"Puzzle co-op"],
 550:[2,4,"Campaign co-op"],1086940:[2,4,"Campaign co-op"],945360:[4,15,"Online party"],
 440:[2,6,"Boot Camp (MvM)"],431240:[2,12,"Online golf"],960090:[2,4,"Co-op"],239140:[2,4,"Campaign co-op"]
}
// Reviewed PC mode limits only. A multiplayer tag, team size or link alone
// does not verify a party limit. The two non-store sources are listed above.
export const checkedLimits=new Map([
 // Windows review recorded in 8f7bd52, limited to the named Steam modes.
 [218620,4],[361420,4],[386940,4],[394510,4],[477160,8],[728880,4],
 [1217060,4],[1599600,4],[1943950,4],[1962700,4],[2074920,4],[2709570,16],[2868840,4],
 [548430,4],[413150,8],[440,6],[632360,4],[1966720,4],
 [739630,4],[892970,10],[1623730,4],[620,2]
])
