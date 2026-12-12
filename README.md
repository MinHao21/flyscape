# Flyscape

A local-first web prototype for desktop and mobile browsers, using a fictionalized MH88 journey from Kuala Lumpur to Tokyo. Built with React, Three.js and D3. No API keys or paid services are needed.

![Flyscape home with a simulated Kuala Lumpur to Tokyo flight over Mount Fuji](design/home.jpg)

Flyscape explores how a traveler can follow a flight, switch camera perspectives, capture a view of Mount Fuji, and replay it later from a journal. The prototype also includes offline cabin games and a sample fare and itinerary flow.

| Experience | What the prototype demonstrates |
| --- | --- |
| Flight viewer | An interactive aircraft model, a simulated route, window seats and multiple camera perspectives |
| Travel journal | Saved views, notes, playback, trip categories and mileage |
| Trip planning | Follow-up questions, sample fare comparisons and an editable itinerary |
| Cabin play | Solo and pass-and-play games, plus an experimental same-network Gomoku room |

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
- Switch to Window, then press Seat 23A. Compare forward and rear rows. Drag to look around. The cockpit is a simplified overlay. Globe shows a draggable geographic projection and a simulated great-circle track.
- Tap Mount Fuji, or take a snapshot, then save a note. Open Journal and replay it. Log another flight to add a custom record. Multiple notes for the same date, flight number and airport pair count as one flight.
- Under AI Planner try “Japan for 5 days for 2 adults under RM1500 each”. A local parser and four destinations demonstrate filtering, follow-up inputs and a fixed activity list. Create one free plan per browser, edit it, and try another to view the payment boundary. Neither payment nor AI calls are enabled. Local limits do not enforce commercial quotas.
- Use Journal → Travel vault for dummy booking references only.

## Storage and trust boundaries

The journal, screenshots, saved itinerary and demo allowance use browser localStorage without encryption. Journal JSON exports also contain plain text. The vault alone uses AES-256-GCM with a random 96-bit IV per save, a random 128-bit salt and PBKDF2-SHA256 with 600,000 iterations. It stores ciphertext on this device. The passphrase is not persisted. There is no recovery. Clear site data to reset everything, including the vault, cached assets and demo allowance. This prototype is unaudited. Do not enter genuine credentials, private travel data or documents.

## Modules and limitations

- app.jsx manages the simulation clock, playback, camera state and app controls. Notifications are in-app examples only.
- jet.js models the aircraft. Scene.jsx renders the jet over a generated photographic-style background. The background is fixed to the demo location and does not reconstruct live terrain. Some features require WebGL2. Without it, static aircraft and window previews replace the 3D model.
- Panels.jsx contains journal, trip planner, settings and discovery views. Vault.jsx handles encrypted references. offline.mjs generates a cache for the production static shell plus sample assets only.
- Airport coordinates extracted from the public-domain OurAirports airports.csv dataset (https://ourairports.com/data/). Only IATA codes and rounded coordinates are bundled.
- Map geometry from world-atlas (Natural Earth). Font from Manrope via Fontsource. Icons from Lucide. Aircraft paint and seat layouts are illustrative. Review third-party rights before commercial distribution.

## Checks

With the production preview running and Chromium installed, run npm test for desktop and phone-sized interaction checks and node verify.mjs for offline and vault checks. Set CHROME_PATH if Chromium is not at /usr/bin/chromium. Screenshots go to /tmp.

## Roadmap

1. Test rendering and thermal performance on mid-range Android and iOS devices, validate accessible controls, complete translation of mixed-language dialogs and assistive copy. Compare native wrappers with dedicated rendering engines.
2. Introduce timestamped flight-state adapters, separate measured and inferred track samples, and choose commercial tracking and offline scenery licenses before connecting data. Keep actual and virtual flight histories separate.
3. Add optional accounts and secure synchronization, a local encrypted diary, expiring family links and opt-in operational alerts. Review data processing for Malaysia and Singapore.
4. Replace the local planner with permission-limited backend tools for sourced fares, itinerary generation and editing. Enforce usage limits server-side and require explicit confirmation for payments. Existing plans stay editable for free.

## Design

See the [design notes](design.md) for the prototype and the [B2 concept](design/b2.jpg) for a later exploration of the immersive home, seat picker and fare comparison. Download or clone the repository and open `concept/index.html` in a browser to try the standalone B2 interaction prototype. It uses embedded imagery and sample data. Profile offers English, Bahasa Malaysia and Simplified Chinese. Some dialogs, accessibility labels, sample content and planner input still use English.

## Flyscape Play

Open #Play or the gamepad. Load the production build online before testing airplane mode. Local games use no cloud server. Solo and shared-screen games save the latest non-card round. Private hands and connection state stay in memory. Use sample data only.

Experimental private Gomoku uses a WebRTC data channel, no STUN/TURN or account. Have both devices open the cached app on the same permitted Wi-Fi. The host creates a room. The guest reads the invite from a QR photo or pasted text, then returns a reply for the host to confirm. Only exchange these short-lived network credentials face to face with a trusted companion. QR photos may remain in the camera roll and pairing text may remain in the clipboard. Close the room and remove both after testing. Some networks block peer access. Never turn on a radio against airline or crew instructions. Fall back to Pass & play on one device.

Run node play-check.mjs with the production server on port 3000 to test local rules, offline restore and handover. TEST_REAL_RTC=1 node play-check.mjs additionally attempts a real two-browser session via QR images on hosts that expose local ICE candidates. No candidate was available in the original cloud test. Real Android/iOS radio compatibility, discovery, reconnect, and native hosting are future work.
