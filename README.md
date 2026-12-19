# Redline 3D

A three-stage highway championship for keyboard and a WebGL 2 browser. The project keeps the original Three.js vehicles, cockpits, scenery, coin chains, nitro and Vite workflow.

## Play

Extract the ZIP first. Open **Play.html** in a recent desktop Chrome, Edge or Firefox browser for the packaged game. Enable hardware acceleration. Local file storage policies vary by browser. Use the development server for reliable records and for source edits.

## Develop and build

Install Node.js 22.12 or newer (tested on Node 24.22.3). In a terminal in the extracted Need_For_Speed_3D folder, run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite, normally http://localhost:5173. The first install downloads the locked dependencies. Runtime assets and fonts are local. To test and build, run

```sh
npm test
npm run build
npm run preview
```

Open the preview URL, normally http://localhost:4173. Serve dist/ at the web root for deployment. The build writes dist/ and leaves Play.html unchanged. To regenerate the portable file after a production build, run `node scripts/standalone.mjs`. Use Ctrl+C to stop a server.

## Driving

Select a car with the arrows or keys 1–5. Drag the car to orbit, scroll to zoom, or choose Reset view. Pick a paint swatch or use + for any color. Choose a course and time of day. Start race begins a three-second countdown. Hold W at GO.

| Keys | Function |
| --- | --- |
| W / Up | Accelerate |
| S / Down | Brake |
| A, D / Left, Right | Steer |
| Space | Handbrake |
| Shift / Ctrl | Nitro above 2 m/s, with more than 20% charge to engage |
| C | Chase, cockpit, far chase |
| R | Stop and realign in a clear lane at the current station |
| P / Esc | Pause or resume, close a submenu |
| N | Toggle day and night |

The steering assist follows the road tangent. Tap to adjust your line, hold to move across lanes. Release steering to settle on your line. If a direct impact stops the car, release the steering key aimed at the wall and accelerate away. No reverse gear. The timer includes time spent stopped after GO. Losing window focus pauses an active race.

The starting grid is station zero. Its banner sits 9 m ahead. The car's center crossing the finish station ends timing. Only new forward track distance scores. Speed and clean stretches raise points per meter. A clean pass earns 150 or 250 for a close pass, once per traffic vehicle encounter. A gold coin gives 50 points and 12 nitro. Contacts deduct points based on closing speed and reset the clean streak. Results show average course speed and peak vehicle speed.

All courses are selectable. Completed courses are checked in the selector. Next level carries the vehicle, paint and light setting forward. Play again on the last stage starts level one. Best time and best score are independent per course across cars and lighting modes. Preferences and results use localStorage under redline-v1 on the current origin.

## Implementation and tuning

- src/config.js holds car characteristics, lane spacing, the 120 Hz step and stage settings. Pine Valley is 2 km with 8 vehicles at 40–70 km/h. Skyline Run is 4 km with 15 at 60–100. Summit Pass is 6 km with 24 at 80–140. These are cruise targets before avoidance braking.
- src/main.js owns the single animation loop, input routing, menu transitions and fixed-step accumulator. A frame contributes at most 250 ms to avoid runaway catch-up after stalls. A heavily overloaded device can therefore run in slow motion.
- src/environment/track.js integrates a unit tangent at one-meter intervals. Station s follows centerline arc length, x is signed lateral offset. The same mapping places chassis, road, props and pickups. The road stays in world space and only the camera and dynamic objects travel. Offsets affect travel through bends.
- src/player/player.js uses speed-limited steering, a bicycle yaw-rate approximation, tire grip limit, automatic alignment and a barrier contact latch. Collision dimensions come from carModel.js. Yaw expands the conservative road-aligned bounds. Roll is visual only. The solver uses short substeps and nearby pairs, without rigid-body spins or deformable damage.
- src/game/gameManager.js owns countdown, driving, results, scoring and reset. traffic.js handles lane reservations, following, recycling and contacts. collectibles.js manages stationary pickups. Rendering pools persist across restarts. A level change releases the old track. Lighting uses a directional shadow map, studio environment reflections, spot headlights and projected light patches for traffic and lamps.
- src/ui/ handles menus and telemetry. src/core/ contains Web Audio synthesis, storage and formatting. Quality in Settings caps pixel ratio and switches real-time shadows. Lower it on slower GPUs.
- The garage supports touch orbit. Racing needs a keyboard. This is a single-player assisted highway racer with a flat road, synthetic sounds and simplified AI. Traffic and decoration layouts vary between runs.

Three.js uses the MIT license. Barlow and Barlow Condensed use the SIL Open Font License. The packaged HTML embeds license text. All car shapes and scenery are generated in code from the supplied project or extensions to it.
