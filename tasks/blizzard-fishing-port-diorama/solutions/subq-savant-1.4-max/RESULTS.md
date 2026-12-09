# Blizzard Fishing Port Diorama - Result Report

## Candidate

- Task: `blizzard-fishing-port-diorama`
- Deliverable: `index.html` (single file, offline, Three.js scene)
- Complete model identifier: `subq-savant-1.4:max` (identifier assigned by the task starter).
  The runtime reported provider `opencode-go` (served via `magpie`), model `subq-savant-1.4-free`, reasoning level `max` (`PI_MODEL`, `PI_REASONING_LEVEL`).
- Harness: `pi` coding agent harness (confirmed by `PI_CODING_AGENT=true`).
- Starting `main` commit SHA: `9d69fc321dd0bf06a9230eb616f9c6eda8cc6b32` (verified with `git rev-parse HEAD` in the isolated run folder).

## What was built

A self-contained Three.js miniature diorama of a snow-buried L-shaped fishing port in a blizzard:

- Square display base, half concrete quay / half semi-frozen harbor water, with cross-section side walls: layered concrete block courses, tide stains, storm-surge ice, icicles, frozen seaweed, mooring ring and iced ladder on the quay side; a transparent water section with seabed gravel, sunken tire, anchor chain, frozen seaweed, fish, ice shards and bubbles.
- L-shaped quay with hazard-striped curb, packed snow and wind ridges, bollards with rope, lamp posts and sagging power lines, flooded steps and half-sunk boarding platform, slipway with an overturned boat, signage, cargo, net rack, winch/derrick, dip net, buoys and clutter.
- Four moored boats (white fishing boats, a blue one and a cabin sport fisher) with snow caps, icicles, fenders, life rings, masts, radar domes, antennas, tarps and mooring lines. The hero wheelhouse has a furnished, warm-lit interior (wheel, radar with snow echoes, fish finder, charts, tide table, thermos, cup, swinging raincoat, scarf, charm, catch photo, animated wiper, fogged windshield).
- Fisheries cooperative warehouse (lit interior, fish boxes, freezer, scale, boots, blackboard with auction prices and "本日の競りは中止", slush puddle, half-open shutter), waiting room (bench, "全便欠航" timetable, radio, steaming kettle, pothos, crooked clock, frost with finger-drawn smiley and snowflake, instrument cases, scarf, gloves, tracked snow) and a lit vending machine under a rusty, icicle-fringed awning.
- Breakwater with a red/white lighthouse and rotating milky beam, distant breakwater with snow waves, and a hillside with bent snow-laden trees and warm little houses.
- Blizzard weather: layered anime-style snowfall (near sharp flakes, mid grains, fast distant curtain), rolling snow clouds, ground spindrift, fog and visibility pulses.
- Motion: heaving posterized water with brash ice and foam, splashes and spray, bobbing boats, wipers, falling/quaking snowbanks, sliding roof snow, swaying wires/trees/antennas, windsock, flapping tarp, seagulls, underwater weed/fish/bubbles, rotating lighthouse beam, lightning every 20-30 s with a delayed subtle shake, occasional gusts, whirlwind, lamp flicker and umbrella nudges.

All geometry and materials are generated in code; no external model, texture or font files are loaded. Three.js r160 (MIT) is inlined in the HTML.

## Verification (actually executed)

Environment: Windows, ego-browser (ego lite 2.2.1, Chromium-based), page opened from `file:///` with no network access.

1. **Syntax check** - extracted the inline scene script from the built HTML and ran `node --check`:
   result: passed (`SYNTAX_OK`).
2. **Offline / self-containment check** - scanned the deliverable:
   no `<script src>`, no `<link href>`, no `<img>`, no `<iframe>`, no ES `import`; `fetch` only appears inside the inlined Three.js loader code, which the scene never invokes. Result: passed.
3. **Load in a clean ego-browser page** - `page.goto(file:///...index.html)`:
   page ready, `window.__diorama` defined, `window.__errors` empty (no console/runtime errors).
   Note: the automation browser did not reach the `load` event within 30 s for this file URL, so navigation was awaited with `domcontentloaded`; the scene itself initialized and rendered normally.
4. **Scene metrics** - `1917` meshes, `5` Points snow layers, `17` lights, ~`148k` triangles.
5. **Performance** - ~`43 fps` average over ~101 s (4356 frames) at 1474 x 748 CSS px with devicePixelRatio 2.
6. **90+ s foreground observation** - no errors during the run; lightning fired (next flash rescheduled from t=14.9 s to t=108.18 s) and the delayed camera shake was observed active and decaying (`shakeAmp` 0.055 -> 0.022).
7. **Interaction** - mouse drag to orbit and wheel zoom changed the camera position from `[13.799, 13.5, 19.44]` to `[-4.818, 6.908, 18.494]`.
8. **No UI** - the visible DOM contains only the canvas (no visible HTML elements besides scripts).
9. **Visual inspection** - the browser screenshot API does not expose the WebGL canvas in this environment, so frames were read back with `gl.readPixels` and reviewed as images (initial view, close-ups of the boats and of the buildings, and orbited views). The base, L-shaped quay, water, boats, lit interiors, lighthouse and hill are present and legible.

## Known limitations

- Verified only in ego-browser (Chromium-based) on Windows; other browsers were not tested.
- The scene is a stylized miniature: some prompt elements are approximations at model scale (e.g., Japanese signage uses whatever CJK system font the browser provides; interiors are simplified to stay readable through glazing).
- Visual review relied on WebGL framebuffer captures because the automation browser's screenshot API did not return canvas content in this environment.
- No audio is implemented.

## Failures / required human intervention

None. No task description, fixed test, test data, evaluation script or repository instruction was modified.
