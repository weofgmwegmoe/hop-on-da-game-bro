# Catalog labels for Windows Story

The frozen snapshot supplies 23 themes and seven features. Free to Play also requires a zero snapshot price. Excluding a snapshot label checks recorded flags and skips games without evidence in that group. This is never a content guarantee.

The version 1 public/tag-data.json supplement uses separate positive numeric genre and tag IDs, joined by Steam AppID. No exhaustive completeKinds are claimed. Excluding a partial supplemental label cannot confirm absence. Invalid supplemental files fall back to the snapshot. Crew uses the existing snapshot and mode data. Editorial evidence and developer content notices are local display data.

## Editorial review

tools/editorial.json holds the original 61 AppID decisions, 11 terms and 103 assignments. Each evidence note is an original short rationale. For each AppID the primary listing is https://store.steampowered.com/app/APPID/ (substitute the integer, also linked from game details). Use the publisher description and About This Game. public/visuals.js lists further first-party sources by AppID. The two story references also use https://www.playstation.com/en-us/games/the-last-of-us-part-i/ and https://www.playstation.com/en-us/games/the-last-of-us-part-ii-remastered/ . Reviewed 2026-12-20. Only original classifications and factual observations are added. No listing prose, retailer feed, artwork or community tag lists are redistributed.

Story Rich means a central authored plot, investigation or character arc. Emotional Story needs a specific emotional focus such as grief or a last wish. Choices Matter needs outcome consequences. Atmosphere is an editorial reading of setting, lighting, sound or mood. Cinematic Visuals requires documented camera framing in the 26 retained visual profiles. Other profiles still support visual reference queries. These judgments do not measure quality. The Last of Us story prompt uses both entries as a reference, prioritizes the emotional subset and separates possible matches. Horror checks also reject positive supplemental horror evidence. Unknown status cannot establish safety.

The optional solo display reads four separate notes in public/app.js drawn from Steam developer Mature Content Description sections for 1086940, 1091500, 1888930 and 2461850. Off on page load. No negative ratings inferred. No Crew, vote or provider data fields added.

## Pinned genre sample

Wikidata structured facts are CC0 per https://www.wikidata.org/wiki/Wikidata:Licensing . See https://www.wikidata.org/wiki/Property:P1733 and https://www.wikidata.org/wiki/Property:P136 . The query uses direct claims with English labels. tools/sample.json pins queries, responses, catalog hash and timestamp (2026-12-20T13:54:40.496888-07:00). SHA-256 7d41b41755a83e609e49bf3eabd8228f836012fc1d5228b4c3d7e516f14c7ac3.

From night run python tools/genres.py tools/sample.json candidate.json with Python 3. Compare with public/tag-data.json before promotion. For a new sample run python tools/genres.py --fetch fresh.json or use PowerShell 7 tools/fetch-genres.ps1 in a separate work copy with the existing sample moved aside. Windows native HTTPS succeeded here after Python certificate validation failed. No disabled TLS checks. Up to six sequential groups of 30 with five seconds between requests, 1000-row cap, stop on errors including throttling. Never runs on launch. Sample prioritizes editorial IDs plus Hades, local cover IDs and then low AppIDs with theme flags. It is not representative.

365 rows, 94 distinct raw English labels, 176 distinct matching AppIDs of 180 requested. Four sample IDs had no rows. The reviewed English crosswalk skips ambiguous game joins and unmapped concepts. 135 AppIDs have normalized genres, 215,357 without a normalized seed genre. Relative to editorial alone the join adds 89 distinct games, 30 terms and 178 assignments. Final supplement has 150 distinct games, 36 genres and five tags with 281 assignments. 215,342 have no supplemental assignments. Story Rich 32, Emotional Story 7, Choices Matter 4, Atmosphere 34, Cinematic Visuals 6. The overall count with any flag or label remains 206,207 of 215,492. Assignments rose from 919,471 to 919,752. No snapshot bit was changed.

## Optional local catalog

Open Genres → Import local tags and choose a UTF-8 JSON file. Reload the page to discard it. Only use reviewed public metadata with permission to use it. No account data, mature classifications or private notes. Source, revision and rights are declarations supplied by the importer, not automatic license checks.

The input object uses version 1, nonempty source, revision and rights strings, a terms array and an apps array. Each term has a positive integer id, a unique label and optional aliases (up to six). Use English letters, digits, spaces and hyphens. Leave out labels and aliases that duplicate built-in labels or use reserved filter wording. Each row has a unique numeric appId and a tags array of distinct term IDs. Set complete to true only for a documented complete list from this source. Default is partial. Unknown AppIDs are ignored. No source data overwrites the bundled files. Limits are 2,048 terms, 300,000 rows, 256 tags per row, 32 MiB compressed and expanded.

The portable test/local-tags.fixture.json demonstrates the schema with intentionally fictional assignments. Never treat it as evidence. The app never loads it automatically. To compress your own file run node tools/pack-tags.mjs input.json output.gz from night. HTAG2 is gzip JSON with a format marker, provenance, term tuples and rows of AppID delta, completeness bit and ascending tag ID deltas. This revision adapts the supplied compact format and requires explicit completeness.

Try include Souls-like exclude Boss Rush when those terms exist. Spaces and hyphens can be omitted. For explicit exclusion, only a complete provider list without that label can surface, as an unknown alternative. Even a complete source list cannot establish safety, accessibility or absence of a gameplay feature. Loaded tags stay in local search. Crew and Gemini receive no imported metadata. The independent solo story comparison uses the original public evidence only.

## Private snapshot regression

Explicit names such as include Steam Cinematic take precedence over overlapping editorial terms. The external tag pack stays separate. Local imports remain partial and session-only.

Optional browser regression: install Playwright 1.62.1 in a test workspace with Microsoft Edge already installed. Set HOP_PLAYWRIGHT to the full Playwright module directory if needed. From night run: node test/private-tag-pack-edge.cjs PATH_TO_HOP_ON_PRIVATE_TAGS_GZ. It serves static assets on an isolated loopback port with providers disabled.
