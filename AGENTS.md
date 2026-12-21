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

## Milestone 6 decision

Keep the verified 10k service as the local baseline. M6 measured only the existing pilot. See [capacity estimates and proposed gates](PROGRESS.md#milestone-6) before planning any change. Stop for explicit approval before any build, embedding run, index change or expansion. Never overwrite the pilot. Resolve the unused IVF index, serialized requests and duplicated filters before scaling. Keep new held-out judgments separate from frozen regression data and tuning.
