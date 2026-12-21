# Solo discovery

Search Games opens a selection of titles with bundled artwork. Full searches use the local catalog. No Steam login, room or model is required. Crew opens the existing board. An invite opens the corresponding room flow.

## SteamIntel lineage

The implementation adapts the team project at https://github.com/Advaith-Rajeev/steamintel. Read-only reference blobs used in this build include the following.

- tool.py 8c55732e36572b2dd12b034d34bf14ca885f8cad — title resolution, price and minimum-review parameters
- recommender.py 90ef48c84ddf571c5c466a25c483916be59dd9ae — similar_to shared-tag count and review tie-breaking
- api.py 8ddd49a34d7d22bd31f410c94369d1d392636e6a and frontend/chat.ts f6ba02cdb4d2d8ab0684f6524e6ae0fb6466f5cb — account-optional discovery and suggestion flows

The local JavaScript adaptation uses a compressed theme mask, excludes generic platform and multiplayer flags from similarity and omits the seed game. Ambiguous names request an exact title or AppID. Best match prioritizes overlap, then available reviews meeting the existing volume floor. Four titles have sourced review snapshots. Unknown reviews remain browsable unless a threshold is explicit. Delisting status, review text, personal playtime weighting, taste profiles and database analytics are unavailable in this export. Budgets use dated US catalog prices. Live price claims are unsupported.

## Ask

Start-Local remains keyless. The private launcher can pass a backend Gemini key and an approved browser identifier without Steam or a room. The existing authorization and opt-in remain mandatory for provider access. Only bounded game-search wording can leave the server. Schema-checked filters are applied locally. No model-supplied facts are accepted. The automated standalone test uses a fake provider. Keyless use and quota fallback do not need credentials.
