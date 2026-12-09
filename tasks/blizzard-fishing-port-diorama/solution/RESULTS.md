# Result Report — blizzard-fishing-port-diorama

## Identity

- Model identifier: `muse-ember-1.1:max`
  (runtime-reported model ID in this harness: `muse-ember-1.1-free`, provider `opencode-go`)
- Harness: OpenCode (determined from the runtime system prompt for this run; not user-confirmed)
- Starting baseline SHA: `9d69fc321dd0bf06a9230eb616f9c6eda8cc6b32`
  (verified with `git rev-parse HEAD` in the isolated run folder before any edits)
- Run folder: `llm-runs/blizzard-fishing-port-diorama/muse-ember-1.1-max`
  (all file operations were limited to this folder; main repo, task text and acceptance rules untouched)
- Deliverable: `tasks/blizzard-fishing-port-diorama/solution/index.html`
  (single self-contained HTML, 711,908 bytes; Three.js r128 embedded inline, all geometry and canvas textures generated in code, no external files at runtime)

## Verification commands actually run

1. `git rev-parse HEAD` — matched the pinned baseline above.
2. `node build.mjs` + `node --check scene-check.js` — assembled the single-file HTML and syntax-checked the scene script; passed on every build.
3. Source scan of the final HTML — no `src=`/`href=` external references; `fetch` requests observed in browser: none.
   (One `http://` string exists inside the minified Three.js library code; it performs no load.)
4. Browser acceptance via the ego-browser skill (ego lite v2.2.1, task space 2, page `p1`),
   viewport emulated to 1440×900, network emulated offline via CDP
   (`Network.emulateNetworkConditions {offline:true}`) and opened over `file://`:
   - Round 1 (smoke): page loaded, `THREE.REVISION=128`, zero captured page errors, zero fetch requests,
     zero resource entries. Screenshot inspected.
   - Round 2 (full tour): real mouse drag (orbit theta 0.8 → -0.76, phi clamped at 1.38) and real
     mouse wheel zoom (radius 54 → 11, clamped); scripted-camera close-ups of waiting room, warehouse,
     wheelhouse, underwater cutaway, top-down and water-side views; then continuous foreground
     observation polling scene state every ~1 s until animation time t=108.9 s.
   - Rounds 3–7 (fix-and-reverify): targeted re-shots after each fix round (details below).
     Final round: zero page errors, zero fetch requests, zero resource entries.

## Motion events observed (round 2, 90 s+ window)

- Lightning: flashes at t=18.04, 45.09, 66.59, 89.94 s (intervals 27.05 / 21.50 / 23.35 s);
  delayed model shake at +1.35 s after each flash. Single strikes at t≈18 s also confirmed in rounds 3–6.
- Gust/flicker windows: gust strength >0.8 logged at t=40.34 and t=74.6 (lamp/vending flicker is tied to these windows in code).
- Umbrella nudges: t=10.09, 41.01, 72.02, 103.08; umbrella x drifted 6.60 → 6.22.
- Snow whirlwind: visible grey cone/disc sweeping the south quay in screenshots at t≈17.9 and t≈19.4–20.2,
  and again in the t=57–64 s window (screenshot mark taken).
- Seagull flight attempt: flyer gull photographed mid-flap with wings raised at t≈23.8 s on the warehouse sign ledge;
  cycle repeats every 36 s (also in the 58–61 s and 94–97 s windows).
- Roof/eave snow: falling snow clumps from eaves, trees and quay edge observed continuously in screenshots
  (individual clumps visible mid-fall in close-ups); no separate timed avalanche moment was isolated (see Limitations).

## Defects found during acceptance and fixed

- Overexposed, washed-out grade → darkened sky/fog/lights and snow/water materials.
- Snow-curtain backdrop planes read as solid plastic walls → reduced to a single faded north curtain.
- Lighthouse beam too long/opaque → shortened and lowered opacity; apex aligned to lamp room.
- Distant breakwater snow cones looked like teeth → replaced with irregular snow mounds.
- Mooring buoys rendered white (hex colour passed through the material factory twice) → fixed call sites.
- Hull stripe/deck boxes protruded past the hull ends → shortened.
- Warehouse shutter gap too occluded and blackboard invisible → raised the half-open gap, shrank threshold
  snow, moved the auction blackboard just inside the shutter facing east; prices and rows now visible through the gap.
- Waiting-room fog/smiley never rendered: the fog planes were constructed with a texture object in place of a
  material, so they were skipped by the renderer → wrapped in `MeshBasicMaterial`; fog gradient, finger-drawn
  smiley and snowflake now visible, bench/cases/timetable/footprints still legible through and above the fog.
- Fish were invisible: the swim ticker read a non-existent `ph` field (actual field `phase`), producing NaN
  positions → fixed; five fish now swim visibly in the transparent cutaway (verified by scene-graph position
  dump and screenshot).
- Snow whirlwind invisible against snow → darker steel-blue points plus a translucent cone and ground disc.
- Fisherman's shed, extra crate stacks and rope coils added to the south-quay foreground; tree moved so it no
  longer occludes the signboard.

## Limitations

- Wheelhouse radar/fish-finder screens are canvas textures on planes facing the helmsman (aft); they are only
  legible from a close aft-quarter zoom. Their presence and the cabin interior (wheel, chart table, sliding
  thermos/cup, swinging raincoat/scarf, amulet/photo, working wipers) were verified in close-up screenshots,
  but screen text does not resolve in wide shots.
- Roof-snow avalanches are implemented as a continuous falling-clump pool from eaves/trees/masts plus quay-edge
  bank collapses; falling clumps were observed, but a distinct single avalanche event was not separately timed.
- Initial view renders ≈2,100 draw calls / ≈280k triangles (many small procedural meshes and outline edges).
  The animation clock ran in real time in the test browser, but no FPS figure was instrumented; low-end GPUs
  may drop frames.
- The south quay foreground is intentionally wide and mostly snow-covered per the prompt; it reads emptier than
  the west strip in the initial view.
- A hidden `window.__scene` test hook (orbit/state access for scripted verification) is present in the page;
  it renders no visible UI.
- Browser offline was emulated via CDP network conditions plus `file://`, not by disconnecting the machine network.

## Failures and human intervention

- Failures: none remaining in the delivered file. All defects found during rounds 1–6 were fixed and re-verified
  in rounds 3–7 except the partial items noted under Limitations.
- Human intervention required: none. Candidate collection and pushing are the organizer's responsibility;
  nothing was pushed from the isolated run folder.
