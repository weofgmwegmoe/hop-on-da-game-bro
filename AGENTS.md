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

## Milestone 8

Keep both databases read-only. Normal startup uses M5 at 10k. The wider 50k ranker requires the local smoke harness, HOP_TEST_50K=1 and HOP_TEST_RANK=wide. Keep it experimental. Never infer approval from a regression score. No promotion, build, re-embedding, index change, merge, deployment or expansion.

Use the paired test in night/test/relevance.py. The frozen 30, seven M5 keywords, eight vague probes, M7 labels and M8 development families are all exposed. Reserve genuinely fresh cases for M6. Keep private prompts, pools, grades and raw reports outside Git and Pages. See [M8](PROGRESS.md#milestone-8).
