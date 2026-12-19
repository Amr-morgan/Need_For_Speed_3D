# Project review and changes

## Findings from the archive

The input was an unbundled Vite project with Windows dependencies, Git metadata, two starter SVG files and procedural models, materials, canvas textures and shaders. No external 3D model loader or texture download was needed. A clean npm installation replaced the platform-specific dependency folder during development.

The old main entry disabled forward movement, set cruise to 28 m/s, and attached a second speed controller to scoring. The road and environment update methods did nothing. Traffic and coins moved relative to a separate clock and the finish coordinate had no race logic. These paths could report motion while the player was stopped. The original controls, menu and nitro listener disagreed about Space, Shift, Ctrl, WASD and pause. The player could only use a central strip of the road. Collision checks built scene bounds repeatedly, then ended the run on contact. Lighting setup existed twice. The five detailed cars, interiors, driver displays, paint shader, exhaust effects, cockpit views, scenery factories and arches provided reusable work.

The handling goals draw on the quick steering recovery and speed-sensitive chase framing of Need for Speed, the short boost and clear feedback of Asphalt, the garage and event flow of Forza Horizon and the passing lines and risk rewards of Traffic Racer. These are qualitative design references. No assets or proprietary handling data were imported.

## Modified files

| Path | Main change |
| --- | --- |
| index.html | Game title and local assets |
| package.json, package-lock.json | Local fonts, test script and dependency resolution |
| public/favicon.svg | Original racing mark |
| src/main.js | One fixed-step loop, state transitions, input and renderer coordination |
| src/config.js | Five car profiles and three course profiles |
| src/core/storage.js | Preferences, per-course records, completion markers and legacy high score |
| src/core/utils.js | Damping, clamping and telemetry formatting |
| src/environment/environmentObjects.js | Instanced vegetation, lights, skyline and mountains in static sections |
| src/environment/lighting.js | Shared sun, ambient and rim lights, local shadow coverage |
| src/environment/road.js | Curved geometry, procedural asphalt, grid, banners, distance signs and barriers |
| src/environment/scene.js | Studio, lighting modes, headlights, reflection environment and GPU cleanup |
| src/game/collectibles.js | Fixed coin positions and pooled meshes |
| src/game/gameManager.js | Countdown, pause, race, contact penalties, progress, finish and reset |
| src/game/traffic.js | Independent AI, lane checks, clearance, contact resolution and vehicle pool |
| src/player/camera.js | Garage controls, three driving views, rear mirror and impact response |
| src/player/carModel.js | Batched rigid meshes, correct eye height and distance-driven tires |
| src/player/controls.js | Unified driving keys with handbrake and nitro |
| src/player/player.js | Physical state, acceleration, braking, steering and wall contact |
| src/style.css | Responsive menus, garage, telemetry and overlays |
| src/ui/hud.js | Live race data and feedback |
| src/ui/menu.js | Garage, stage selection, settings, pause, records and results |

## Added files

| Path | Purpose |
| --- | --- |
| src/core/audio.js | Synthesized engine, brake, collision, countdown and reward sounds |
| src/environment/track.js | Shared mapping from distance and lateral position into world coordinates |
| tests/race.test.js | Node regression tests |
| scripts/standalone.mjs | Portable HTML packager |
| Play.html | Built game with embedded code, fonts, icon and license notices |
| README.md, CHANGES.md, TESTING.md | Setup, review, file inventory, tests and limitations |

The archive leaves out node_modules, repository history, development caches and dist. Play.html is the ready-to-run build.
