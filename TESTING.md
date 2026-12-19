# Validation report

## Automated checks

- Installed with npm on Node 24.22.3 after setting aside the archive's Windows node_modules. Vite 8.3.8 started on localhost. Production compilation succeeded with a bundle-size warning for the Three.js game chunk, approximately 644 kB before gzip.
- All nine Node tests passed. Run npm test from the project directory. Coverage includes pre-GO input lock, zero speed, coasting to rest, braking, pause, stationary score and distance, fixed markers, movement through a bend, wall containment and escape, a high-speed traffic impact, a single credited pass, a complete run and frozen finish stats for every level, waiting through traffic recycling, nitro, handbrake and reset.
- Simulated render intervals of 30, 60 and 120 Hz produced identical position, velocity, time and score after the same ten-second input trace at 120 physics steps per second.
- A separate Node sweep constructed all five models, set and checked a custom body color, and completed all 15 combinations of car and level with throttle held, using the actual dimensions and traffic. This exercised simulation without a renderer.
- Development stress checks sampled pairs every five ticks during idle periods, random steering and boosts, five runs per course. These caught a distant recycling overlap. After the spawn correction the repeated sample found no remaining overlaps. Random tests do not prove every traffic interaction safe.

## Browser checks

Headless Chromium used software WebGL through SwiftShader. Playwright drove controls and captured garage, grid, racing, finish, cockpit, far camera and portrait layouts. The normal loop was used for launch and keyboard acceleration. Longer tests temporarily exposed state in the browser harness and advanced the actual simulation in batches. That harness is separate from the shipped game.

- Inspected real day and night rendering, start and finish banners, the chase view, a live cockpit mirror, custom green supercar and blue muscle car, and the 390 × 844 garage layout. Exercised mouse orbit and zoom, reset view, level selection, settings, records, control help and compact car statistics.
- Selected car, paint, level, night mode, sound, impact shake and quality settings survived page reload. Checked keyboard pause, pause settings, resume, camera cycling, vehicle reset, repeated restart and lobby return.
- Completed levels 1–3 through the browser simulation and used Next level twice, then Play again. Verified three separate time and score entries and the return to level one at zero progress.
- Five consecutive restarts of the same course after camera changes showed constant renderer resource counts of 243 geometries and 14 textures. This is a bounded resource check, not an exhaustive memory profile.
- Tested Play.html as a self-contained document served over local HTTP. The managed browser blocks direct file URLs. Double-click launch could not be verified here.

## Limits

The simulation checks do not measure actual GPU frame rates. Consistent 60 FPS on physical gaming hardware, subjective handling, sound quality, physical touch input, other browsers and the full matrix of car, lighting, traffic and camera combinations were not independently validated. Dense lane changes and grazing contacts use conservative projected boxes. The world is flat and steering is road assisted. If hardware acceleration is unavailable, use the lower graphics setting or switch to a WebGL 2 device.
