# Flyscape

A local-first web prototype for desktop and mobile browsers, using a fictionalized MH88 journey from Kuala Lumpur to Tokyo. Built with React, Three.js and D3. No API keys or paid services are needed.

[Live web demo](https://minhao21.github.io/flyscape/) · [3D terrain near Mount Fuji](https://minhao21.github.io/flyscape/?terrain=1&angle=Chase#Fly) · [3D Atlas](https://minhao21.github.io/flyscape/#Atlas) · [Footprints](https://minhao21.github.io/flyscape/#Footprints) · [B2 interaction concept](https://minhao21.github.io/flyscape/concept/)

![Flyscape home with a simulated Kuala Lumpur to Tokyo flight over Mount Fuji](design/home.jpg)

Flyscape explores how a traveler can follow a flight, switch camera perspectives, capture a view of Mount Fuji, and replay it later from a journal. The prototype also includes offline cabin games and a sample fare and itinerary flow.

| Experience | What the prototype demonstrates |
| --- | --- |
| Flight viewer | An interactive aircraft model, a simulated route, window seats and multiple camera perspectives |
| Travel journal | Saved views, notes, playback, trip categories and mileage |
| Footprints | Offline journey and city replay, smart places and simulated battery-aware tracking |
| Trip planning | Follow-up questions, sample fare comparisons and an editable itinerary |
| Cabin play | Solo and pass-and-play games, plus an experimental same-network Gomoku room |

## Journal flight lookup

In **Journal → New entry**, enter the flight number and the departure airport’s local date. Flyscape looks up recent observations on your device. Try SQ107 on 2026-12-12 in the bundled snapshot. The [Flight archive](https://minhao21.github.io/flyscape/#Archive) lists available dates and current examples. Choose a segment if multiple legs match. Check the route, carrier and aircraft before saving. Unmatched flights allow manual entry. Supported fictional examples require an explicit **Use demo schedule**. The optional journal field `source` accepts `observed` alongside `demo` and `manual`. Earlier entries still open.

The archive covers a subset of completed flights. Numeric airline callsigns are mapped to likely operating flight numbers. Low-altitude positions within 9 km of airports at both ends suggest the route. Times are approximate first and last observations in local time. The aircraft type comes from the observed airframe. Codeshares, unusual callsigns, gaps in reception and flights crossing midnight UTC can cause missed or inaccurate matches. Future schedules and live delays are outside this dataset. Flight numbers, dates and journal contents stay on the device during lookup.

The [downloadable derived database](https://minhao21.github.io/flyscape/observations.bin) is gzip-compressed JSON under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), containing information from [adsb.lol](https://www.adsb.lol/docs/open-data/historical) under the same license. The bootstrap comes from the [2026-12-12 UTC archive](https://github.com/adsblol/globe_history_2026/releases/tag/v2026.12.12-planes-readsb-prod-0). Airport elevations and time zones use [mwgg/Airports](https://github.com/mwgg/Airports) under the [MIT license](archive/AIRPORTS-LICENSE.txt). The database license is separate from the app code.

On the public upstream repository, scheduled CI at 06:23 UTC and manual dispatch run `python3 -B archive/refresh.py --daily` on Linux with Python 3.11+ and system time zones. The runner downloads several GB of public archive parts for the previous UTC day if missing, checks release digests and reduces them to the compact index. Only up to seven daily batches are published. Ordinary deployments run `python3 -B archive/refresh.py` to retain the published batches. A failed refresh blocks deployment. No API key, user location or individual flight queries are required. Local builds use the bundled snapshot by default.

## Flight status and alerts

Open **Home → Flight status** or [#Status](https://minhao21.github.io/flyscape/#Status). All flights, aircraft assignments, times, events and units are fictional. Pick a departure date and sample number. Choose a scenario and follow the flight. Advance through a delay, gate change, departure and landing, or try recovery, diversion or cancellation. Auto runs every eight seconds on this page only. The bell opens the message history. Unfollowing removes the flight and its messages.

The device stores up to 20 demo flight identifiers (including dates), progress, alert preferences, the last 60 alerts and a simulated monthly counter in plaintext under `fly.status.demo.v1`. Following counts two simulated units and each update one. There is no invoice, actual quota enforcement or connection to an airline. No PNR, location or account is needed. Device alerts are opt-in for the session and display only a generic update. On iOS 16.4+ install the web app on the Home Screen first. There is no background push service or delivery guarantee.

The default Pages build resolves samples offline in flight-status.js. To test the optional read-only API, run `npm run status:api` and `VITE_STATUS_API=1 npm run dev` in separate terminals. The development proxy forwards same-origin POST requests to a loopback server. The Fetch handler in status-api.js accepts up to 512 bytes of JSON at `/api/v1/status` with `code`, `date` (departure local YYYY-MM-DD) and optional `origin`. It returns `{source:"demo", matches:[...]}`. The client validates flight identities against the offline catalogue. There are no outbound provider requests or server-side subscriptions. Use a separate, licensed adapter with verified delivery, account authorization and server-side quotas before offering live service.

## Footprints

Open **Journal → Footprints**. Scrub the dashed KUL–TPE–NRT estimate, or choose **Explore Tokyo** for a separate sample ground track. The transfer is excluded from the example visit count. Select a stop to jump there. Zoom in to pan and use Fit route to restore the full view. Playback advances by distance. These examples do not change journal totals.

In **Tracking**, pin a sample stop with a 150 m radius and move the distance slider past 250 m to simulate departure. The extra 100 m avoids repeated transitions at the boundary. Try Travel only, Always on or Manual, change the scenario and battery level, or pause. The frequent-place prompt uses a fixed example. Intervals are illustrative targets, with no measured power savings.

No GPS, background service or location permissions are used. Only demo preferences and predefined stop identifiers, types and radii are stored locally in plain text under `fly.footprints.demo.v1`. No coordinates or real addresses are collected. Replay and simulator inputs reset on reload. The map reuses the offline NOAA and NASA grids described below.

## Run

Use Node.js 22.12+ or 24 and npm.

```
npm ci
npm run build
npm start
```

Open http://localhost:3000. The production preview includes a service worker. Wait for the first download to finish before testing offline. Use HTTPS when accessing the app from other devices. For development use npm run dev on a separate origin or clear the previous service worker. Vite preview is for evaluation only.

## Try it

- Open Fly or Enter flight. Drag the plane, use the zoom and reset controls, change the playback speed, and drag the route line or open MH88 for a larger timeline.
- Switch to Window and compare 23A (left, Mount Fuji) with 23K (right, Pacific coast). Try a front or rear row to change the wing angle. In Cockpit, zoom in and drag to inspect the panel. Home recenters the view. Globe shows a draggable geographic projection and a simulated great-circle track.
- Tap Mount Fuji, or take a snapshot, then save a note. Open Journal and replay it. Log another flight to add a custom record. Multiple notes for the same date, flight number and airport pair count as one flight.
- Under AI Planner try “Japan for 5 days for 2 adults under RM1500 each”. A local parser and four destinations demonstrate filtering, follow-up inputs and a fixed activity list. Create one free plan per browser, edit it, and try another to view the payment boundary. Neither payment nor AI calls are enabled. Local limits do not enforce commercial quotas.
- Use Journal → Travel vault for dummy booking references only.

## 3D Atlas

Open **Explore → 3D Atlas** or [jump to Tokyo Station](https://minhao21.github.io/flyscape/#Atlas). Drag the scenery or use the arrow keys to look around. Zoom adjusts the field of view. Choose Haneda, Mount Fuji, the Swiss Alps or Everest, or enter the camera latitude (−85 to 85) and longitude (−180 to 180). Custom views start 10 km above sea level. The Atlas camera is independent of MH88, Footprints and the journal.

The initial download includes two 4° × 4° NOAA ETOPO1 mountain windows at 1 arc minute and a central Tokyo Sentinel-2 crop. The Tokyo Station area has 2,711 buildings, and the Haneda area has 601. These are selected 2025 LOD1 blocks. The converter extracts geometry, drops metadata, omits many low buildings and quantizes the vertices. Facades, windows, shadows and flattened foundations are simulated. Areas beyond these two districts use terrain and imagery only. The same buildings appear in Fly when near the districts and in the field of view. A missing optional pack leaves the base terrain usable.

**Load HD** is optional in Atlas outside the local Japanese SRTM coverage. It fetches nine [Terrarium elevation tiles](https://registry.opendata.aws/terrain-tiles/) at zoom 10 (about 153 m spacing at the equator, source resolution varies) and four [NASA GIBS](https://www.earthdata.nasa.gov/data/tools/gibs) Blue Marble tiles at 500 m for the selected view. The tile providers receive your IP address and tile indices identifying the approximate area. The app requests no GPS access, sends no credentials or referrer, and does not store the selected coordinates or HD tiles. Switching sites, disabling HD or leaving Atlas clears the enhancement. An incomplete request falls back to the offline layer. See [elevation credits](public/elevation-credits.txt).

### Offline city sources

© Tokyo Metropolitan Government / MLIT [Project PLATEAU](https://www.mlit.go.jp/plateau/) 2025, modified under the [public data terms](https://www.mlit.go.jp/plateau/site-policy/). To regenerate the committed building packs, obtain the official [Chiyoda](https://assets.cms.plateau.reearth.io/assets/3f/e07412-5455-40c0-9f64-2ac43086a209/13101_chiyoda-ku_pref_2025_citygml_1_op_bldg_3dtiles_13101_chiyoda-ku_lod1/tileset.json) and [Ota](https://assets.cms.plateau.reearth.io/assets/d6/7a1d59-04c2-462f-8bc4-0aacdb0a3cab/13111_ota-ku_pref_2025_citygml_1_op_bldg_3dtiles_13111_ota-ku_lod1/tileset.json) tilesets. Place the JSON files in a local directory as `13101.json` and `13111.json`, respectively. For each tileset, save its referenced leaf B3DM files in the same directory with the corresponding district code and a hyphen before each original filename, e.g. `13101-data2.b3dm`. Run `node build-city.mjs /path/to/plateau` with the original 2025 tilesets. Check the printed sizes against the decoded byte limits in terrain.js when changing datasets.

The central Tokyo crop contains modified Copernicus Sentinel data (2025). Use the same Sentinel-2B TCI raster as Haneda (54SUE, 11 January 2025) with `gdalwarp -t_srs EPSG:4326 -te 139.70 35.61 139.83 35.72 -ts 1280 1280 -srcnodata 0 -r bilinear TCI.tif tokyo.tif` then `gdal_translate -of WEBP -co QUALITY=90 tokyo.tif public/central-s2.webp`.

## 3D terrain

Fly starts in **3D terrain** on supported devices. Tap the camera name to cycle between Flyby, Chase and Aerial. Disable terrain or use `?terrain=0#Fly` to return to fixed scenery. Open **MH88** to jump to a paused view near the Malay Peninsula, Taiwan’s east coast, Mount Fuji or Tokyo Bay. Drag to orbit the aircraft or change the direction you look out of the window. Cockpit faces along the course. Globe lets you rotate the terrain and route together. The [terrain link](https://minhao21.github.io/flyscape/?terrain=1#Fly) starts near Fuji. Virtual memories store the selected preset in the optional `memory.angle` field. Earlier 3D memories open in Chase and earlier photo entries retain their scenery. Manual drag and zoom are temporary.

The browser uses Three.js, a curved elevation mesh and a simulated great-circle track. It computes position, local course and camera direction on the device. The production service worker caches about 13 MiB of terrain, imagery and cloud data with the app. No map credentials or location queries are needed. Terrain requires WebGL2, WebP bitmap decoding and browser gzip decompression. If any are unavailable, the original views remain usable.

Elevation comes from [NOAA ETOPO1 Ice Surface, grid registered](https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO1/data/ice_surface/grid_registered/georeferenced_tiff/ETOPO1_Ice_g_geotiff.zip), Amante & Eakins (2009), [doi:10.7289/V5C8276M](https://doi.org/10.7289/V5C8276M). The derived grid uses 6 arc minutes globally and 1 arc minute from 96°E to 146°E and 3°S to 40°N. These are approximately 11 km and 1.85 km at the equator. To regenerate the committed pack, extract the linked TIFF and run `node build-relief.mjs /path/to/ETOPO1_Ice_g_geotiff.tif` with GDAL installed on a little-endian system.

The surface uses NASA Blue Marble Next Generation satellite composites from [NASA EOSDIS Global Imagery Browse Services (GIBS)](https://www.earthdata.nasa.gov/data/tools/gibs). Higher resolution tiles cover parts of Japan, Taiwan and Malaysia. In-flight views around Mount Fuji and Tokyo Bay use [NASA SRTM3](https://www.earthdata.nasa.gov/data/instruments/srtm) elevation samples at 3 arc seconds (approximately 90 m north to south), blended with the base grid. Fly uses bundled imagery. The Atlas can independently request additional tiles as described above.

To rebuild these assets on a little-endian machine with Node 22 and GDAL, run `node build-surface.mjs /path/to/tiles`. The source directory should contain these files.

- The five unzipped [SRTM3 Eurasia](https://srtm.kurviger.de/SRTM3/Eurasia/) HGT tiles N34E138, N34E139, N35E138, N35E139 and N35E140.
- The JPEGs from `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_NextGeneration/default/500m/{z}/{row}/{col}.jpeg`, saved as `{z}-{row}-{col}.jpeg`. At level 2 use rows 0–2 and columns 0–4. At level 4 use rows 2–5 and columns 15–18. At level 7 use three 2×2 groups starting at row/column 23/141, 29/133 and 38/124.

**Contains modified Copernicus Sentinel data (2025).** The in-flight Kanto texture is a reprojected, resampled mosaic of six Sentinel-2B L2A true-colour tiles from 11 January 2025. Source [Copernicus Sentinel data](https://dataspace.copernicus.eu/terms-and-conditions) via [Earth Search and AWS Open Data](https://registry.opendata.aws/sentinel-2-l2a-cogs/). The winter scene and simulated flight clock do not depict current conditions. Pixel spacing is roughly 60 m in the regional layer and 10 m over two small patches at western Izu and Haneda. These are surface images. Elevations still come from SRTM. Details elsewhere still use the lower-resolution NASA imagery.

To reproduce the new offline assets with GDAL 3.6+ and Node, use the following from the project root. The 40 m overviews avoid downloading the entire source scenes on range-capable servers.

```sh
work=$(mktemp -d)
for tile in TE UE VE TD UD VD; do
  src="https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/54/S/$tile/2025/1/S2B_54S${tile}_20250111_0_L2A/TCI.tif"
  GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR gdal_translate -ovr 1 "/vsicurl/$src" "$work/$tile-40.tif"
done
gdalwarp -t_srs EPSG:4326 -te 138.05 34.44 140.85 35.96 -ts 4096 2688 -srcnodata 0 -r bilinear "$work"/*-40.tif "$work/izu.tif"
gdal_translate -of WEBP -co QUALITY=86 "$work/izu.tif" public/kanto-s2.webp
for tile in TD UE; do
  if [ "$tile" = TD ]; then
    area="138.67 34.84 138.89 35.02"
    top=4096
  else
    area="139.70 35.40 139.92 35.58"
    top=2048
  fi
  src="https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/54/S/$tile/2025/1/S2B_54S${tile}_20250111_0_L2A/TCI.tif"
  GDAL_DISABLE_READDIR_ON_OPEN=EMPTY_DIR gdalwarp -t_srs EPSG:4326 -te $area -ts 2048 2048 -srcnodata 0 -r bilinear "/vsicurl/$src" "$work/local-$tile.tif"
  gdal_translate -a_ullr 0 "$top" 2048 "$((top-2048))" -of VRT "$work/local-$tile.tif" "$work/$tile.vrt"
done
gdalbuildvrt "$work/shores.vrt" "$work/TD.vrt" "$work/UE.vrt"
gdal_translate -of WEBP -co QUALITY=88 "$work/shores.vrt" public/shores-s2.webp
node build-clouds.mjs
```

The globe exaggerates relief. The in-flight camera stays at least 450 m above sea level to avoid clipping at demo airports. The mesh and compression smooth peaks and coastlines. Clouds, snow and lighting are illustrative. Sun direction uses the demo clock and a fixed seasonal declination. The demo has no live tracking, current satellite feeds or live weather and is unsuitable for navigation.

## Storage and trust boundaries

**Journal → Journal protection** offers optional local encryption. For an existing plaintext journal, pick a unique passphrase of at least 12 characters, download an encrypted backup, then select that file and re-enter the passphrase. A nonempty plaintext journal must match the decrypted backup exactly. Confirm before the app atomically replaces the plaintext value in `fly.journal`. Keep the backup and passphrase separately. A downloaded file only covers records at the time of export. Make a fresh one after changes.

With protection enabled, use **Lock journal** or reload to lock. Five minutes of inactivity also locks the journal and can discard unsaved drafts. Protected journals have no plaintext export button. To restore on a new browser, open **Journal protection → 2 · Verify or restore** with an empty journal. To add missing records to a protected journal, unlock it first, choose a backup and confirm the number of new records. Matching IDs keep the local version. Imports accept only the encrypted Flyscape journal format (5 MiB and 5,000 entries maximum). Local quotas can be smaller. Storage errors leave the existing journal intact. Old JSON exports and browser backups made before protection remain plaintext.

Journal photos and notes remain plaintext by default until verification. Watched sample flight dates, preferences, saved itinerary and demo allowance are outside journal protection. The separate booking reference vault has no backup. Protected journals and the vault use separate AES-256-GCM keys with a fresh 96-bit IV per save, 128-bit salt and PBKDF2-SHA256 with 600,000 iterations. No passphrase recovery, cloud account or sync is provided. Encryption protects stored records, not data visible to scripts in an unlocked session. Use sample data only. Clearing browser data removes the local records and settings.

## Modules and limitations

- app.jsx manages the simulation clock, playback, camera state and app controls. Status.jsx manages demo alerts and per-flight subscriptions.
- jet.js models the aircraft and approximates sky reflections on physically based materials. weather.js renders a bounded cloud layer with terrain occlusion, approximate self-shadowing and a separate lower-resolution ray marching pass. Scene.jsx renders the jet over fixed scenery or a georeferenced surface from terrain.js. Some features require WebGL2. Without it, static aircraft and window previews replace the 3D model.
- FlightDeck.jsx draws simulated altitude in feet and the demo heading on a generated cockpit image. Terrain mode replaces the windshield view. The remaining gauges are illustrative. The B2 concept embeds static previews for each side and seating zone.
- Panels.jsx contains journal, trip planner, settings and discovery views. Vault.jsx handles encrypted references. offline.mjs generates a cache for the production static shell plus sample assets only.
- Airport coordinates extracted from the public-domain OurAirports airports.csv dataset (https://ourairports.com/data/). Only IATA codes and rounded coordinates are bundled.
- Map geometry from world-atlas (Natural Earth). Font from Manrope via Fontsource. Icons from Lucide. Aircraft paint and seat layouts are illustrative. Review third-party rights before commercial distribution.

## Checks

Install Playwright Chromium with `npx playwright install chromium` and start the production preview with `npm start` after building. Run these checks in another terminal.

```sh
npm test
node verify.mjs
node status-check.mjs
node journal-check.mjs
node play-check.mjs
```

These scripts exercise encrypted journal migration and recovery, date-based autofill, simulated flight alerts, the offline Atlas with synthetic HD responses, desktop and mobile layouts, flight replay, the planner, offline mode, the travel vault and local games. Set `CHROME_PATH` to use an existing Chromium install. Output screenshots go to `/tmp`. Set `FLYSCAPE_BASE_PATH=/flyscape/` when building and starting the preview to test a project subpath, and set `FLYSCAPE_TEST_URL=http://localhost:3000/flyscape/` when running the checks.

## Continuous integration and deployment

The [Verify and deploy workflow](.github/workflows/ci.yml) runs the production build, browser checks and CodeQL security analysis on pull requests to `main` and on pushes to `main`. A successful build, test run and CodeQL run on `main` deploy the tested build to GitHub Pages. CodeQL findings appear in GitHub's Security tab. A successful scan run only confirms that the analysis completed.

GitHub Pages must use **GitHub Actions** as its source under **Settings → Pages**. The workflow builds for the repository subpath and publishes the standalone concept under `/concept/` within that site. A failed run is visible in the Actions tab. After fixing the cause, push to `main` or run **Verify and deploy** manually on `main`.

The [Codex PR review workflow](.github/workflows/codex-review.yml) independently reviews ready-for-review PRs whose branch is in this repository. Add an Actions secret named `OPENAI_API_KEY` to enable it. Set the optional repository variable `CODEX_REVIEW_MODEL` to select a model available to that key. Findings are available as the `codex-review` artifact on the Actions run. Forks still get the build, browser checks and CodeQL, and receive no Codex credentials. The Codex review does not apply patches or decide whether to deploy.

## Code review

See [AGENTS.md](AGENTS.md) for review scope, priorities and triage. In Codex CLI or desktop, use `/review` and choose the uncommitted changes, a specific commit or the PR base branch. From a terminal, use one command for the scope you are reviewing.

```sh
codex review --uncommitted -c 'sandbox_mode="read-only"' -c 'approval_policy="never"'
codex review --commit HEAD -c 'sandbox_mode="read-only"' -c 'approval_policy="never"'
codex review --base origin/main -c 'sandbox_mode="read-only"' -c 'approval_policy="never"'
```

Replace `HEAD` with the commit SHA if reviewing an earlier change. Fetch the PR base branch before comparing if the local ref is stale. Use a separate review session. To select a dedicated reviewer, set `review_model` in your Codex configuration or pass `-c 'review_model="MODEL_ID"'` with a model available to your account. To increase reasoning for one run, add `-c 'model_reasoning_effort="high"'`.

When Codex Code Review is connected to the repository, request a pass on a scoped draft PR with `@codex review`. For automation with separate Codex credentials, run `codex exec review --base origin/main --json -c 'sandbox_mode="read-only"' -c 'approval_policy="never"'` and store the JSONL as a review artifact. Command completion alone does not mean the review found no issues. Review the findings before starting a separate repair task.

## Roadmap

1. Test rendering and thermal performance on mid-range Android and iOS devices, validate accessible controls, complete translation of mixed-language dialogs and assistive copy. Compare native wrappers with dedicated rendering engines.
2. Introduce timestamped flight-state adapters, separate measured and inferred track samples, and choose commercial tracking and offline scenery licenses before connecting data. Keep actual and virtual flight histories separate.
3. Add optional accounts and secure synchronization, expiring family links and opt-in operational alerts. Review data processing for Malaysia and Singapore.
4. Replace the local planner with permission-limited backend tools for sourced fares, itinerary generation and editing. Enforce usage limits server-side and require explicit confirmation for payments. Existing plans stay editable for free.

## Design

See the [design notes](design.md) for the prototype and the [B2 concept](design/b2.jpg) for a later exploration of the immersive home, seat picker and fare comparison. Download or clone the repository and open `concept/index.html` in a browser to try the standalone B2 interaction prototype. It uses embedded imagery and sample data. Profile offers English, Bahasa Malaysia and Simplified Chinese. Some dialogs, accessibility labels, sample content and planner input still use English.

## Flyscape Play

Open #Play or the gamepad. Load the production build online before testing airplane mode. Local games use no cloud server. Solo and shared-screen games save the latest non-card round. Private hands and connection state stay in memory. Use sample data only.

Experimental private Gomoku uses a WebRTC data channel, no STUN/TURN or account. Have both devices open the cached app on the same permitted Wi-Fi. The host creates a room. The guest reads the invite from a QR photo or pasted text, then returns a reply for the host to confirm. Only exchange these short-lived network credentials face to face with a trusted companion. QR photos may remain in the camera roll and pairing text may remain in the clipboard. Close the room and remove both after testing. Some networks block peer access. Never turn on a radio against airline or crew instructions. Fall back to Pass & play on one device.

Run node play-check.mjs with the production server on port 3000 to test local rules, offline restore and handover. TEST_REAL_RTC=1 node play-check.mjs additionally attempts a real two-browser session via QR images on hosts that expose local ICE candidates. No candidate was available in the original cloud test. Real Android/iOS radio compatibility, discovery, reconnect, and native hosting are future work.
