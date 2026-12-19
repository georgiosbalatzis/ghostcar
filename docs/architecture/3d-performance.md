# 3D view: performance record

Measured on 29 Sep 2026 with Suzuka and Monza e2e fixtures (no live API).

## Scene rules

- Use one world frame in metres for the track and every driver. OpenF1 positions are in decimetres; raw x and y are the ground plane and raw z is elevation. In the scene, world y is elevation, so keep the shared frame to compare paths correctly.
- Resample the road centreline by arc length so placement follows track distance.
- Place each car from the shared clock with `fractionAtTime` on that driver's own timestamps. Shared progress would put cars back in lockstep.
- Rebuild the scene when the track, driver paths, circuit flip or elevation relief changes. Update theme, track colouring, driver colours, camera and racing-line visibility in place.
- Return `dispose()` for resources owned outside the scene graph so repeated scene changes release them.
- Load the car model once per page to avoid duplicate model loads.
- Reuse scratch vectors and frame objects in the render loop to avoid per-frame allocations.
- Use DOM overlays for name chips, HUD and minimap.
- Show dominance and sector lines only when the gap trace is reliable, matching the 2D view's data gate.
- Treat a viewport narrower than 768 px as mobile; the stage itself can be narrow beside the analysis rail on desktop.
- Keep `sceneTheme.js` aligned with `tokens.css`; `tests/unit/scene-theme.test.js` checks the palette. Roads are not tone-mapped and have no reflections.
- `cam=` accepts `orbit | top | follow1-4 | onboard1-4 | tv`; `cinematic` maps to `tv`.
- Wheel and one-finger touch control the page unless Ctrl/⌘ is held or full screen is active.
- `window.__ghostcar3d` is available in dev builds and under `navigator.webdriver`; `?debug3d=1` logs draw calls and triangles every five seconds.

## Frame cost

`renderer.info.render`, four drivers, Chase camera, 1440 × 900:

| | Measured | Budget |
|---|---|---|
| Draw calls | 55 | 90 |
| Triangles | 90,736 | 250,000 |

The count does not depend on the pixel ratio. `tests/e2e/robustness.smoke.spec.js` holds it to the budget. Add
`?debug3d=1` to the address to log both every 5 s in the console (`[3D] 55 draw calls, 90736 triangles`);
without it nothing logs.

## Frame rate

Apple M3 Pro, Chrome (visible window, real GPU: ANGLE Metal), 1440 × 900 at device pixel ratio 2, four drivers,
10 s of playback at 0.25×:

| Camera | Frames per second |
|---|---|
| Overview | 120.2 |
| Chase | 120.0 |
| TV | 120.1 |

The M3 Pro reached the ProMotion display's refresh rate. On phones, adaptive quality targets at least 30 fps in Overview and Chase.

The headless test browser renders with SwiftShader (software), so its frame rates say nothing about real
hardware and are not recorded.

## Allocation

Chrome's sampling heap profiler over 15 s of playback at 0.25× (four drivers, 1440 × 900), summed by source:

| Camera | Sampled total | `renderLoop.js` | `labels.js` |
|---|---|---|---|
| Overview | 949 kB | 85 kB | 42 kB |
| Chase | 1255 kB | 80 kB | 22 kB |
| TV | 1253 kB | 89 kB | 52 kB |

The scene's own share is about 8–12%, roughly 0.3 kB a frame for the loop and the transform strings of chips that
moved. The rest is React re-rendering the page every 80 ms (the clock, the readout, the tables) and three.js
internals. The frame builds no arrays or objects: the loop, car placement, camera rig and labels reuse their
scratch state.

V8 garbage collections in 15 s of playback (Chase): 29 minor, 2 major. The 2D view, which re-renders the page every
frame, has 62 minor and 14 major over the same 15 s.

## Disposal

Every builder that owns something outside the scene graph returns `dispose()` (environment, track, cars, racing
lines), and the scene graph and renderer follow. The WebGL capability probe runs once per page and releases its context.
`tests/e2e/robustness.smoke.spec.js` toggles 2D and 3D ten times: geometry and texture counts return to their first
values (±2), and only one WebGL context is left alive.
