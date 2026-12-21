# Hop On Da Game Bro

## Run it yourself

1. [Download the branch ZIP](https://github.com/weofgmwegmoe/hop-on-da-game-bro/archive/refs/heads/codex/hop-on-cleanup.zip) and extract the whole folder. Or run `git clone --branch codex/hop-on-cleanup https://github.com/weofgmwegmoe/hop-on-da-game-bro.git`.
2. Install Node.js 24 LTS with npm. Open PowerShell in the extracted or cloned folder, then run `cd night`. On a fresh machine run `npm ci --no-audit --no-fund` once with internet access to install the locked tools. For offline setup use `npm ci --offline --no-audit --no-fund` with a populated npm cache. A ZIP alone cannot bootstrap an offline machine.
3. Double-click **Start-Local.cmd** in `night` or run `node start-local.mjs`. Keep the window open and visit [localhost](http://localhost:8787/). No keys or Python needed. Ctrl+C stops the launcher.
4. Type your own words in **Search Games**. Open **Tags & genres** to search all loaded labels by name, combine required labels or exclude them with −. Counts are per source before filtering. **Include 18+ and mature tags** resets to off on reload. Enabling it removes the content restriction for ordinary ranking. Missing tags can't establish suitability.
5. In **My library**, enter a nickname, choose **Pick Manually**, find titles or Steam AppIDs, select them and save. Or choose **Installed Games** and follow the local file picker. Leave partial lists unchecked. **Search my games only** restricts results to your saved IDs.

**Optional data** — Import a permitted tag file under **Tags & genres → Import local tags** using [the schema](night/TAGS.md). Reload to clear it. For offline descriptions, supply your own matching revision 66 `night/public/descriptions.bin`. With a permitted v66 CSV and Python 3.12, run `py -3.12 tools/build-discovery.py "C:\data\games.csv" --revision 66 --published 2026-12-20 --descriptions-only` from `night`. The separate download helper below needs internet.

**Optional semantic mode** — Restore your own verified pilot and cached BGE-small-en-v1.5 model to the paths below. If preparing a separate machine with an offline wheel directory, run `py -3.12 -m venv semantic/.venv/m2` and `semantic\.venv\m2\Scripts\python.exe -m pip install --no-index --find-links C:\wheels -r semantic/requirements.txt` in `night`. Restart the launcher. Look for “Local hybrid search ready”. A fresh clone has no model or pilot. Keep all local data and keys out of Git.

**Static demo** — The manual [Pages workflow](.github/workflows/pages.yml) is for public repositories only. Once the workflow is on the default branch, select GitHub Actions in Settings → Pages and run **Publish browser-only discovery** from Actions. Use the deployment URL it returns. Browser search, tag filters and local lists run on the device. Accounts, network rooms, invites and Python require a server. No local summaries, credentials, libraries or pilot files are staged. No deployment is implied by a branch push.

## Discovery

Open `night/Start-Local.cmd` with Node 24. Browse by popularity, search by title or tags, or save a library for personal recommendations. Try “great visuals and a good story under $30” or “cozy farming”. My games limits searches to saved AppIDs. Crew keeps its own ownership and player-limit checks.

Search Games keeps the filters it understands and lists unchecked words. A request for four friends means four players total. Playing with three friends adds you as the fourth. Counts require a verified mode. A Short tag gives no exact duration. If no title or specific filter is recognized, the catalog can suggest popular multiplayer games. **Start fresh** removes the previous query from a refinement.

Similar-game searches use shared tags and show up to 20 games with at least 100 reviews and 70% positive feedback. A missing reference cannot supply a price comparison. Try a genre and a specific limit instead.

Run `node --test test/*.test.js` from `night/` with Node 24. This suite needs no package install. GitHub Actions runs it on pushes and pull requests.

The [FronkonGames Steam Games Dataset v66](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset/versions/66) adds recorded genres, tags, aggregate reviews, peak concurrent player counts and Steam image identifiers by AppID. It matches 155,015 of 215,492 entries. Missing data stays unknown. Steam cover requests are optional and reveal the requested AppID to Steam. Local art is the default. Enable **Load covers from Steam** to request covers.

**Optional summaries** are local excerpts from the CSV. On Windows run `night/Import-Descriptions.cmd` once with Python 3.11+ and curl. It verifies a 542 MB download, builds a local file and discards the CSV. Keep that file out of deployments. For other platforms use `python tools/import-descriptions.py` inside `night`.

### Optional local hybrid search

Open `night/Start-Local.cmd` or run `node start-local.mjs` from `night` with Node 24. Use the existing locked tools or a populated npm cache for offline startup. The launcher checks for Python 3.12 in `semantic/.venv/m2`, the cached BGE model in `semantic/.venv/models` and the existing 10,000-game `hybrid` table in `semantic/pilot.lancedb`. These local artifacts are excluded from Git. No model download, embedding build or API key is needed at launch.

Try “I want to build a sprawling automated factory” or “horror under $30 without cheap jumpscares”. On localhost, Search Games and local solo Ask can send search text and filter settings to the launcher's same-origin `POST /api/semantic`. The launcher forwards only the JSON body to a private loopback Python process. It does not send account tokens, libraries, votes or room state. Stop the launcher with Ctrl+C to close both services.

- Best match promotes eligible pilot hits within ordinary catalog results. For prose the JS parser cannot otherwise match, suggestions come only from the pilot. The source line identifies lexical, vector or hybrid retrieval. Other Sort choices control the order. Title lookups, Crew matching, specialized searches and the saved library remain local.
- Startup, missing files, timeouts and service errors leave JS search available. “Hybrid unavailable” means the current search used JS. Try a title or tag if the wording needs the pilot. Later searches retry automatically. The standalone Worker has no Python service.
- “Without” checks recorded words in titles, tags and available summaries. Plurals and common jump-scare spellings are normalized. This can hide incidental mentions and cannot verify missing information. Discovery hides obvious software and adult tags by default. Use Include 18+ and mature tags to opt in. Clear Hide software to browse utilities.
- For the live Chrome check, run `node test/semantic.mjs` in `night` with Chrome, locally resolvable Playwright (or `NODE_PATH`), the pilot and local summaries present. It uses isolated smoke ports 18787 and 19230, then stops its own Python process to exercise fallback.

### M4 and M5 verification

| Chrome Search Games | Recall@20 | NDCG@10 | Empty | Mean | P95 | Hard-filter violations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| JS only, Python unavailable | 11.11% | 11.03% | 73.33% | 47.12 ms | 137.90 ms | 0 |
| JS + live 10k pilot | 32.22% | 21.41% | 3.33% | 100.09 ms | 268.30 ms | 0 |

The corrected Chrome co-op and stopped-service tests passed. All 116 Node tests passed. The unchanged 30-query set informed weight selection. Browser latency measures submission to first result update. Live ranking uses equal lexical/vector shares and the existing review prior. Vague intent remains unreliable, with two of eight prompts empty. See [the results and all top fives](PROGRESS.md#m4-acceptance-and-m5-live-retrieval).

From `night`, run `npm test`, `node test/semantic.mjs`, then `node test/semantic.mjs --benchmark`. In PowerShell set `$env:HOP_TEST_NO_PYTHON='1'` for the JS benchmark, then clear it with `Remove-Item Env:HOP_TEST_NO_PYTHON`. Use the existing local Chrome test setup described above. Smoke-only `HOP_TEST_RANK` values `base`, `40`, `50`, `60`, `light` and `none` reproduce the ranking comparisons. Keep the frozen queries, binaries and verified pilot unchanged. No full-catalog build is authorized.

### M6 offline feasibility

Keep using the optional 10,000-game pilot. The existing Python 3.12 setup verified all 75 reference IDs at $0. The database occupies 57.94 MB and the cached-vector probe peaked at 342 MB of Python process memory.

For the documented 215,492 games, plan for roughly 1.25 GB of database files, 1–3 GB of service memory and about 74 minutes of CPU embedding at the pilot rate. Allow more for build workspace and indexing. Exact search could take hundreds of milliseconds or several seconds per request. Full-catalog speed and relevance remain unverified. See [measurements, uncertainty, held-out tests and rollback](PROGRESS.md#milestone-6). Any build requires separate approval.

### M7 staged 50k pilot

Keep 10k as the default. On the frozen 30, Chrome with 50k scored 13.33% Recall@20 and 7.01% NDCG@10 with 3.33% empty, 475.60 ms P95 and zero hard-filter violations. Both relevance scores fell from M5. Hold expansion.

Normal launches still use the original 10k pilot. The larger database is local and available only through the smoke harness. See [M7 measurements and recommendation](PROGRESS.md#milestone-7).

With the existing offline setup and both databases present, run from `night` in PowerShell with the existing Playwright installation resolvable by Node.

```powershell
npm test
semantic\.venv\m2\Scripts\python.exe test\staged.py
$env:HOP_TEST_50K='1'
try { node test/semantic.mjs --benchmark } finally { Remove-Item Env:HOP_TEST_50K }
```

Only for a separately authorized 50k build or recovery, use `semantic\.venv\m2\Scripts\python.exe semantic\build.py --staged-50k`. It needs the matching local summaries and cached model. Repeating the command reuses committed embeddings by AppID, model name and document hash, then recreates the staged hybrid table and text index. A crash can require replaying the in-flight batch of up to 32 or repeating finalization. Keep `semantic/staged-50k.sqlite` and `semantic/staged-50k.lancedb/` private. No full build is authorized.

### Ranking and limits

- Popularity ranks by review volume, followed by entries with only a recorded peak concurrent player count, then unknowns. The date is the source row update or the export date when the observation date is unavailable. Neither is a live measurement. Best Reviewed ranks positive share for games with at least 500 reviews.
- For You weights shared tags by rarity and log playtime, discounts long tag lists and excludes saved games. Without recorded minutes it uses saved games equally. A profile with a multi-tag seed needs two matching labels. Steam profile minutes stay in local browser storage and are excluded from rooms, server account saves and list exports.
- Visual and story preferences match groups of recorded tags. The result explains the tags it matched. Search cannot judge artistic quality or verify missing labels. Exact party size still requires reviewed mode data. Genres and quoted prices are snapshots. Some entries are software, DLC or playtests.
- To refresh from a compatible CSV, run `python tools/build-discovery.py games.csv --revision 66 --published 2026-12-20 --descriptions` in `night`, using the actual export revision and date. Rerun `npm test` and `node test/search-bench.mjs`. The pinned optional downloader must be updated for a new revision.

Public Windows-first Steam discovery app. Search solo or use Crew to compare libraries and vote.

On Windows, open night/Start-Local.cmd. Steam and Gemini are optional via night/Start-Private.cmd. Do not commit API keys, account data or local imports.

The optional FronkonGames tag pack stays local and is not included here. Use Genres > Import local tags to add it for the current session. See night/TAGS.md.

From night, run npm test and node test/search-bench.mjs. This initial snapshot imports the verified Tag Fix build. The original SteamIntel class repository remains separate; retain its contributors and see night/THIRD_PARTY_NOTICES.md.

### M8 search verification

Normal startup still selects 10k. The 50k experiment uses 500 candidates per channel, equal reciprocal rank fusion with k = 60 and a capped log-volume prior. Both paths run the browser's filter code through a local Node process. The service receives cleaned terms and structured limits. The browser retains final control of eligibility, explicit sorting and fallback.

With the existing local pilots, Chrome and Playwright resolvable by Node, run from `night` in PowerShell. Use Node 24 and the existing Python 3.12 environment. Keep the printed query traces local.

```powershell
npm test
$python = 'semantic\.venv\m2\Scripts\python.exe'
& $python -B test/hybrid.py
& $python -B test/relevance.py
node test/semantic.mjs
$env:HOP_LOCAL_SMOKE='1'
$env:HOP_TEST_50K='1'
$env:HOP_TEST_RANK='wide'
try {
  & $python -B test/staged.py
  node test/semantic.mjs
} finally {
  Remove-Item Env:HOP_LOCAL_SMOKE, Env:HOP_TEST_50K, Env:HOP_TEST_RANK
}
```

On 30 frozen queries, Chrome scored 27.78% Recall@20 and 17.85% NDCG@10 at 10k, versus 28.89% and 24.39% at 50k wide. Recall remains below the historical 32.22%. The separate legacy `node test/search-bench.mjs` reports two unresolved mood failures. See [stage losses, actual results and limits](PROGRESS.md#milestone-8). Keep 50k smoke-only. No expansion authorized.
