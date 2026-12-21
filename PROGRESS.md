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
