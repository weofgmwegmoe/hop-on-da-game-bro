# Approved review summaries

The release retains the four dated Steam aggregates from 0658358. They are stored in public/review-data.js. No additional review data was fetched. Only a subset of catalog games has known ratings. A minimum ignores missing scores. Best Reviewed ranks snapshots with at least 500 reviews first, followed by unranked matches.

## Source and scope

- [Valve GetAppReviews](https://partner.steamgames.com/doc/webAPI/IUserReviewsService?l=english#GetAppReviews) documents anonymous access, optional publisher keys and rate limiting. A reviewed input should contain only first-page aggregate counts for one AppID, all languages, all review types, Steam purchases, unlimited day range and default off-topic filtering. See ASK-ROADMAP.md for the original request settings. Never infer counts from a rounded percentage or ingest review bodies, author details or credentials.
- [Steam Web API Terms](https://steamcommunity.com/dev/apiterms) sections 1 and 2 tie distribution to the application and impose conditions on presentation and data handling. Anonymous API access alone does not establish distribution permission for this build. Before adding data, confirm applicable rights for Hop On and keep the approval and source evidence separately. This tool validates structure, not provenance or legal permission.
- The owner authorized reuse of team-owned [SteamIntel](https://github.com/Advaith-Rajeev/steamintel) work. No standalone LICENSE file was found at the default branch root. The reviewed updater.py blob dce9f03c7b9f171afc988f8f7fe65cb019b38bdc uses summary_filtered percent_positive and review_count. load_reviews.py blob 54b100e5f52debb7876f293d64a0891680e5d925 selects written excerpts. Neither was copied. The offline importer keeps the per-AppID update pattern with exact vote counts and a newer timestamp requirement.

## Maintainer workflow

Run `node tools/import-reviews.mjs approved.json candidate.js` from night with an unused output filename outside public. The input is an array of 1–50 records, at most 64 KiB. Each record must contain exactly these fields.

| Field | Required content |
| --- | --- |
| appid | Numeric ID in this catalog |
| observedAt | Original retrieval time in UTC ISO format with milliseconds and Z |
| source | Canonical review link `https://store.steampowered.com/app/<appid>/#app_reviews_hash` with that numeric ID |
| scope | `steam-all-languages-default-filter-v1` for the exact scope above |
| total_positive, total_negative, total_reviews | Nonnegative integers, votes sum to the nonzero total |

No network or provider configuration is used. Repeated IDs, future observations and older or equal replacements fail the entire batch. The output is a new candidate module containing validated fields only. Inspect the diff and approval evidence before replacing public/review-data.js in a development branch. Recheck pinned coverage expectations and run the normal suite, launcher and private mode checks. Never promote test fixtures. Restore the previous data module to roll back.
