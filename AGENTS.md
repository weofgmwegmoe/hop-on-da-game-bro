# Standing rules

- Use Python 3.12 in `night/semantic/.venv/m2` for the offline benchmark and optional local service. The outer venv uses Python 3.15, which lacks the required Windows ONNX Runtime wheel.
- Keep live semantic search optional, loopback-only and offline. Preserve JS eligibility checks, explicit Sort and the JS fallback. Do not rebuild or expand the verified 10k pilot without a separate request.
- Skip catalog data files and lockfiles when scanning the repository.
- Keep diffs surgical and limited to the requested task.
- Batch related edits together.
- Run one verification pass at the end.
- Keep costs strictly at $0. Never use paid APIs.
- Keep Python virtual environments, models, and LanceDB data out of Git.

- Keep night/test/experience.json frozen. Score the 30 queries separately from keyword and vague probes. Report actual titles and empty results. Never hardcode game lists, title exceptions or query-specific fixes.
- Derive labels and counts from loaded metadata. Hide recorded adult content by default. Require explicit opt-in and use ordinary relevance and review weights. Preserve JS price, player, saved-library and Sort constraints even if Python fails.
- Preserve accounts, Crew, invitations, ranked-choice voting and opt-in artwork. Keep secrets, private imports, CSVs, descriptions.bin, models, virtual environments and pilot data out of Git and Pages.
- M4 accepted. M5 Chrome baseline is 32.22% Recall@20 and 21.41% NDCG@10 with equal fusion, versus 11.11% and 11.03% JS only. See PROGRESS.md for limits. No full-catalog build authorized.

## Milestone 7 standing rules

Keep 10k as the default. On the frozen 30, Chrome with 50k scored 13.33% Recall@20 and 7.01% NDCG@10 with 3.33% empty, 475.60 ms P95 and zero hard-filter violations. Both relevance scores fell from M5. Hold expansion.

- Keep the original 10k database and launcher default. Only smoke tests may select the separate 50k candidate. Never overwrite the original. Stop for explicit approval before any further build, embedding run, index change, promotion or expansion. No 215k run.
- Keep SQLite checkpoints, generated databases, local models and private inputs out of Git and Pages. Resume only the approved candidate. Use exact cosine until a separate comparison justifies a vector index.
- Maintain tag and title policy in `night/public/content-policy.js`. Keep regex syntax compatible with JS and Python. Exercise all four opt-in combinations and concurrent HTTP requests with `night/test/staged.py`.
- Keep frozen regressions, exact-label probes and independent human judgments separate. Never tune on held-out data. See [M7 results](PROGRESS.md#milestone-7) and the [M6 rollout gates](PROGRESS.md#milestone-6).

## Zero-tolerance anti-hardcoding standard

- Never hardcode game titles, AppIDs, test-case phrases, mood regexes, or hand-typed typo lists in production code to fake search quality.
- Every search/ranking fix must be general, data-driven, and work on unseen queries and unseen games across the full catalog.
- Never duplicate ranking or filter logic across JS and Python — keep one shared source of truth.
- If a query fails without a hack, report it honestly as a failure instead of patching around it with a special case.

## Milestone 8

Keep 10k default and both databases read-only. The experimental wider 50k ranker requires the local smoke harness, HOP_TEST_50K=1 and HOP_TEST_RANK=wide. No promotion or expansion. Use the shared Python ranking path and JS eligibility predicates. Keep sourced metadata in data files. Never move search exceptions into data.

Run night/test/relevance.py for paired Chrome metrics and stage traces. Keep reports local. The frozen 30, keyword probes, vague prompts and previous exact labels are exposed regressions. Reserve fresh cases for independent evaluation. See [M8](PROGRESS.md#milestone-8).

## Catalog search checks

- Keep recognized filters when other words are unclear. Show unchecked terms. Popular suggestions are for unparsed catalog requests only. Never relax a price, exclusion, player count or saved-library constraint to fill an empty result.
- Keep party interpretation shared between browser search and semantic requests. Exercise both total group sizes and additional companions.
- Run `node --test test/*.test.js` in `night/` after changes. For a series of whitespace-only commits, run the suite once at the end. The push and pull request workflow uses Node 24.
- Keep mode evidence in `public/data/modes.js`, display facts in `public/data/display.js`, and the remaining shared facts in `public/catalog-data.json`. Check both Pages staging and the offline Chrome harness when changing imports.
