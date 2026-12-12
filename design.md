# Flyscape · UI and UX design brief

**Editable reference · 12 December 2026 · Web prototype, revision 2**

Flyscape lets someone look out of seat 23A, discover a landmark below the aircraft, and save that moment to a travel journal. Before a trip, they can explore destinations and plan an itinerary. After landing, they can revisit the journey from the same place on the route.

The central design question is **how quickly can someone go from seeing a flight to feeling present on it, then keep a memory worth revisiting?**

![Flyscape desktop home with the MH88 demonstration flight, personal globe and destination cards](design/home.jpg)

## 1. Start here when refining the design

Edit the rightmost column first. Each row is an independent decision. A blank cell keeps the current direction. Reference a screenshot by filename when giving feedback.

| Decision | Current direction | Your revision |
|---|---|---|
| First screen | Home with one prominent Enter flight action | |
| Overall feel | Cinematic flight view, calm travel journal, practical planning tools | |
| Identity | Folded cyan wing, Flyscape wordmark, Manrope | |
| Palette | Midnight navy, sky blue, restrained lavender for AI | |
| Home hierarchy | Demo flight, personal globe, trip shortcut, destinations, journal | |
| Navigation | Home, Explore, Fly, Journal, Profile. Planner in the header | |
| Cockpit information | Compact instruments with an explicit demo indicator | |
| Immersion | Manual distraction-free mode, with a visible exit | |
| Journal | Personal, Virtual and Upcoming, each with Timeline, Calendar and Globe | |
| AI experience | Free request refinement, explicit budget scope, one free generated plan in the demo | |
| Mobile priorities | Keep the aircraft in view, camera controls near the thumb, planning accessible with one hand | |
| Future visual ambition | Terrain, dated weather and recognizable landmarks with aircraft-specific interiors | |

### How to interpret this file

- **Built** describes the current responsive prototype. The screenshots use test data.
- **Next** describes a design recommendation or gap. Use these sections as a backlog.
- **Future** describes agreed product direction that still needs technical validation, data rights, or a product decision.
- **Acceptance checks** describe behavior a redesigned screen must preserve. A target does not imply it has passed on every device.

### Reference gallery

| Area | Screens | What to inspect |
|---|---|---|
| Home | [Desktop](design/home.jpg) · [Mobile, light theme](design/light.jpg) | Main action, information hierarchy, globe, destinations |
| Fly | [Aircraft](design/flight.jpg) · [Window 34K](design/window.jpg) | Aircraft silhouette, skyline, instrument and camera placement |
| Memory | [Capture preview](design/capture.jpg) · [Journal globe](design/journal.jpg) | Framing, route grouping and privacy |
| Planner | [Unsupported request](design/constraints.jpg) · [Generated plan](design/planner.jpg) | Confirmation, cost and editing |
| Profile | [Malay](design/profile.jpg) · [Simplified Chinese](design/chinese.jpg) | Label expansion, theme, settings and mobile controls |

The references travel with the `design/` directory. The design specification is also readable without the images. Screenshots show different test states, so counters and dates vary.

## 2. Product principles

1. **Lead with the view.** Give the aircraft, scenery or selected memory the largest uninterrupted area. Put controls around the focal point. Avoid persistent banners across the horizon.
2. **Tell people what they are seeing.** Live position, estimated position, downloaded simulation, illustrative scenery and historical replay answer different questions. Show the source in words before someone relies on it.
3. **Keep real travel history meaningful.** A virtual trip never becomes a personal visit, completed flight or loyalty milestone by accident.
4. **Protect the moment.** Capture the selected framing, preserve timing and seat, protect unfinished edits, and make the full image easy to reopen.
5. **Ask before changing a constraint.** A cheaper fare is irrelevant if it loses a passenger, exceeds the group budget or substitutes the wrong destination.
6. **Respect attention.** Offer scenic discovery, playback and calm viewing. Avoid artificial urgency, endless notifications and streak penalties.
7. **Treat privacy as part of the interface.** Sensitive information stays out of cards, shared links, analytics, assistant prompts and lock-screen text by default.

### People and jobs

| Traveler | Immediate need | Evidence that the design works |
|---|---|---|
| Passenger with unreliable Wi-Fi | Open a downloaded view and write a note | Can identify the position source and recover the saved note without a network |
| Aviation enthusiast | Inspect the aircraft, change seat and replay a segment | Can do this without leaving the flight experience |
| Frequent traveler | Confirm the next flight and maintain accurate history | Notes never inflate flight counts. A future trip stays out of completed mileage |
| Casual vacation planner | Compare flights under a group budget | Can explain what the total includes and when payment would be required |
| Family member, future | Follow an authorized journey | Can see arrival progress without seeing booking or diary details |

## 3. Navigation and user flows

### Built information architecture

| Destination | Web route | Main action | Secondary actions |
|---|---|---|---|
| Home | `/` or `#Home` | Enter the demo flight | Open personal globe, saved plan or recent journal |
| Explore | `#Explore` | Pick a sample destination | Filter by fare, try 23A, explore Fuji, replay from departure |
| Fly | `#Fly` | Watch or change perspective | Seek, change seat, capture, write, enable sound, enter immersive mode |
| Journal | `#Journal` | Add or revisit an entry | Filter, map, edit, replay, export, unlock vault |
| Profile | `#Profile` | Set personal preferences | Language, appearance, units, motion, local notifications and vault |
| AI Planner | `#AI` | Refine a request or open the saved plan | Compare samples, generate, manually plan, edit or delete |

Desktop uses a top bar. Portrait phones use a bottom bar for the five main sections and a compact top bar for the brand, planner and alerts. Short landscape screens use a single horizontal bar. The Flyscape mark returns to Home. The active section has a text and visual state.

### Critical journeys

| Start | Path | End state |
|---|---|---|
| Home | Enter flight → Window → Seat 23A → 34K → Camera → Save | Virtual memory with the photographed framing, seat and elapsed time |
| Journal | Virtual → Replay memory | Reopens the flight at the recorded time, seat and camera mode. Exact orbit and zoom are not stored |
| Journal | New entry → Personal → Flight and date → Save | One completed flight. Additional notes for the same flight contribute expenses once per note |
| Journal | Upcoming → Edit after arrival → Personal | User explicitly confirms that the trip happened |
| Home | Destination → Refine → Budget type → Compare → Create free itinerary | Editable local plan with sample airfare |
| Profile | Language → Appearance → Return home | Choice persists on the same browser |

**Next:** Give each full-page task a useful Back destination. A dismissed overlay should return focus to its trigger. Restore the journal filter, selected date, scroll position and globe angle when returning from a trip. Offer a first-use demo and a skip action without forcing registration.

## 4. Screen specifications

### 4.1 Home

**Built.** Open with a local greeting and date. On wide screens, put the journey in roughly two thirds of the row and the personal globe in the remaining third. The hero contains the demo badge, airport pair, readable city names, carrier, aircraft, entry button and landmark link. Keep the aircraft nose, tail and near wing clear of labels. The second row contains four destination photos with sample fares and a visible price qualification.

On mobile, stack the hero and compact globe. Keep the entry action visible without scrolling. Show destinations in two columns. The globe opens the personal route history. An empty profile must show honest zeroes.

**Next.** Personalize the hero by travel state. Do not let the demonstration displace a time-sensitive alert.

| State | Main content | Primary action |
|---|---|---|
| New visitor | Scenic sample route, marked Demo | Try a flight |
| No scheduled flight | Saved journeys or destination ideas | Plan a trip |
| Flight approaching | Local departure time, download readiness and missing checklist items | Prepare flight |
| At airport | Gate, terminal, last update and disruption status | Open flight details |
| In flight | Remaining time, data source and saved seat | Resume flight |
| Landed | Draft memory, route summary and confirmation | Review journey |

### 4.2 Explore

**Built.** The four sample destinations are Tokyo, Osaka, Bangkok and Singapore. Search starts in Kuala Lumpur. Filters apply to sample return fares per adult. A destination opens the planner prefilled with a sample request. Scenic experience shortcuts open the working MH88 simulation.

**Next.** Offer a Discover / Globe switch. Preserve zoom and filters when opening a flight preview. Use the sequence aircraft → compact information sheet → Board virtually. Avoid pulling users into an airline reservation flow when they are exploring. Label route previews as estimates.

**Future.** Add sunrise, mountain, approach and night-flight recommendations. Display a “Why this flight?” explanation. Only advertise an operating flight when coverage and data rights permit it.

### 4.3 Fly

![Flight experience at desktop size](design/flight.jpg)

| Region | Purpose | Interaction rule |
|---|---|---|
| Upper left | Flight, carrier, origin, destination, times and progress | Open details or seek. Collapse on small screens |
| Center | Aircraft or unobstructed seat view | Drag or use arrows to change the view. Home resets the camera |
| Landmark | Discover the terrain | Open a short explanation, then optionally save a journal note |
| Edge toolbar | Immersion, sound, capture, zoom and reset | Group related actions. Keep camera capture reachable in portrait |
| Lower center | Aircraft, Window, Cockpit, Globe | Preserve elapsed time across camera changes and expose the selected state |
| Lower corners | Playback, speed and note | Make the full visible control clickable |
| Telemetry | Altitude, speed, heading, distance, aircraft and demo state | Show fewer metrics on phones. Keep all available in details in future |

**Built limits.** The plane is a 3D model. The scenic backdrop is a fixed generated image of Japan. The globe follows a simulated great-circle route. The pilot display is a simplified overlay. Seat selection approximates a wing perspective and does not reserve an airline seat. A static preview can replace WebGL on unsupported browsers.

**Next.** Keep two display densities. In normal mode, show flight and camera controls. In focus mode, keep one discoverable exit. If auto-hide is enabled later, reveal controls on tap, keyboard input or pointer motion. Never hide a focused element. Respect Reduce motion. Explain gestures on the first visit only.

**Future camera family.** Window, seated cabin, walkable cabin, pilot, chase, wing, orbit, free globe, cinematic and Zen. Keep optional manual flying separate from tracking and never write a pilot-controlled position to real flight history.

### 4.4 Journal, photo and globe

| Window view | Capture preview |
|---|---|
| ![Selected seat 34K](design/window.jpg) | ![Captured photograph with Mount Fuji preserved](design/capture.jpg) |

**Built.** Personal, Virtual and Upcoming are independent record filters. Timeline, Calendar and Globe are ways to browse the selected records. The number beside a filter counts entries. Summary cards count distinct flights. A flight is grouped by category, flight number, date, origin and destination. Repeated notes do not multiply distance. Expenses are summed per record.

- **Personal** means a manually logged completed trip. A missing distance is estimated locally from known airport coordinates. Unknown routes can still be recorded.
- **Virtual** captures a simulated journey. Keep it outside personal statistics. Distinguish total route length from distance at capture.
- **Upcoming** holds plans awaiting confirmation. A date passing does not automatically complete an entry.
- **Capture** should preserve the subject, side, crop, zoom and framing. Exclude interface controls. Keep a full-image action beside each thumbnail.
- **Calendar** should make active dates obvious. A selected day filters the records. Selecting it again restores the whole month.
- **Globe** should clarify how many routes are actually mapped. Offer an equivalent list and keyboard navigation. Avoid overlapping labels for nearby airports.
- **Drafts** require a discard decision when closing a changed entry. Save failure leaves the text open. Do not silently synchronize or persist sensitive drafts.

![Journal globe, summary and travel tools](design/journal.jpg)

**Next.** Add a trip page that groups multiple bookings and legs. Use Overview, Flights, Memories, Itinerary and Budget. Split visited, airside transit and overflown territories. Require confirmation before crediting a country visit. Add photo metadata controls before sharing.

### 4.5 AI Planner

![Planner showing an editable day-by-day itinerary](design/planner.jpg)

**Built.** The planner demonstrates a future AI workflow with local rules and example data. It understands a limited English prompt format. It can save one itinerary in this browser. No AI provider, booking, payment or live fare request runs.

1. Invite a plain-language request or an example. Make origin, supported destinations and demo limits visible.
2. Show the original request beside editable fields. Keep all recognized values, including unsupported quantities, until the user changes them.
3. Ask whether the budget is for the party or per adult. Display the currency, passenger count and total on every result.
4. Compare qualifying sample fares, lowest first. If none qualify, explain which filters the user can change.
5. Before generation, show the free allowance and consequence. Search and manual editing do not consume the allowance.
6. After generation, give users an editable daily itinerary. Preserve manual edits across reloads once saved. Confirm replacement or deletion.
7. When the sample allowance is used, retain saved-plan access. Explain that future generation requires payment and that payments are disabled in the demo.

**Regression example.** “Seoul for 10 days for 8 adults under RM1500 total” must retain 10 days, 8 adults and RM1,500 total. Explain that Seoul is outside the sample catalog, days are limited to 1–7 and the party to 1–6. Do not choose another city, reduce the party or consume a credit.

![Planner exception state](design/constraints.jpg)

**Future workspace.** Combine an editable day timeline, route map, time between stops, budget and contextual assistant. Each activity needs a time, place, duration, price source and a way to lock it. AI revisions should show a before/after difference and offer Undo. Preserve booked activities, accessibility needs and the user's budget. Recheck opening hours, fare freshness, taxes and baggage before presenting results as actionable.

**Commercial boundary.** Future additional generations are paid. The one-plan browser allowance is a demo choice. Price, renewal period, pack size and failed-generation refunds are open decisions. Never collect payment without explicit consent. Never paywall access to saved memories, manual edits, essential security, deletion or export.

### 4.6 Profile, travel vault and alerts

**Built.** Local display name, language selection, light theme, reduced motion, landmark labels, units and in-app demo notifications. The travel vault is a separate, passphrase-protected local store for test booking references. The ordinary journal, itinerary and JSON export are unencrypted.

**Next.** Keep the privacy explanation visible before entry. Use separate controls for downloading content, permitting location, synchronizing media, allowing AI access and sharing a trip. Give each permission a purpose and a way to revoke it. Holding a booking code should never be required to use the simulator.

**Future.** Add private passport and aircraft collections, annual summaries, achievements, optional public profile, trusted contacts, device sessions and data export. Share only an explicit subset with expiry and revocation. Hide gate, route, seat, PNR and personal details from lock screens by default.

## 5. Visual system

### Direction

Aim for the excitement of looking out of an aircraft window, with the clarity of an airport departure board. Let a single well-framed photograph or scene lead each view. Use the deepest colors around the brightest scenery. Keep planning and journal pages quiet enough for prolonged reading.

**Logo and imagery.** The folded wing points upward and right. Keep its silhouette and two-tone blue treatment recognizable at favicon size. Use the wordmark alongside it in the main header. For photography, frame the subject away from text, protect the horizon and keep room for translated place names. The current destination images and Mount Fuji backdrop are generated illustrations. Do not present them as live photographs.

### Color tokens

Use the CSS custom properties in `pages.css` and `style.css` as the implementation reference. These are current values, not an accessibility certification.

| Role | Dark | Light | Usage |
|---|---|---|---|
| Page | `#091424` | `#EFF5FB` | Main background and navigation |
| Surface | `#101F34` | `#FFFFFF` | Panels and forms |
| Input | `#09182A` | `#F4F8FC` | Text and selection controls |
| Border | `#253852` | `#D2DEEC` | Subtle boundaries |
| Main text | `#F5F8FF` | `#0D2239` | Titles, values and critical copy |
| Secondary text | `#AEBED3` | `#4B6278` | Dates, sources, labels and hints |
| Accent text | `#76DCFF` | `#006194` | Links, selections and interactive icons |
| Selected surface | `#172D49` | `#E1F1FD` | Active tabs and filters |
| Primary action | `#67D9FF` | `#67D9FF` | Use dark lettering, never white on cyan |
| AI label | `#D3CDFF` | `#5438AA` | Planner shortcut only |
| Warning text | `#FFC984` | `#963F04` | Unavailable data, input issues and limits |

**Next.** Use a written status and a distinct icon for every source. Reserve bright green for verified fresh data. Give the Demo badge a neutral symbol so a green dot cannot imply a live feed. Provide a time of last update for Live and Estimated. Keep the immersive flight overlay dark in both themes for consistent scene contrast.

### Typography and spacing

| Element | Current scale or target | Rule |
|---|---|---|
| Wordmark | 26 px desktop, 22 px phone | Bold with tight tracking |
| Route codes | 34–56 px desktop, 30 px phone | Strongest type inside the hero |
| Page heading | 25–36 px desktop, 24 px phone | One main heading per page |
| Section heading | 18–22 px | Short, sentence case |
| Body and buttons | 14–16 px | Use 16 px phone form fields and comfortable line spacing |
| Secondary labels | 12–13 px preferred | Review the existing 10–11 px compact labels at 200% zoom |
| Telemetry | 15–17 px desktop | Keep value and unit together. Prefer tabular figures for updates |

Use Manrope Variable with system fallbacks for unsupported scripts. Test Simplified Chinese with an actual CJK font. Use Lucide line icons around 18–22 px. Give standalone icons an accessible action name and a full hit area.

- Base spacing uses multiples of 4 px. Prefer 8, 12, 16, 20, 24 and 32.
- Desktop content uses 92% width up to 1,380 px. The main grid uses approximately 2.07 to 1 with a 24 px gap.
- Card corners are about 18–22 px. Button and input corners are about 10–12 px. Restrict glass effects to overlays on scenery.
- Primary buttons should have a 44 px or larger hit area. One clear primary action per task.
- Use short transitions for state changes. Disable decorative motion when reduced motion is active. Keep flight progress accurate even when camera animation stops.

### Responsive layout

| Layout | Current behavior | Review before sign-off |
|---|---|---|
| Wide desktop, over 1,100 px | Two-column dashboard, four destination cards, persistent labels | Check hero cropping and remaining space at 200% zoom |
| Small desktop, 911–1,100 px | Compact navigation and narrower globe | Check long Malay labels and icon-only planner |
| Tablet, 761–910 px | Stack secondary panels and use two destination columns | Keep aircraft and globe controls reachable |
| Phone, up to 760 px | Bottom navigation, compact top bar, single-column workspaces | Respect safe areas, keyboard and thumb reach |
| Narrow phone, up to 370 px | Compact flight card and smaller aircraft framing | Ensure control targets still fit without overlap |
| Landscape, up to 540 px tall | Compact top navigation and reduced telemetry | Keep Profile, camera controls and exit accessible |

For native apps, test Android system Back and iOS swipe-to-dismiss. Preserve a changed form across both. Provide a readable 2D flight summary for people who avoid animated scenes or lack WebGL support.

## 6. States, copy and accessibility

### State contract

| State | Tell the user | Available action |
|---|---|---|
| No flights | “Your travel history starts here.” | Log a flight or try a demo |
| Missing airport coordinates | “This route is saved. Map coordinates are unavailable.” | Edit the airport codes |
| No matching fare | “No sample fares fit your group budget.” | Change the budget or destination |
| Unsaved changes | “Discard unsaved changes?” | Keep editing or discard |
| Storage full | “This entry could not be saved on this device.” | Retain text, export or free space, retry |
| Offline, future | “Last update 14:32 MYT. Showing estimated progress.” | Inspect the source or retry |
| Credit limit | “Your free plan has been used. You can still edit your itinerary.” | Open saved plan or review terms |
| Locked vault | Explain device-only storage and loss of access if the passphrase is lost | Unlock or go back |
| WebGL unavailable | Explain that the displayed aircraft is a static preview | Open the globe or flight details |

These strings are proposed examples. Use sentence case, plain verbs, short local dates and explicit time zones. Use “Select virtual seat” for a simulated seat. Use “Book” only when an actual booking action is available. Do not use “cheapest” without naming the search scope.

### Accessibility targets

- Aim for WCAG 2.2 AA. Check text contrast of 4.5:1 for regular text, 3:1 for large text and 3:1 for required non-text controls. Measure over the brightest and darkest backdrops.
- Prefer 44 × 44 CSS px interactive areas. Check WCAG minimum target size and spacing separately. Avoid relying on color, hover, dragging, icons or sound alone.
- Tab must reach the timeline with a visible focus indicator. Announce elapsed time and duration. Use arrow keys and Home for a focused globe or scene. Provide named camera controls.
- Keep focus in open dialogs, return it on close and explain destructive decisions. Avoid announcing every second of telemetry. Announce meaningful changes such as arrival or a saved note.
- Support enlarged text, reduced motion and keyboard-only entry. Validate on VoiceOver and TalkBack before native release.

### Language and localization

Launch languages are English, Bahasa Malaysia and Simplified Chinese. Current translations cover primary navigation, journal, settings, flight labels and most planner controls. Some dialogs, sample activities and assistive labels remain English. The demo request parser expects English. Localize these before claiming full support.

Allow extra width for translated controls. Preserve airport codes, flight numbers, booking references and user-entered text as written. Test currency and number formatting in MYR and SGD, and dates that cross midnight or time zones. Examples should clarify whether fares include baggage, taxes and fees.

## 7. Future product surfaces

These are proposed screen families. A visual mockup of a future capability must remain distinguishable from a functioning service.

| Area | First surface to design | Dependencies and trust rules |
|---|---|---|
| Live tracking | Flight search and detail sheet with source, timestamp and confidence | Licensed aviation feed, delay handling and replay rights |
| Offline journey | Download quality picker, storage estimate, coverage map and readiness state | Redistributable terrain, reusable aircraft assets and device storage tests |
| Travel preparation | Check-in, reminders, documents, terminal and connection checklist | Airline-specific rules, time zones and opt-in notification permissions |
| AI companion | Contextual questions about the current view, destination or selected record | Authorized tools, geographic evidence, minimal shared context and optional cloud use |
| Booking | Fare breakdown and verified provider handoff | Provider agreement, revalidation, disclosure of charges and user confirmation |
| Personal history | Travel passport, milestones, collections, route heatmap and annual recap | Distinguish visits, layovers, overflight and virtual travel |
| Social and family | Time-limited follow link and preview of visible fields | Consent, revocation, expiry, moderation and private defaults |
| Security | Trusted devices, recovery, encrypted synchronization and deletion | Key recovery design, verified access controls and regional privacy review |
| Aviation experiences | Walkable cabin, pilot simulation, Zen, cinematic views and custom camera presets | Mobile rendering, audio controls, battery limits and aircraft asset rights |
| Other devices | Lock-screen summary, widgets, watch alerts and desktop multi-view | Platform-specific privacy settings and performance tests |

## 8. Design reviews and handoff

### Acceptance checklist for the next iteration

- [ ] A new visitor can reach a sample flight with one action and tell it is simulated.
- [ ] The plane clears the flight card, toolbar and lower controls in both phone orientations.
- [ ] The seat, landmark and camera framing survive capture. Check 23A and 34K after zoom and rotation.
- [ ] At departure, cruise and arrival, cockpit and footer agree on altitude and units.
- [ ] A virtual note adds zero personal flights. Two notes on one physical flight add exactly one flight.
- [ ] Journal edits, calendar filters, replay, full photos, exports and deletion are understandable without a tutorial.
- [ ] A changed form survives Cancel on any exit. A rejected save never clears the draft.
- [ ] The Seoul exception test cannot generate a substituted itinerary. A valid two-person budget uses the requested scope.
- [ ] A traveler can explain when a charge would occur and can still edit the saved plan for free.
- [ ] Light and dark themes remain legible in all three languages. No dialog hides its save action behind the mobile keyboard.
- [ ] The downloaded sample opens offline after first load. Inform the user when coverage is limited.
- [ ] A keyboard user, a screen-reader user and a traveler on a mid-range phone can each complete the main tasks.

### Suggested design files

Create pages for Foundations, Components, Home, Explore, Flight, Journal, Planner, Profile, States and Prototype flows. Begin with 1440 × 900 desktop and 390 × 844 portrait. Stress-test 320 × 568, 844 × 390 landscape, 768 × 1024 tablet and 1280 × 720 laptop. Include one populated and one empty example for every information-heavy page.

### Reusable feedback template

Copy one block per proposed change. A concrete task makes the revision easier to test.

```text
Screen and reference image
Device, language, theme
What the traveler is trying to do
What currently gets in the way
Keep
Change
Remove
Desired interaction or example copy
How we will know the revision works
Priority and decision owner
```

### Source map

| Files | Responsibility |
|---|---|
| `app.jsx`, `style.css` | Shell, navigation, flight controls, playback, capture and dialogs |
| `Panels.jsx`, `pages.css` | Dashboard, journal, planner, profile, component styles and themes |
| `Scene.jsx`, `jet.js` | 3D aircraft, camera poses, globe and geographic projection |
| `routes.js`, `airports.json` | Flight grouping, airport lookup, estimated distance and sample search constraints |
| `languages.js` | Interface translations |
| `Vault.jsx` | Isolated encrypted booking reference workflow |
| `public/` | Brand, generated scenery, destinations, previews and manifest |
| `check.mjs`, `verify.mjs` | Browser regression checks, offline checks and vault behavior |

The current implementation was exercised in headless Chromium using test records. Physical-device validation, assistive-technology review, language review and moderated traveler testing are still pending.

## 9. Flyscape Play · December 2026 extension

**Entry points.** The gamepad in the global header opens `#Play`. Home and Explore also contain a labeled shortcut. Keep five main navigation destinations. Clicking the flight readout returns to the demo. The eye icon hides that readout.

**Built.** The library includes Gomoku, Airport Challenge, Memory Match, Where on Earth?, Skyline and Big Two. Local games run from the cached web app. Solo, one-device Pass & play and private two-device play are different modes. The first four local games share a single saved-round slot. Private card hands do not persist. Use a handover screen before the next player sees their cards.

**Experimental.** Only two-person Gomoku has a WebRTC connection path. Host and guest use the same permitted local network, exchange a QR image or pairing text in both directions, then wait for the host to start. Pairing is time-limited. No public lobby. Do not put pairing credentials in exported screenshots. Camera invitations share only a demo mode and elapsed time. The other player chooses whether to open the view. Device-to-device transport still needs validation on physical phones. Local client isolation, browser restrictions and airline rules can prevent pairing.

**Next.** Show explicit connection tests, accessible board magnification, a reconnect flow and a clear option to play on one device instead. A future native transport may support nearby radios where permitted. Do not present Bluetooth, automatic discovery, group synchronization or permanent host migration as available today.

The [B2 concept](design/b2.jpg) shows a later exploration of the immersive home, seat picker and fare comparison.
