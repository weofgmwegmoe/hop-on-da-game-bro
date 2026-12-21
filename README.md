# Hop On Da Game Bro

## Discovery

Open `night/Start-Local.cmd` with Node 24. Browse by popularity, search by title or tags, or save a library for personal recommendations. Try “great visuals and a good story under $30” or “cozy farming”. My games limits searches to saved AppIDs. Crew keeps its own ownership and player-limit checks.

The [FronkonGames Steam Games Dataset v66](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset/versions/66) adds recorded genres, tags, aggregate reviews, peak concurrent player counts and Steam image identifiers by AppID. It matches 155,015 of 215,492 entries. Missing data stays unknown. Steam cover requests are optional and reveal the requested AppID to Steam. Local art is the default. Enable **Load covers from Steam** to request covers.

**Optional summaries** are local excerpts from the CSV. On Windows run `night/Import-Descriptions.cmd` once with Python 3.11+ and curl. It verifies a 542 MB download, builds a local file and discards the CSV. Keep that file out of deployments. For other platforms use `python tools/import-descriptions.py` inside `night`.

### Ranking and limits

- Popularity ranks by review volume, followed by entries with only a recorded peak concurrent player count, then unknowns. The date is the source row update or the export date when the observation date is unavailable. Neither is a live measurement. Best Reviewed ranks positive share for games with at least 500 reviews.
- For You weights shared tags by rarity and log playtime, discounts long tag lists and excludes saved games. Without recorded minutes it uses saved games equally. A profile with a multi-tag seed needs two matching labels. Steam profile minutes stay in local browser storage and are excluded from rooms, server account saves and list exports.
- Visual and story preferences match groups of recorded tags. The result explains the tags it matched. This is a local vocabulary search. It cannot judge artistic quality, verify missing labels or understand arbitrary prose. Exact party size still requires reviewed mode data. Genres and quoted prices are snapshots. Some entries are software, DLC or playtests.
- To refresh from a compatible CSV, run `python tools/build-discovery.py games.csv --revision 66 --published 2026-12-20 --descriptions` in `night`, using the actual export revision and date. Rerun `npm test` and `node test/search-bench.mjs`. The pinned optional downloader must be updated for a new revision.

Public Windows-first Steam discovery app. Search solo or use Crew to compare libraries and vote.

On Windows, open night/Start-Local.cmd. Steam and Gemini are optional via night/Start-Private.cmd. Do not commit API keys, account data or local imports.

The optional FronkonGames tag pack stays local and is not included here. Use Genres > Import local tags to add it for the current session. See night/TAGS.md.

From night, run npm test and node test/search-bench.mjs. This initial snapshot imports the verified Tag Fix build. The original SteamIntel class repository remains separate; retain its contributors and see night/THIRD_PARTY_NOTICES.md.
