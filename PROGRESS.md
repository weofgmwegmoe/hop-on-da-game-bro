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

## Milestone 3 — Offline retrieval quality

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
