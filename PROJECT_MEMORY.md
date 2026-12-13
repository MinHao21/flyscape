# Flyscape project memory

Baseline updated 2026-12-13. Use Git history for exact revisions. This is a shared engineering handoff. Update changed facts here and keep run instructions in [README.md](README.md).

## Product decisions

Flyscape combines an immersive view of a flight with a personal travel journal. A traveler should be able to enter a flight number and departure date, check the suggested route and aircraft, save memories, and revisit journeys. Preserve a useful offline experience on mobile. The current release is a responsive web prototype. Native Android and iOS apps remain future work.

- Follow the B2 visual direction, dark aviation palette and legible mobile controls. The runnable app starts in `app.jsx`. The standalone `concept/index.html` is a design reference. See `design.md` and `design/b2.jpg`.
- Keep observed, manually entered, simulated and virtual data clearly distinguished. Never substitute simulated facts for a missing observation without explicit selection.
- Keep the baseline usable without provider keys or paid APIs. Review provider licensing, storage rights, coverage, quotas and cost before offering live services. Keep account credentials and future provider keys on a trusted server.
- English, Bahasa Malaysia and Simplified Chinese share `languages.js`. Some older labels and planner inputs still need localization.

## Where changes belong

| Area | Current behavior and entry points |
| --- | --- |
| Web shell and offline access | React, Vite, hash routes, Three.js and D3. `app.jsx` owns navigation, simulation and dialogs. `offline.mjs` generates a content-versioned service worker for the production build. Keep private responses out of the static cache. |
| Flight views | `Scene.jsx`, `jet.js`, `FlightDeck.jsx`, `terrain.js` and `weather.js` render a simulated MH88 trip. Preserve separate port and starboard views, seat zones, cockpit instruments, exterior cameras and the fallback for devices without WebGL2. `Atlas.jsx`, `detail.js` and `city.js` provide the world explorer, selected landmarks and optional HD scenery. |
| Journal and lookup | `Panels.jsx` and `EntryFlight.jsx` handle entries. `FlightArchive.jsx` and `observations.js` match recent adsb.lol observations locally by operating number and the departure airport's local date. Choose a leg if ambiguous. Manual correction is available. `routes.js` deduplicates mileage by category, number, date and airport pair. |
| Status | `Status.jsx`, `flight-status.js` and optional `status-api.js` implement simulated events. The local POST endpoint `/api/v1/status` returns demo matches. Device alerts require opt-in. No background delivery service exists. |
| Footprints | `Footprints.jsx` and `footprints.js` simulate travel-only, always-on and manual recording, frequent places, adaptive sampling and replay. No real GPS collection or measured battery savings. |
| Planner and games | `Panels.jsx` uses a local parser and sample fares. `Play.jsx`, `games.js`, `Room.jsx` and `rooms.js` support offline games and experimental WebRTC Gomoku with manual pairing. Peer connectivity depends on local network policy. Physical device testing remains open. |

## Data and privacy

- `public/observations.bin` is gzip JSON v1. The public build retains up to seven UTC batches. `archive/refresh.py` validates downloads and `archive/extract.py` infers likely legs. Coverage is partial. Aircraft and local times are observations. Future schedules, live positions and delay alerts need separate sources. Preserve adsb.lol attribution, ODbL access and the license notices in README.
- Sample lookup in the bundled snapshot is SQ107 on 2026-12-12, KUL to SIN. Use the archive page for examples in newer builds. Journal sources are `observed`, `demo` and `manual`. Older records can omit source. Virtual memories are a distinct journal category.
- `JournalSecurity.jsx` and `journal-crypto.js` protect `fly.journal` only after optional verified migration. Default storage is plaintext. Keep encrypted backups compatible, validate before writes and preserve existing data on storage failure. `Vault.jsx` handles booking references separately. There is no server backup, account sync or passphrase reset.
- Never put real PNRs, passenger identities, personal location histories, keys or pairing data in test inputs, screenshots, logs or shared project memory. Browser-exposed variables and published assets are readable by clients.

## Next product decisions

1. The first public beta priority is live flight status and delay reminders. Assess provider rights and cost, timestamp quality, cancellations, codeshares, delivery reliability and consent before choosing an adapter. Keep the demo usable offline.
2. Validate terrain realism, cabin perspectives, mobile thermals, performance and accessibility on real devices. A map screenshot or a desktop test cannot establish mobile performance.
3. For opt-in Footprints, design retention, export, deletion, frequent-place confirmation and background permission handling before recording real trips. Life Replay comes later.
4. Future fare search should ask clarifying questions and cite current prices. Itinerary planning should allow initial free usage, with server-enforced limits and explicit payment confirmation for more usage. No live AI, booking or billing integration is active.

## Working together

Use Node 24 and `npm ci`. Run `npm run dev` for editing. For production checks run `npm run build`, then `npm start`. Follow README for test environment variables.

- `npm test` covers core UI, flight controls, journal, settings and planner.
- `node verify.mjs` covers offline replay, terrain, Atlas, Footprints and vault.
- `node status-check.mjs` covers status, archive parsing, offline autofill and manual corrections.
- `node journal-check.mjs` covers journal validation, encryption, migration and recovery.
- `node play-check.mjs` covers games. Real peer testing is opt-in.

Check the remote before pushing. Team pull requests run checks. Private main builds deliver a repository-only artifact. Public main builds separately run CodeQL and deploy to Pages. Neither pipeline copies team changes to the other repository. See [AGENTS.md](AGENTS.md) for review priorities.
