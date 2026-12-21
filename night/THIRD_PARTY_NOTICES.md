# Game Night third-party references

The links below pin the revisions reviewed for Hop On Da Game Bro. Game Night implements the design ideas independently. The earlier design references below did not supply code or assets. Discovery data is credited separately.

## Discovery dataset

[Steam Games Dataset by FronkonGames, revision 66](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset/versions/66), published 2026-12-20, listed under MIT. The compact discovery file contains derived labels, counts, row dates and image path identifiers. Source project and [license](https://github.com/FronkonGames/Steam-Games-Scraper/blob/main/LICENSE.md). Publisher prose and additional cover artwork are excluded from the Git snapshot.

Copyright (c) 2022 Martin Bustos

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Ideas used in Game Night

### Steam Squad

[`HarunUYGUC/steam-squad` · `30576d9a`](https://github.com/HarunUYGUC/steam-squad/commit/30576d9ae4f81642ce9f693604c8c280f595b3be) · [MIT](https://github.com/HarunUYGUC/steam-squad/blob/30576d9ae4f81642ce9f693604c8c280f595b3be/LICENSE)

The [missing-player tiers](https://github.com/HarunUYGUC/steam-squad/blob/30576d9ae4f81642ce9f693604c8c280f595b3be/README.md#L67-L68) distinguish games one or two copies short. Game Night lets the crew filter by the person who needs a copy. A partial library leaves unlisted games unknown. The [decision wheel, vetoes and poll export](https://github.com/HarunUYGUC/steam-squad/blob/30576d9ae4f81642ce9f693604c8c280f595b3be/README.md#L77-L84) informed the random picker that excludes vetoed titles and the numbered poll text people can copy and share themselves.

### Steam Family Library

[`salah153/steam-family-library` · `f862f4ab`](https://github.com/salah153/steam-family-library/commit/f862f4abb32369c1df6e3cd3ec950bdaf61f3794) · [MIT](https://github.com/salah153/steam-family-library/blob/f862f4abb32369c1df6e3cd3ec950bdaf61f3794/LICENSE)

The [access and ownership distinctions](https://github.com/salah153/steam-family-library/blob/f862f4abb32369c1df6e3cd3ec950bdaf61f3794/README.md#L94-L96) inform how Game Night treats shared games. A player may have access without owning a copy, and a shared title may be unavailable. Installation alone cannot establish ownership. The [family lookup limitations](https://github.com/salah153/steam-family-library/blob/f862f4abb32369c1df6e3cd3ec950bdaf61f3794/README.md#L119-L121) are relevant to interpreting missing games. Game Night does not connect to that service or collect family account information.

### Augmented Steam

[`IsThereAnyDeal/AugmentedSteam` · `25f63f2e`](https://github.com/IsThereAnyDeal/AugmentedSteam/commit/25f63f2e3dc1ddfcc26631cb2aee67272a5a8956) · [GNU GPL v3](https://github.com/IsThereAnyDeal/AugmentedSteam/blob/25f63f2e3dc1ddfcc26631cb2aee67272a5a8956/LICENSE) · [GPL v3 or later declaration](https://github.com/IsThereAnyDeal/AugmentedSteam/blob/25f63f2e3dc1ddfcc26631cb2aee67272a5a8956/README.md#L52-L54)

The [contextual links](https://github.com/IsThereAnyDeal/AugmentedSteam/blob/25f63f2e3dc1ddfcc26631cb2aee67272a5a8956/README.md#L11-L16) informed direct links from game details to official Steam store pages. Game Night uses its own interface and links built from catalog AppIDs. The browser extension and its scripts are excluded.

## Evaluated and skipped

| Reference and license | Decision |
| --- | --- |
| [`node-steam/vdf` · `b2487111`](https://github.com/node-steam/vdf/commit/b2487111b034f2f518eff14e96af2f06e6b54734) · [MIT](https://github.com/node-steam/vdf/blob/b2487111b034f2f518eff14e96af2f06e6b54734/license) | The [VDF parser](https://github.com/node-steam/vdf/blob/b2487111b034f2f518eff14e96af2f06e6b54734/readme.md#L44-L45) would be relevant if a future feature needed manifest contents. Game Night extracts AppIDs from selected `appmanifest_*.acf` filenames locally. File contents stay unread. The upstream README identifies [CC BY 3.0 for its documentation](https://github.com/node-steam/vdf/blob/b2487111b034f2f518eff14e96af2f06e6b54734/readme.md#L179-L180). |
| [`ByMykel/valve-keyvalues-parser` · `d7fd8d0a`](https://github.com/ByMykel/valve-keyvalues-parser/commit/d7fd8d0a5234ef6272f871fd44f92897f3daf218) · [MIT](https://github.com/ByMykel/valve-keyvalues-parser/blob/d7fd8d0a5234ef6272f871fd44f92897f3daf218/LICENSE) | This [comparison of KeyValues libraries](https://github.com/ByMykel/valve-keyvalues-parser/blob/d7fd8d0a5234ef6272f871fd44f92897f3daf218/README.md#L1-L9) could help choose a parser if filenames prove insufficient. No online parser receives local files. Each listed library would need its own license review. |
| [`woctezuma/steam-store-snapshots` · `b9565ca9`](https://github.com/woctezuma/steam-store-snapshots/commit/b9565ca93a60c073f052ee7ec50fabbd3b6d7d79) · [MIT](https://github.com/woctezuma/steam-store-snapshots/blob/b9565ca93a60c073f052ee7ec50fabbd3b6d7d79/LICENSE) | The [batch size](https://github.com/woctezuma/steam-store-snapshots/blob/b9565ca93a60c073f052ee7ec50fabbd3b6d7d79/README.md#L32-L34) and [differences in catalog coverage](https://github.com/woctezuma/steam-store-snapshots/blob/b9565ca93a60c073f052ee7ec50fabbd3b6d7d79/README.md#L58-L65) suggest checking the data source, item types and record counts on future imports. Game Night retains its bundled dated catalog. No upstream feed, scripts or snapshots were added. |
| [`kumpmati/steam-openid-fetch` · `9593bd8f`](https://github.com/kumpmati/steam-openid-fetch/commit/9593bd8fad461746245b04ef98ea64fe034a0465) · [MIT](https://github.com/kumpmati/steam-openid-fetch/blob/9593bd8fad461746245b04ef98ea64fe034a0465/LICENSE) | The project [reports a Cloudflare compatibility problem with Steam OpenID](https://github.com/kumpmati/steam-openid-fetch/blob/9593bd8fad461746245b04ef98ea64fe034a0465/README.md#L1-L5). This warning concerns sign-in. The Steam Web API library import needs its own live test. No OpenID flow or workaround was added. |

## Existing assets

Bundled font terms are in [public/fonts/LICENSES.txt](public/fonts/LICENSES.txt). The [Game Night README](README.md) describes the existing Steam catalog, artwork and attribution. The upstream repository licenses above apply to their respective projects. They do not grant rights to third-party Steam assets.
