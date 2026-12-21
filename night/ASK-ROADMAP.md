# Ask follow-up

This checkpoint applies to the runtime files exported from be7eef9. Keep the full integration history when applying the patch.
Run node --test test/ask-browse.test.js and python test/ask-browse.py from night with Playwright and Chromium installed.
The browser check uses a local static server with provider access disabled.

Later cosmetic work includes time-of-day and crew-count greetings such as “Welcome, night owl” and subtle motion respecting reduced-motion preferences.

## Browse checkpoint

Based on ea74fd5 on the runtime-only verification snapshot. The original integration/windows Git history remains a separate recovery task. Apply the cumulative patch to the original be7eef9 tree when available. Never publish the shortened history.
Search pages show ten games at a time. Repeating a query returns to the first page in normal order. Shuffle permutes the current result set once, and submitting a query starts another session. Crew-specific budgets keep their group scope.
Later milestones include local opt-in For You preferences, review ingestion with source and freshness checks, rotating greetings and subtle animation. The current catalog has no review score or count.

## Best Reviewed

Built on the aface24 recovered runtime. The earlier deferral of reviews is superseded for four titles only. The static cache in public/review-data.js contains counts and UTC retrieval times from four anonymous HTTP 200 responses. There is no background refresh, live review badge, ownership import or model call. Keep dated snapshots visible, and require a fresh validated response before replacing one. Missing data stays unknown. Synthetic counts are used only in isolated tests. See REVIEW-IMPORT.md for offline validation.

[Valve GetAppReviews](https://partner.steamgames.com/doc/webAPI/IUserReviewsService?l=english#GetAppReviews) documents GET https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/ with input_json. Only appid is required. Our four calls used numeric appid, languages ["all"], num_per_page 1, review_type 0, purchase_type 0, day_range 0 and omitted cursor. Helpful order and filtering off-topic activity are defaults. Read response.query_summary on page one with all review types. Count Steam purchases across languages. Check total_positive plus total_negative equals total_reviews. Discard individual reviews and author data. Anonymous responses may be cached by Valve for ten minutes. Anonymous calls share a lower limit. Stop on 429. An associated publisher key is optional for higher limits. Do not send the local ownership key. The legacy store appreviews endpoint is deprecated. Recheck data redistribution terms before any public release.

SteamIntel catalog.py supplied the 500-review threshold, descending positive percentage and review-count tie break. We keep smaller samples and unknowns in original order after ranked titles. load_reviews.py samples helpful English excerpts, unsuitable for an aggregate. No excerpts or secondary datasets were imported. Horror includes Left 4 Dead 2, Deep Rock Galactic, Lethal Company and Phasmophobia. All carry the Horror bit. Deep Rock Galactic illustrates broad secondary tagging, so the count is not independent genre verification.

## Next pricing slice

[Valve IStoreService](https://partner.steamgames.com/doc/webapi/IStoreService) documents price_change_number as a possible change signal only. First confirm a permitted source of actual US Steam offers with caching and display rights. Until then retain dated estimates and direct Steam links. Follow prices.sql bounds of 0–100 percent. Require AppID, package and edition, region, currency, original and current integer cents, availability, sale period, source URL and observation time. Validate equivalent editions, currency, arithmetic and freshness before claiming a sale. Separate Biggest Discount from Best Games on Sale, which needs sufficient reviews too. Defer seasonal discovery and wider ingestion.

## Genre blending

Based on the recovered 9bb0e4b review checkpoint. The original night/export.py sets one bit per exact game_tag name. All 23 genre and theme bits in this snapshot are populated. The seven earlier bits describe play modes and free access. No source tags were added. Funny is the explicitly labeled broad proxy for Comedy. Party Game is independent. Excluding PvP removes known PvP tags without certifying absence of PvP modes.

Action + Horror + Comedy yields 1,131 exact tag intersections. Adding no PvP leaves 1,015. Lethal Company and Wallpaper Engine both have all three bits, demonstrating the need for trusted product type and primary genre data. Next investigate authorized, versioned Steam product type and ranked tag metadata with attribution and refresh dates, and measure coverage before treating Comedy as distinct. Keep the separate pricing plan above and four dated review summaries until coverage expands.

The picker uses the same required tag list as typed Ask. Close matches require explicit selection of one tag to omit and keep exclusions, ownership, player count and price constraints. Run node --test test/*.test.js and python test/ask-browse.py from night.

## Current Deals · Windows verification

Based on b668ead. Browse → Current Deals works locally with no AI. The shipped quote list and validated package map are empty. There is no price network request, background refresh, seller integration or purchase flow. Users can open Steam specials themselves. Catalog USD prices, missing-copy estimates and event participation never populate the Deals list. No marginal group total is shown because there is no verified current package quote or separate proof of required purchases.

### Source review

- The handoff's prices.sql stores daily USD price, observation time and bounded discount percent by AppID. updater.py uses best_purchase_option from steam_api.py and keeps the newest observation. data_import_script.py converts cents to USD and defaults missing discounts to zero. The compact catalog retains neither a package identity nor a discount observation. Do not infer a sale from it.
- [Valve seasonal sales and festivals](https://partner.steamgames.com/doc/marketing/upcoming_events) include four seasonal sale events and Next Fest showcases of upcoming games and demos. [Themed sale events](https://partner.steamgames.com/doc/marketing/upcoming_events/themed_sales) allow participation without a discount.
- [IStoreService GetAppList](https://partner.steamgames.com/doc/webapi/IStoreService) provides a change signal only. A change number cannot establish a price. [ISteamEconomy GetAssetPrices](https://partner.steamgames.com/doc/webapi/isteameconomy) concerns in-game items. The legacy IStoreBrowseService/GetItems documentation path redirected to Valve's documentation home. No documented, permitted anonymous US package quote route was verified for this build. Do not query the legacy endpoint by assumption.
- [CheapShark API](https://apidocs.cheapshark.com/) is public and keyless. It requires User-Agent and CheapShark redirect links for tracked deals, prohibits competing affiliate links, discourages bulk caching and expects clients to respect Retry-After on 429. A future approved integration must use the provider's https://www.cheapshark.com/redirect?dealID={id} as a user-activated link only. USD and Steam AppID alone do not prove region, package contents or equivalent editions. A Steam redemption flag cannot verify seller authorization. CheapShark was not selected or queried for offers.

### Offer contract and next step

Obtain a documented feed with display and caching permission for US Steam offers, including a source-backed package-to-AppID and edition map for one-copy base games. Verify that price, availability and source URL apply to that package and market. Require integer positive base and current cents, a strict reduction, UTC observation time and optional UTC expiry. Reject unknown, full-price, duplicate, mismatched, future, expired or hour-old records. Use the earlier of one hour or stated expiry, with no stale fallback. Batch limit is 40. Do not derive a price from savings. No fixtures belong in public data.

Biggest Discount ranks relative savings then lower current price. Well-Reviewed on Sale requires at least 500 Steam reviews and 80% positive, then sorts by rate and sample size. These are product defaults. Four dated review samples remain. No seasonal boards, alerts, cross-store feeds or checkout are included.

Run node --test test/*.test.js and python test/ask-browse.py from night with Playwright Chromium. Positive sale results are fixture-tested in Node only. Chromium tests the shipped unavailable state and both sorts, followed by unchanged pagination and genre checks.

## Shared Ask pilot

This build limits sharing to current members of same-PC rooms created by the approved host with explicit sharing enabled. The server checks membership on every request. Players opt in individually. Only a bounded game-search vocabulary goes to Gemini. The app resolves validated filters against local catalog and crew data. Guests need no tester enrollment. See WINDOWS-SMOKE.md for limits and revocation.

Public access remains deferred pending separate authorization, production authentication and abuse controls, verified provider terms and eligibility, privacy review, quota enforcement and approved hosting. Next local milestones remain verified mode and offer guards followed by the final crew decision pilot.
