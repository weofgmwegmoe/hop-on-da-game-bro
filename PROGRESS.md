# Milestone log

## Milestone 0 — Full-catalog baseline

- Recall@20 was 16.67%.
- NDCG@10 was 13.91%.
- Zero-result rate was 73.33%.

## Milestone 1 — Merged into main at `d8ec4e1`

- Built a 10,000-game LanceDB pilot.
- Verified 75/75 reference AppIDs.
- All 112 tests passed.

## Milestone 2 — Offline hybrid retrieval

Historical offline results below used the earlier fusion formula.

All three modes used the same 30 frozen queries and the verified M1 pool of 10,000 games with all 75 reference AppIDs. M0 used the full catalog and a different retrieval implementation, so its scores are not directly comparable.

| Mode | Recall@20 | NDCG@10 | Zero results | Mean latency | P95 latency |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lexical | 11.11% | 4.18% | 0.00% | 4.95 ms | 8.96 ms |
| Vector | 12.22% | 4.03% | 0.00% | 21.00 ms | 32.73 ms |
| Hybrid | 13.33% | 7.24% | 0.00% | 24.53 ms | 38.90 ms |

- Hybrid used reciprocal rank fusion of the top 100 results from each retriever. It led both relevance metrics, though recall remained low.
- No hard-filter violations were observed. All 12 additional probes passed across the three modes, covering budget, recorded exclusions and verified player limits.
- BGE-small-en-v1.5 ran locally on Windows CPU with Python 3.12 and FastEmbed 0.10.0. Embedding generation took 205.49 seconds on the successful build. API cost was $0.
- The 384-dimensional vectors used 15.36 MB of raw storage plus 15.48 MB for the cosine IVF Flat index. The 3,166 games without descriptions used titles and tags.
- Latencies cover warm retrieval, including query embedding where applicable. They exclude model loading and filter parsing.

## Milestone 3 — Offline retrieval quality

Historical offline results below used the earlier fusion formula.

The M2 rerun reproduced all three relevance scores and zero-result rates on the same 30 queries, 10,000 games and 75 reference AppIDs. M3 reused the cached vectors with exact flat cosine search. API cost was $0.

| Mode | Recall@20 | NDCG@10 | Zero results | Mean latency | P95 latency |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lexical | 15.56% | 13.39% | 6.67% | 12.43 ms | 18.67 ms |
| Vector | 15.56% | 8.48% | 10.00% | 145.33 ms | 221.07 ms |
| Hybrid | 20.00% | 11.57% | 3.33% | 162.42 ms | 225.53 ms |

- Both retrievers use cleaned query text. Only candidates above the relevance floors receive a review-count boost, capped at 20%.
- Weighting lexical and vector ranks 60/40 gave the highest recall. Equal weights scored 18.89% Recall@20 and 11.72% NDCG@10. A 40/60 split scored 17.78% and 12.62%. All three had one empty result, “Give me goosebumps”. These comparisons used the same frozen queries for selection and evaluation.
- All 27 probe runs passed across the three modes, including combined filters, multiple exclusions and nonsense queries. No hard-filter violations were observed.
- Mean hybrid latency rose from 75.59 ms in the same-session M2 rerun to 162.42 ms. Full-catalog performance remains untested.

M3 hybrid summary for the 10,000-game pilot — 20.00% Recall@20, 11.57% NDCG@10, 3.33% zero-result rate and 27/27 filter probes passed across all modes.

## Milestone 4 — Local pilot integration

- Based on audit cleanup `a410e37`. The keyless launcher owns an optional Python 3.12 service on loopback. The same-origin gateway preserves the existing browser security policy. No new dependencies, paid calls, re-embedding or catalog expansion. Cost was $0.
- Best match promotes eligible pilot hits. Unrecognized prose can use pilot-only candidates subject to JS filters. Explicit Sort, the library restriction and Crew rules stay in the app. Missing or stopped service falls back to JS.
- Added recorded-text exclusions and default suppression of obvious software and adult tags. Missing descriptions and labels limit coverage. A recorded mention can be incidental.
- The live heuristic uses 40/60 lexical/vector weights for two or more cleaned terms, caps the log review boost at 40% and discounts hits below ten reviews by 35%. Short searches retain 60/40 and the 20% cap. The M3 comparison favored 40/60 for NDCG but 60/40 for recall. The combined M4 heuristic has no new relevance benchmark yet. M3 scores describe the original benchmark only.
- Single verification pass on Windows with Node 24 and Python 3.12. `npm test` passed 114/114. Chrome reached real hybrid results for factory, horror and co-op searches. Factorio ranked second for the factory prompt. Title and price sorting, restoring Best match and first-page horror exclusion/budget checks passed.
- Verification remains incomplete. The Chrome assertion omitted the reviewed mode when checking Stardew Valley (Farm co-op). Corrected the test input to include that mode. The run ended before the stopped-service check. `git diff --check` flagged carriage returns on added lines in two files stored with CRLF. Changed those added lines to LF. Neither correction was rerun under the one-pass limit.

## M4 acceptance and M5 live retrieval

The corrected Chrome assertion passed with the reviewed co-op mode. Stopping Python returned real JS results and the whitespace check passed. This closes the earlier incomplete M4 run.

Start-Local.cmd checks Node 24 and starts start-local.mjs. Wrangler serves the catalog behind the local gateway. Search Games invokes discover and can request pilot IDs through /api/semantic. Previously, singular “zombie” missed “Zombies” (2,835 assignments), leaving only exact title AppID 898690. Its Hentai tag removed that hit, and the direct title branch skipped pilot promotion. Normalized label variants now precede that shortcut. The picker uses loaded counts and separates sources. Unrecognized single words can also match local summary text. A missing label is unknown.

### Frozen 30

| Chrome Search Games | Recall@20 | NDCG@10 | Empty | Mean | P95 | Hard-filter violations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| JS only, Python unavailable | 11.11% | 11.03% | 73.33% | 47.12 ms | 137.90 ms | 0 |
| JS + live 10k pilot | 32.22% | 21.41% | 3.33% | 100.09 ms | 268.30 ms | 0 |

Windows Chrome, Node 24, cached Python 3.12, local summaries, no remote art. Both arms used the same full browser catalog. Only the hybrid arm could promote the existing 10,000 pilot entries. It displayed pilot matches for 27 prompts. The JS arm used the launcher's simulated missing-Python branch, including the failed local request. Time spans form submission to first result DOM update after load, excluding second-page collection. P95 uses nearest rank. One pass per final arm. Top 20 checks cover recorded adult/software labels, strict prices, four-person fit and recorded killing exclusions where requested. No guarantee for unrecorded content.

In exploratory Chrome runs, M4 adaptive weights scored 32.22% recall and 20.88% NDCG. Fixed lexical/vector shares of 40/60 scored 32.22% and 21.11%, 50/50 scored 32.22% and 21.41%, and 60/40 scored 28.89% and 22.24%. With adaptive shares, a uniform 20% review cap without the low-count discount scored 20.00% and 12.58%. No prior scored 17.78% and 8.59%. Each had one empty result. Selected equal shares for best NDCG at maximum measured recall. Kept M4's capped log volume prior and low-count prose discount. No special adult ranking. The same small, incomplete judgments informed tuning and evaluation. Unjudged hits score zero, and the pilot contains all reference IDs.

### Separate probes

First seven rows are keywords. Last eight are unjudged prompts, excluded from scoring. These are the first five titles as displayed, in order.

| Query | Live hybrid | JS only |
| --- | --- | --- |
| zombie | Zombie Friday · Run!ZombieFood! · Space Robot Samurai Zombie Slayer · Zombie Simulator · Zombie Commando 3D | Left 4 Dead 2 · The Forest · Unturned · DayZ · Project Zomboid |
| vampire | DARK · Legacy of Kain: Defiance · Vampire Hunters · Bloodbound: Vampire Hunters · Renfield: Bring Your Own Blood | Vampire Survivors · V Rising · Vampire: The Masquerade - Bloodhunt · CODE VEIN · Vampire: The Masquerade - Bloodlines |
| dinosaur | ARK: Survival Ascended · Dimetrosaur · ARK: Survival Evolved · VR Pterosaur · Scoot Kaboom and the Tomb of Doom | ARK: Survival Evolved · The Isle · ARK: Survival Ascended · Horizon Zero Dawn™ Complete Edition · Total War: WARHAMMER II |
| pirate | Pirates of Black Cove · Pirates Outlaws · Sea of Thieves: 2025 Edition · Factory pirates · Captain Morgane and the Golden Turtle | Sea of Thieves: 2025 Edition · ATLAS · Return of the Obra Dinn · Blackwake · Assassin’s Creed® Rogue |
| cooking | Overcooked · Cooking Festival · Debut Project: Cooking Café · Overcooked! 2 · PlateUp! | Black Desert · Overcooked! 2 · Core Keeper · The Hungry Lamb: Traveling in the Late Ming Dynasty · Fields of Mistria |
| detective | The Case of the Golden Idol · Detective Grimoire · Duck Detective: The Secret Salami · Detectives United: Origins Collector's Edition · Tell Me Everything | Phasmophobia · Persona 4 Golden · Batman: Arkham Asylum Game of the Year Edition · Batman: Arkham City - Game of the Year Edition · Persona 3 Reload |
| platform | Cosmotica · 8BitBoy™ · Warped Continuity · Midnight Arrow · Aureole - Wings of Hope | Terraria · Geometry Dash · Hollow Knight · Fall Guys · Brawlhalla |
| something that makes me forget what time it is | Just In Time Incorporated · Time Guard - The Red Menace · Kairos'Light · Forgotton Anne · Jumpscare Simulator: System Breach | No results |
| rainy sunday afternoon vibes | I Wanna Brother · My Little Cloud - Rain and Thunder Sounds · Crystal Vibes feat. Ott. · Vibe Clicker · Cartomante – Fortune Teller | No results |
| me and the boys screaming in a dark hallway | Harthorn · Case 00: The Cannibal Boy · High School Rizz Party · LIMBO · Almost My Floor | No results |
| sad but somehow makes me feel better | World of Cinema - Movie Tycoon · The Case of the Golden Idol · Asguaard · Fear of Clowns · DOOMER'S ADVENTURE | No results |
| turn my brain off and click things | Brain Spa · Click or Wait · Purgatory · Brain · Blocked In | No results |
| feels like exploring an abandoned mall at 2am | No results | No results |
| a game that hits like a movie with tough choices | No results | No results |
| give me goosebumps without cheap jumpscares | Left 4 Dead 2 · Dying Light · GTFO · Deep Rock Galactic · Phasmophobia | Left 4 Dead 2 · Dying Light · GTFO · Deep Rock Galactic · Phasmophobia |

Hybrid filled six of eight vague prompts versus one for JS. Literal time and brain matches, weak emotional matches and two empty lists show that coverage overstates usefulness. Short queries can promote obscure pilot games over stronger catalog results. Do not extrapolate speed or quality to the full catalog.

### Verification and handoff

- npm test passed 116/116. Chrome verified default adult hiding, explicit opt-in and reset, a stalled request beyond 3.5 seconds, recovery on retry, saved-only results, title/price Sort and Best match restoration, reviewed four-player co-op, price caps, recorded jump-scare exclusions across titles, tags and summaries, and stopped-service JS fallback. The comparison also exercised startup with Python unavailable. No catalog rebuild, dependency changes, re-embedding or deployment. Cost $0.
- The Pages workflow is manual and public-only. Hosted execution and clean-machine setup were not tested. Keep private data outside the static assets.
- Full-catalog readiness remains unproven. Measure resource needs and evaluate held-out queries before deciding whether to scale.

## Milestone 6

**Decision — retain the 10k pilot.** The local machine appears to have room for a separate candidate, but responsiveness and relevance remain open. Stop for approval before any build. No dependencies, downloads, paid calls, embedding generation, catalog changes, index changes or expansion in M6. Cost was $0.

### Read-only evidence

Windows, existing Python 3.12.14 in `night/semantic/.venv/m2`, offline cached encoder, one process. Opened `server.Pilot()` without starting HTTP. The hybrid table and unique AppID map both counted 10,000, including all 75 frozen IDs. FTS and IVF Flat each reported 10,000 indexed and zero unindexed rows. File lengths totaled 4.36 MB for games and 53.58 MB for hybrid. The separate model cache was 67.18 MB. The host reported 34.05 GB physical RAM, 18.27 GB available and 697 GB free disk at sampling. Units are decimal.

Windows process working set rose from 98 MB after imports to 299 MB after pilot initialization, peaking at 328 MB during startup and 342 MB through probing. Recursive Python object sizes with shared objects counted once were 8.49 MB for rows and 6.10 MB for text. The hybrid Arrow table was 21.22 MB. These overlap process memory.

For each limit, replayed the first 31 stored vectors in table order through exact cosine with `bypass_vector_index()`, selecting AppID and distance, converting to Python lists and sorting by distance then ID. Discarded the first per limit. Median / nearest-rank P95 over 30 warm calls were **15.18 / 21.42 ms** at 100 and **27.83 / 31.24 ms** at 10,000. This isolates vector work. It excludes query encoding, FTS, eligibility, fusion, transport and rendering. Sequential self-matches on warm data cannot establish user latency.

### Capacity scenarios

Use the documented 215,492 games in BUILD.txt, without scanning catalog files. Multiply row costs by 21.5492. These planning ranges are sensitivity scenarios, not confidence intervals or measured production limits.

| Resource | Estimate and assumptions |
| --- | --- |
| Disk | 384 float32 values per game give 331 MB raw. The same two-table layout at 57.94 MB × 21.55 gives 1.25 GB **including** vectors and indexes. Allow 0.9–1.9 GB at 0.7–1.5× average bytes per row, plus existing environment, model and pilot. Reserve 6 GB free for candidate, staging and temporary files. Compression, vocabulary and retained versions can change this. |
| RAM | Projected Python rows and text total 314 MB, plus roughly 285 MB if the remaining startup footprint stays fixed. One full Arrow materialization adds about 457 MB. Budget 1–3 GB for one service including caches, sorts and copies. For a build reserve 4–8 GB for source dictionaries, duplicated text, Arrow, NumPy, verification lists and index scratch. This is a provisional allowance without a measured build peak. Measure browser and Node separately. |
| CPU build | M2 took 205.49 s for 10k with eight encoder threads, about 49 games/s. A fresh full pass at that rate takes 73.8 min. At half to double throughput allow 37–148 min for embedding, plus a provisional 15–60 min for preparation, writes, indexes and verification, roughly 1–3.5 h overall. Token lengths, padding, CPU contention and index construction dominate uncertainty. Pilot titles and tags alone covered 3,166 rows without descriptions. |
| Warm latency | Linear vector P95 scenarios give 462 ms at depth 100 and 673 ms exhausting candidates. Budget, exclusions or players can trigger full materialization and sorting, which may grow faster than linearly. For browser P95, keeping M5 JS time fixed and scaling the entire hybrid increment gives 138 + (268 − 138) × 21.55 ≈ 2,940 ms. If only 10% of that increment scales, about 535 ms. These are illustrative 0.5–3 s scenarios. Differences of percentiles cannot isolate components. Cold reads and queued requests could exceed the 3.5 s browser timeout. |

### Resolve before expansion

- `semantic/build.py` writes a 15.48 MB IvfFlat index (about 334 MB extrapolated) that `search.py` bypasses. Decide whether to omit it in a future separate build or test approximate recall against exact search first. Leave the pilot intact.
- `semantic/server.py` uses single-threaded HTTPServer. The parent watcher does not parallelize searches. Measure queue delay, cancellation and memory with overlapping requests before choosing bounded concurrency.
- `public/discovery.js` regexes and `semantic/search.py` adult/software lists duplicate policy. For example, JS matches “adults content” while the Python set omits it. Add shared parity cases including title rules before consolidating. JS remains authoritative.

### Proposed held-out evaluation

1. Freeze a new private set before tuning. Collect 60 unseen vague prompts balanced across mood, social play and mechanics, 60 exact labels sampled evenly from low, middle and high loaded frequency bands, and 30 adult-intent prompts with recorded eligible positives plus 30 neutral controls. Exclude prior prompts, paraphrases and tuning families. Keep the frozen 30 and M5 probes separate for regression only.
2. Compare JS only, unchanged M5 and each approved candidate in randomized paired Chrome runs on identical catalog, summaries, settings and hardware with remote art off. Exercise exact labels via typing and picker separately. Replay adult and neutral cases off, explicitly on, then reset, including service failure. Opt-in changes eligibility only. Include known-empty combinations and budget, exclusion, verified player, saved-only and explicit Sort cases as separate controls.
3. Pool unique top 20 IDs per prompt across arms plus independent eligible samples outside the pilot. Two reviewers blind to rank and arm grade 0 unrelated, 1 partial, 2 strong. Adjudicate differences and freeze before scoring. Report actual titles, empties, judged coverage, macro NDCG@10 and pooled Recall@20 (grades ≥1) per slice. Pool recall is incomplete. Use the full JS-eligible exact label set for tag precision and possible hit counts. Report zero-positive cases separately. Use paired 95% bootstrap intervals by prompt family. If results are inconclusive, hold and collect fresh cases. Never tune on the holdout.

### Proposed rollout and gates

- First validate fallback and the evaluation harness at 10k. After separate approval per build, use isolated versioned candidates at 25k, 100k, then full size, sampled by review and description coverage without forcing relevant IDs. Verify source revision, unique IDs, row counts and index coverage. Refit estimates after each stage. Use separate development cases at intermediate sizes and reserve the sealed evaluation for the locked final candidate.
- Require vague NDCG@10 at least 5 percentage points above M5 with paired lower bound above zero, pooled recall no lower than M5 and ≤10% empty on answerable prompts. Require 100% picker precision, typed tag precision@10 ≥95% and no regression versus JS, counting missing slots against available positives. Require zero recorded adult leaks off or after reset, ≥95% top-10 hit rate on answerable adult prompts when enabled and no neutral NDCG drop over 2 points versus M5. Missing labels remain unknown.
- Require zero hard-filter violations and full regression passes for JS fallback, Sort, library, Crew, accounts, invites, voting and opt-in art. Measure submission to first DOM update over five cold starts and three warm passes per arm, single and four simultaneous clients. Require warm P95 ≤750 ms solo and ≤1.5 s overlapping, no timeouts, service peak ≤3 GB, build peak ≤8 GB and candidate disk ≤1.9 GB. Record cold readiness separately.
- Keep any passing candidate local and opt-in. On any failed gate halt promotion, stop the candidate, restore the previous launcher and untouched 10k path, then verify size, default hiding, Sort and stopped-service JS fallback. Use JS alone if pilot checks fail. No automatic promotion or deployment.

### Cleanup

Removed the test-only currentDeals ranking stub, its dedicated helpers and four obsolete tests. Shared group pricing and its safeguards remain. Updated BUILD.txt to reflect the public repository.

Node 24.24.0 passed 112/112 tests. M6 did not rerun Chrome or score new queries.

## Milestone 7

**Hold at 10k.** Main fast-forwarded to `94e5cc1`. The separate 50k candidate lost 18.89 percentage points of Chrome recall and 14.40 points of NDCG. Latency rose despite unchanged equal fusion and review weights. The service-only comparison also regressed. No full build, deployment, dependency change or paid call. Cost was $0.

### One verification pass

| Arm | Recall@20 | NDCG@10 | Empty | Mean ms | P95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| M5 Chrome 10k, historical | 32.22% | 21.41% | 3.33% | 100.09 | 268.30 |
| M7 Chrome 50k | 13.33% | 7.01% | 3.33% | 163.60 | 475.60 |
| M7 service 10k | 27.78% | 18.31% | 3.33% | 39.39 | 58.60 |
| M7 service 50k | 12.22% | 6.23% | 0% | 107.96 | 219.13 |
| Held-out exact labels, 10k service | 26.32% | 73.55% | 0% | 33.78 | 36.16 |
| Held-out exact labels, 50k service | 6.65% | 72.57% | 0% | 81.95 | 89.69 |

First four rows use the frozen 30 with incomplete binary judgments and all references forced into the sample. They were used for earlier tuning. Chrome measures submission to first DOM update across the full catalog with local summaries, remote art off and JS eligibility. Pilot matches appeared on 28/30. Only “Something scary to play with three friends” was empty. Service rows time warm Python rank calls with query embedding, outside parsing, HTTP and rendering. Only “Give me goosebumps” was empty on 10k. P95 is nearest rank.

The separate label check locks 20 hash-selected labels per 10k frequency tercile before ranking. Both arms had 56 answerable queries. Software Training, Audio Production, NSFW and Nudity had no eligible positives under default settings and were excluded. All eligible exact tag assignments in each pilot count as positives. Larger pools increase the recall denominator while results are capped at 20. No independent human-graded holdout was available. Tag overlap cannot establish vague-query quality.

Node 24.24.0 passed 112/112. The Python 3.12.14 harness verified 50,000 distinct AppIDs, zero duplicates, 75/75 references, one FTS index covering 50,000 rows and no vector index. Five loopback handlers crossed a barrier and returned 200 JSON in 164.75–199.45 ms, with no dropped requests. The shared tag/title policy matched on 50,000 rows plus six edge cases across four settings. Adult and software opt-ins followed the ordinary review and fusion formula. The synthetic interruption recovered 8 committed rows and computed the remaining 9, matching the uninterrupted 17 exactly. A Windows memory-handle error was fixed before timing. An initial test incorrectly assumed opt-in could never shift ranks. The corrected check recomputed scores for each eligible pool. Only affected or unfinished checks were resumed.

Zero hard-filter violations in Chrome and service probes. The service checked all returned IDs for horror under $15 (188), adventure excluding horror and shooters (190), four-player multiplayer (10), four-player multiplayer under $60 without horror (6) and adventure under $0 (0). The two player probes took 621.91 and 656.49 ms. Coverage depends on recorded metadata.

### Chrome spot checks

These seven probes appeared in M5. They remain separate from the scored queries. Titles are in displayed order.

| Query | First five |
| --- | --- |
| zombie | Rage Against The Zombies · Zombie Apocalypse · Zombie Friday · The Zombie Neighborhood · Survival Zombies The Inverted Evolution |
| vampire | Cute Bite · DARK · Vampire's Kiss · Voltaire: The Vegan Vampire · Vampire: The Masquerade - Bloodlines |
| dinosaur | VR Dinosaur Hunter · Animals Memory: Dinosaurs · Dino Delivery · Dinosaurs A Prehistoric Adventure 2 · Dinosaur Forest |
| pirate | Virtual Pirate VR · Save the Pirate: Sea Story · Pirates of Black Cove · Like a Dragon: Pirate Yakuza in Hawaii · Robot Pirates |
| cooking | Cook For Love · Mary Le Chef - Cooking Passion · Enkindle · All Hail The Cook-o-tron · Chefs Together |
| detective | Cat Detective Albert Wilde · Detective Agency Gray Tie 2 - Collector's Edition · Detectives United: Origins Collector's Edition · Detective Montgomery Fox: The Revenge of Victor Draven · Detective Grimoire |
| platform | Platform Challenge · Platformity · Disconnect · Bargain Platformer · White platform |

Six of eight unjudged M5 vague probes returned hits. “feels like exploring an abandoned mall at 2am” and “a game that hits like a movie with tough choices” remained empty.

### Build and capacity

Revision 66, 2026-12-02 catalog. The review-stratified sample matched description coverage (68.36%) and the share with 1,000+ reviews (3.29%). The original 10k database remains unchanged. The staged table uses exact cosine and stores metadata once. Windows denied the first manifest commit after about 589 seconds. Recovery reused all 50,000 embeddings with zero pending and completed setup, reload, indexing and verification in 3.58 seconds. Allow about 593 seconds of active build time including the failed write, about 10 minutes elapsed including retry. M2 reported 205.49 seconds for embedding alone. The initial builder peaked at 827 MB through the failed write. The retry peak was not sampled.

Decimal file sizes were 96.65 MB for the active candidate, 114.34 MB for SQLite checkpoints and 92.07 MB of isolated failed-write scratch under the ignored environment. Original 10k was 57.94 MB including two tables and IVF. Python peak working set through frozen calls was 350 MB on 10k and 559 MB on 50k, rising to 879 MB during five overlapping 50k requests. Browser and Node memory excluded.

**215,492 planning only.** At 4.31× the staged rows, expect about 43 minutes of CPU build time at observed throughput. Allow 30–90 minutes for throughput variance and retries. Budget 4–8 GB build RAM (linear peak about 3.6 GB), 1.4 GB solo service and about 2.8 GB overlapping (linear 10k–50k peak trend plus scaled concurrency increment). Allow roughly 417 MB active DB and 493 MB checkpoints plus temporary files. Extending the 10k–50k Chrome deltas linearly gives about 426 ms mean and 1.33 s P95. Scaling all of 50k P95 gives 2.05 s. The slow combined probe could approach 2.83 s before rendering. These are scenarios from small samples. Constrained full sorts and concurrent requests could exceed the 3.5 s deadline. Both Chrome projections miss the 750 ms solo gate.

### Exact Milestone 8 prompt

> Project Hop On Da Game Bro. Start with git status, git pull --ff-only, AGENTS.md and PROGRESS.md. Branch codex/m8-relevance from verified codex/m7-staged-50k. Keep the default 10k service and existing 50k smoke candidate read-only. Do not build, re-embed, change indexes, deploy, merge or run 215k. Stay offline and at $0 with the existing Python 3.12 m2 environment and dependencies. Diagnose 10k versus 50k losses by separating lexical and vector candidate coverage, filter attrition, fusion, review weighting and final JS promotion. Profile constrained sorting and overlapping requests. Use separate development prompts for general fixes. Never tune on frozen queries or holdouts, hardcode games or special-case queries. Preserve the frozen fixture, binaries, visual design, JS fallback and filters, explicit Sort, Crew, invitations, ranked voting, accounts and opt-in artwork and 18+ behavior. Prepare the M6 blinded evaluation and report missing judgments explicitly. Run one paired verification pass with npm test, staged.py, Chrome benchmarks, concurrency, fallback, parity, hard filters, resource measurements and git diff --check. Record actual top fives and empties, compare against M5 and M7, and apply the M6 gates. Update AGENTS.md, PROGRESS.md and README.md. Commit and push verified changes only to the M8 branch, excluding local data. Stop before any expansion.

## Milestone 8

**Hold expansion.** Started from remote-verified codex/m7-staged-50k at fdbe2c0. Reused the local 6215759 tracing harness and adapted its retrieval experiment to retain k = 60. Both databases stayed read-only. No build, embedding run, index change, promotion, deployment or 215k run.

### Paired Chrome measurements

Each row uses the same 30 frozen queries, first DOM update latency, nearest-rank P95 and top 20 across two pages. One pass per arm. M7 rows replay the original browser and ranker with tracing instrumentation. The last three rows use the same cleaned production parser. These are exposed, non-exhaustive binary judgments. A zero-hit list may still contain useful unjudged games.

| Browser and pilot | Recall@20 | NDCG@10 | Empty | Mean ms | P95 ms | Violations |
|---|---:|---:|---:|---:|---:|---:|
| M7 replay 10k | 32.22% | 21.41% | 3.33% | 111.08 | 308.40 | 0 |
| M7 replay 50k | 13.33% | 7.01% | 3.33% | 199.05 | 587.50 | 0 |
| M8 default 10k | 27.78% | 17.85% | 6.67% | 110.63 | 385.40 | 0 |
| M8 control 50k | 11.11% | 4.67% | 3.33% | 195.19 | 526.30 | 0 |
| M8 wide 50k | 28.89% | 24.39% | 3.33% | 186.25 | 495.20 | 0 |

All arms asked for clarification on “Something scary to play with three friends”. M8 10k also returned nothing for “Give me goosebumps”. Wide recovered 15.56 recall points and 17.38 NDCG points over historical 50k. It trails historical 10k by 3.33 recall points. Removing shortcuts and aligning query parsing changed the baseline. Faster wide timings in this pass do not establish a speedup.

### Exact stage accounting

Counts are query–AppID pairs among 89 judgments over 75 unique games. L and V overlap. Raw counts are above-floor hits in fetched lists. Unconstrained lists stop at the retrieval depth. Constrained lists scan the pilot. Hard counts rejections actually visited. Cut combines weak peaks and depth truncation in the original traces. All M8 cut losses were depth and zero were weak peaks. No additional judged hits were lost to text exclusions. Offline replay asserted the full ordered service response for every captured request.

| Arm | L | V | Union | Neither | L kept | V kept | Hard | Cut | Eligible union | RRF top 20 | Review top 20 | Chrome top 20 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| M7 10k | 27 | 32 | 42 | 47 | 21 | 23 | 5 | 3 | 34 | 12 | 25 | 29 |
| M7 50k | 15 | 14 | 25 | 64 | 12 | 8 | 2 | 5 | 18 | 2 | 10 | 12 |
| M8 10k | 27 | 32 | 42 | 47 | 21 | 22 | 6 | 3 | 33 | 13 | 25 | 25 |
| M8 50k control | 15 | 16 | 27 | 62 | 12 | 9 | 3 | 5 | 19 | 3 | 11 | 10 |
| M8 50k wide | 27 | 33 | 43 | 46 | 21 | 26 | 6 | 3 | 34 | 4 | 26 | 26 |

| Arm | Fusion lost / gained | Review lost / gained | JS lost / gained |
|---|---:|---:|---:|
| M7 10k | 22 / 0 | 0 / 13 | 1 / 5 |
| M7 50k | 16 / 0 | 0 / 8 | 0 / 2 |
| M8 10k | 20 / 0 | 0 / 12 | 1 / 1 |
| M8 50k control | 16 / 0 | 0 / 8 | 1 / 0 |
| M8 50k wide | 30 / 0 | 0 / 22 | 1 / 1 |

The original 50k candidate lost 17 raw pairs and 16 eligible pairs net versus 10k. Fixed depth let more competing matches displace relevant games before fusion. RRF alone placed 12 judged hits in the top 20 at 10k and only two at 50k. Review weighting restored fewer hits and JS contributed two fewer net hits. These sequential counts share candidates and depend on earlier stages.

M8 wide raises channel depth from 100 to 500. It keeps exact cosine, relevance floors, equal shares and RRF k = 60. The eligible union is ranked before truncation. Review volume multiplies the score by (1 + min(5, log10(1 + reviews)))², bounded at 36×. Missing counts receive no boost. This can favor mainstream games. Wider retrieval recovered 15 eligible pairs over control. Only one extra hit reached the unboosted top 20. With the prior, 15 more reached the service top 20. Chrome retained all 25 default hits and added one. JS dropped one service hit for the ambiguous party size and added one via local results on the crop-growing prompt.

### Actual 50k wide top fives

The first seven rows are keyword checks. All 35 slots had recorded reviews, with at least 100 reviews and majority-positive sentiment for at least three games per keyword. Two slots had more negatives than positives. The following eight are separate vague prompts. Neither set enters the frozen metrics.

| Prompt | Chrome top five in order |
|---|---|
| zombie | Survival Zombies The Inverted Evolution · Run!ZombieFood! · Zombie Panic! Source · Resident Evil 4 · Zombie Army 4: Dead War |
| vampire | Vampire: The Masquerade - Bloodlines · Vampire: The Masquerade - Bloodhunt · Vampires' Melody · DARK · Castlevania: Lords of Shadow 2 |
| dinosaur | ARK: Survival Ascended · Dinosaur Forest · ARK: Survival Evolved · Jurassic World Evolution 2 · Mesozoica |
| pirate | Sea of Thieves: 2025 Edition · Like a Dragon: Pirate Yakuza in Hawaii · ATLAS · LEGO® Pirates of the Caribbean: The Video Game · ONE PIECE: PIRATE WARRIORS 4 |
| cooking | Overcooked! 2 · Overcooked · PlateUp! · Kebab Chefs! - Restaurant Simulator · Overcooked! All You Can Eat |
| detective | The Case of the Golden Idol · Detective Grimoire · Unheard - Voices of Crime · Perfect Crime · Master Detective Archives: RAIN CODE Plus |
| platform | The Pedestrian · 1 Screen Platformer · Find You · Octahedron: Transfixed Edition · Environmental Station Alpha |
| something that makes me forget what time it is | The Silent Age · Quantum Break · Forgetful Dictator · Forgotten, Not Lost - A Kinetic Novel · Time Idle RPG |
| rainy sunday afternoon vibes | VRChat · News Tower · Progressbar95 · Raindrops · They Can't Stop All Of Us |
| me and the boys screaming in a dark hallway | Bulb Boy · Life Gallery · INSIDE · Harthorn · Sally Face - Episode One |
| sad but somehow makes me feel better | Cats are Liquid - A Better Place · Orcs Must Die! Unchained · Only Climb: Better Together · Nihilumbra · The Case of the Golden Idol |
| turn my brain off and click things | Tap Tap Infinity · Serena · Escape Lala - Retro Point and Click Adventure · The Next BIG Thing · Big Brain Wolf |
| feels like exploring an abandoned mall at 2am | Empty |
| a game that hits like a movie with tough choices | Empty |
| give me goosebumps without cheap jumpscares | Liquidators · FROSTBITE: Deadly Climate · Higurashi When They Cry Hou - Ch.2 Watanagashi · Higurashi When They Cry Hou - Ch.4 Himatsubushi · 弹幕音乐绘 ～风雷幻奏曲～ / Barrage Musical  ~A Fantasy of Tempest~ |

### Failures and checks

These 15 frozen prompts had no judged hit in the wide top 20, including the single empty result.

- I want a game with beautiful graphics and a great story
- Give me goosebumps
- A game that will make me cry
- I want to sneak past guards without killing anyone
- A brain teaser
- Something scary to play with three friends
- I want to feel like a cowboy riding through the wilderness
- I want to be terrified of what is hiding in the dark
- Something where dying makes me stronger for the next run
- I want to explore a ruined world and fight enormous bosses
- I want a good story under $30
- Something cozy under $15
- A scary game under $15
- Let me explore the ruins of a lost civilization
- Something that feels like playing a movie

- Static grep and the executable source guard found no legacy title, ID or mood shortcuts in public JS or semantic Python and JS. The guard checks known literals and ID patterns. It cannot prove generalization. Catalog facts, mode limits, competitive overrides, visual evidence, sample data, reviews and artwork IDs live in catalog-data.json. Synthetic unseen titles and tags test one-edit matching and initials.
- JS owns query stripping, flags, exclusions, recorded content, player evidence, mention matching and price checks. Python runs the JS predicates through a local Node child and shares one ranking implementation between offline and HTTP use. The browser still applies picker, saved library and Sort. JS spelling suggestions require confirmation. Story comparison now requires explicit indexed traits.
- npm test passed 115/115. Updated legacy assertions that required canned mood answers, title-specific boosts or a genre refusal. Preserved the frozen fixture. The unchanged standalone search-bench.mjs failed 2 of 28, “I want to explore an abandoned town with no jump scares” and “a story that makes you feel alone without being scary”. The former conversational story shortcut and automatic mood mappings are no longer guaranteed.
- hybrid.py and staged.py passed. Five synchronized HTTP calls returned 200 in 251.95, 236.30, 269.04, 263.90 and 264.11 ms. Browser and Python bridge agreed on 50,006 rows × four adult/software combinations. Zero hard-filter violations. 50k contained all 75 references and 50,000 unique indexed rows. Both Chrome smoke runs passed timeout recovery, stopped-service fallback, price, exclusion, co-op, saved-only, explicit Sort, adult reset and art opt-in checks. Private launcher startup passed with a dummy binding and no provider request. git diff --check passed.
- M6 remains incomplete. No sealed judgments or independent reviewer sheets were evaluated. Repeated cold and warm four-client measurements and aggregate memory including the JS child remain outstanding. Keep the candidate smoke-only.

### Exact Milestone 9 prompt

> Project Hop On Da Game Bro. Start with git status, git pull --ff-only, AGENTS.md and PROGRESS.md. Branch codex/m9-blind-eval from verified codex/m8-dehardcode-relevance. Keep 10k default, 50k wide smoke-only and both databases read-only. Lock ranking and follow the zero-tolerance anti-hardcoding standard. Use existing offline Python 3.12 m2 and Node dependencies at $0. Validate M6 paired Chrome collection, randomized blinded pools, two-reviewer adjudication, coverage and family bootstrap scoring with synthetic data. Inventory missing private inputs and judgments. Never invent grades, expose holdouts or tune on them. Measure cold and warm solo and four-client latency, including the JS eligibility process. Report unresolved M8 failures separately. Preserve frozen fixtures, JS fallback, filters, Sort, accounts, Crew, invitations, voting and opt-ins. Run M8 regression checks and git diff --check. Update AGENTS.md, PROGRESS.md and README.md. Commit and push verified changes only to codex/m9-blind-eval, excluding local data. No build, re-embedding, index changes, promotion, deployment, merge, expansion or 215k run.

## PR 2 cleanup on e64cd2f

The cleanup retains M8's shared JS eligibility and catalog-based title and spelling resolution. PR 2 keeps the default depth and offset at 100 and 60. The smoke-only wide profile uses depth 500 and offset 150 as in acfe576. The M8 wide measurements above used offset 60. The staged reference calculation now checks the PR profile. No new live pilot scores were measured.

- Node 24 passed 119/119, including a saved-library check that retrieves eligible matches outside the global top 20. The local artwork manifest matches all 40 files. Static checks found none of the prohibited title, typo, mood or ID shortcuts. Python 3.12 matched acfe576 for ordered IDs and traces in 16 fixed-input comparisons across two sizes, two profiles, single and multi-term queries, with and without blocked terms. These checks used synthetic candidates.
- Browser-only Chrome exercised the original ten prompts, Start fresh and eight further rewordings. Both four-player horror requests returned five matches, led by Deep Rock Galactic. Two-player co-op returned 22 with couch support unchecked. Short, City Builder and Souls-like returned 1,769, 1,581 and 1,189 respectively. The missing reference returned no invented matches and offered free Building or Survival searches. The broad request returned popular multiplayer games led by Counter-Strike 2. Twenty additional parser variations were checked separately.
- Changed two rejection expectations. In quality.test.js the budget remains strict while the unsupported mood stays unchecked. In search-index.test.js exploration results stay in the unknown list with jump scares unverified and unsupported scenery disclosed.
- The separate frozen 30 browser-only run at 4814262 scored 14.44% Recall@20 and 10.20% NDCG@10 with 11 prompts containing a judged hit. The sole empty prompt was “I want to solve a mystery by piecing together clues myself”. Popular fallback improves coverage but can return unrelated games. These are exposed regression results, separate from the live hybrid tables above.
- No build, deployment, embedding, index change or pilot expansion. Cost was $0.
