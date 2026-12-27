# The Hollow House

A browser-based, first-person psychological horror game. You step into an abandoned house on March Lane at night, searching for a way out while something tall and patient stands at the end of the hall.

Everything you see and hear is generated at runtime — the house is built from procedural geometry and canvas textures, and the entire soundscape is synthesised with the Web Audio API. There are no external models, textures, audio files or images in the build.

Built with **Next.js (App Router, JSX)**, **Three.js**, **React Three Fiber**, **Drei**, **Zustand** and the **Web Audio API**.

---

## Run it

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Production:

```bash
pnpm build
pnpm start
```

The game is a client-only experience — the 3D scene is loaded with `next/dynamic` (`ssr: false`) so Three.js never runs on the server. A desktop browser with WebGL is required (keyboard + mouse recommended). If WebGL cannot start, a friendly fallback screen is shown instead of a broken canvas.

---

## Controls

| Input | Action |
| --- | --- |
| **W A S D** / arrows | Move |
| **Mouse** | Look (click the scene to capture the pointer) |
| **Shift** | Sprint (drains stamina, makes noise the ghost can hear) |
| **C** (toggle) / **Ctrl** (hold) | Crouch — quiet, slow, harder to notice |
| **E** | Interact — read notes, take items, open/close doors, hide, leave hiding, unlock the exit |
| **F** | Toggle flashlight (limited battery, flickers when low) |
| **Esc** | Pause (in a note: put it down) |

If pointer lock is unavailable (some embeds / browsers), the game falls back to **hold the right mouse button and drag to look**.

---

## How to play

- **Objective:** get out of the house before dawn. The front door in the entrance hall is locked.
- **Find three truths** — a torn letter in the living room, Lily's diary in the bedroom, and the doctor's ledger on the cellar shelves. Each one saves a checkpoint and tells part of what happened to the Thorne family.
- **Find the iron key** on the workbench in the cellar, then unlock and walk through the front door.
- The ending you get reflects how much of the story you uncovered: all three truths gives the full ending.
- **Hide** in the wardrobe (bedroom), the tall cabinet (living room) or the root-cellar cupboard (basement). Hiding breaks line of sight and the ghost will lose you — **unless it saw you climb in** (if it is chasing you and close when you hide, it will pull you out).
- **Flashlight and noise matter.** A lit flashlight and sprinting make you easier to detect; crouching and dark corridors make you harder to find.
- **Checkpoints** save automatically at the entrance hall, living room, bedroom, cellar stairs, each clue and the key. After a game over you can wake at the last checkpoint. **Continue** on the title screen restores your last checkpoint.
- Looking at a note, the portrait, the mirror, the gramophone, the doll or the hall window lets you examine it (`E`).

### The ghost

A small state machine, not a scripted timer:

| State | Behaviour |
| --- | --- |
| **idle** | Dormant. The director decides when it appears. |
| **stalking** | Appears at the end of the hall, in a doorway, or before the backlit window. It watches. If you look at it and then look away, it is gone. If you approach, it vanishes. |
| **investigating** | Triggered by noise (sprinting, slams, picking up a clue). It walks the house via a nav graph, opens doors as it passes, searches, then gives up. If it sees you, it switches to chasing. |
| **chasing** | Line-of-sight and distance driven. It chases you through doorways; break sight for a few seconds and it drops to investigating your last known position. |
| **cooldown** | Retreats, waits, then becomes idle again. |

Its behaviour is deliberately reactive: staring at it from the window, sprinting through a corridor, slamming a door, taking the key, turning your back in the basement — all change what happens next.

---

## Screens & settings

- **Title screen** with a live 3D hallway and the ghost at the window: New Game, Continue (shows the saved checkpoint), Settings, Credits.
- **Intro** with skippable text, control reference, then *Enter the house*.
- **HUD:** minimal — objective tracker, interaction prompt shown only when you look at something usable, subtitle line, breath (stamina) and flashlight battery bars, a tiny crosshair, and a controls legend. Fear effects (vignette, fog density, heartbeat, breathing, subtle lens drift) build as danger gets close.
- **Pause menu:** resume, settings, return to last checkpoint, quit to title.
- **Note reader:** handwritten-style pages as a full-screen paper overlay (the game pauses while reading).
- **Game over** and two **escape endings** (full and partial).
- **Settings:** master / ambience / effects volume, look sensitivity, reduced motion, reduced jumpscares (replaces lunges and strobes with a blackout, a soft boom and text), graphics quality (Low / Medium / High). Settings save automatically.
- **Credits** panel documents the procedural asset approach and licences.

### Accessibility notes

- Reduced motion disables head-bob, strafe lean, FOV kick and ambient camera sway.
- Reduced jumpscares removes ghost lunges and strobing; scares become a fade to black with a low boom and a subtitle.
- All screens are keyboard reachable; the game itself is keyboard + mouse.
- The note reader uses high-contrast ink-on-paper serif text.

---

## Project structure

```
app/
  layout.tsx              fonts, metadata, viewport, dark theme
  page.jsx                client entry that lazy-loads the game (ssr: false)
  globals.css             design tokens + UI component styles
components/game/
  GameApp.jsx             Canvas, scene, UI overlays, WebGL error boundary
  scene/
    SceneRoot.jsx         composes the whole 3D scene
    Simulation.jsx        runs the engine tick + applies the camera each frame
    House.jsx             floors, ceilings, walls, wainscot, windows, stairs, joists
    Furniture.jsx         every prop: sofas, beds, wardrobe, boiler, workbench, doll…
    Doors.jsx             hinged doors with frames + exit-door hardware
    Lights.jsx            flickering lamps, bulbs, fixtures and window spotlights
    Atmosphere.jsx        fog controller, drifting fog sprites, dust, light shafts, wet-floor glints
    Items.jsx             the three notes, iron key, batteries (+ glow markers)
    GhostView.jsx         procedural ghost model + pose animation (stalk, chase, lunge, hair parting)
    FlashlightView.jsx    camera-driven spotlight with shadow + bounce fill
    materials.js          shared material library
  ui/
    TitleScreen.jsx  IntroScreen.jsx  Hud.jsx  NoteReader.jsx  PauseMenu.jsx
    SettingsPanel.jsx  CreditsPanel.jsx  GameOverScreen.jsx  EndingScreen.jsx  ScreenEffects.jsx
lib/game/
  plan.js                 floorplan data, collision segments, collision resolve, line of sight, nav graph + pathfinding, item/light/door definitions
  runtime.js              mutable per-frame state (player, ghost, doors, lights, fog, camera, director)
  store.js                Zustand store for discrete UI state (phase, progress, prompt, note, settings…)
  save.js                 localStorage settings + checkpoint save
  engine.js               main loop, phase transitions, checkpoints, jumpscares, ending, debug hook
  player.js               movement, collision, crouch, sprint/stamina, head-bob, footsteps, flashlight battery
  ghost.js                ghost AI state machine and navigation
  director.js             tension director: fear/fog, light failures, stalking schedule, whisper/footstep/creak events, basement scare, portrait tilt
  interaction.js          "what am I looking at" detection + prompt selection
  audio.js                Web Audio engine: wind, drone, creaks, footsteps, whispers, heartbeat, breathing, jumpscare
  textures.js             procedural canvas textures for every surface, note paper, portrait, window glow
  geo.js                  world-space UV tiling helpers
  input.js                keyboard, mouse, pointer lock + fallback look
```

### How it fits together

- `Simulation` calls `engine.tick(dt)` once per frame, then copies `runtime.camera` onto the Three.js camera. `tick` switches on the current phase (`title / intro / playing / note / paused / jumpscare / escaped / gameover`) and runs player → interaction → doors → ghost → director → audio.
- Rendering components never hold gameplay state. They read `runtime` inside `useFrame` (doors, ghost, lights, camera rig, dust) and subscribe to the Zustand store only for discrete things (progress, prompt, subtitles, phase, settings).
- `plan.js` is the single source of truth for the house: the same data drives rendered walls, collision segments (circle-vs-segment push-out with sliding), line-of-sight ray tests, door blockers, furniture AABBs, nav-graph pathfinding (Dijkstra + smoothing), item positions and light fixtures.
- **Textures** (`textures.js`) are drawn once into canvases (planks, plaster with cracks and stains, damask wallpaper, striped bedroom paper, wainscot, brick, ceiling water rings, concrete with wet pools, rugs, the family portrait, artworks, window glow, dust sprite, light shaft) and cached as `CanvasTexture`s. Box UVs are scaled per face in world units (`geo.js`) so one material tiles correctly on any wall size.
- **Audio** (`audio.js`) builds everything from noise buffers and oscillators on the first click: brown-noise wind with a wandering howl, sub drone, air hiss, door creaks (band-passed noise sweeps with tremolo), footstep thumps, ghost footsteps, whispers (formant-ish band-passed noise with syllabic envelopes), heartbeat and breathing driven by fear, room-specific one-shots (drips in the cellar, fireplace crackle, settling creaks) and the jumpscare stinger. Positions are panned relative to the player's facing. Master / ambience / effects gains are separate.
- **Scare director** (`director.js`) is event- and behaviour-driven:
  - fear tracks ghost state, distance, line of sight, hiding and progress; it drives fog density/colour, heartbeat, breathing, screen tunnel and camera micro-drift;
  - lights fail room by room as clues are found (bedroom lamp → living lamp → hall lamps → cellar light), with a flicker-then-pop;
  - the vestibule door slams when you enter the living room; the portrait tilts; doors creep shut out of sight; footsteps pass in the next room; whispers come from the side; the ghost's first sighting is staged at the window;
  - the first time you reach the cellar a short jumpscare plays (or a blackout + boom in reduced mode) before the ghost returns to its routine;
  - routine stalking, doorstep peeks, investigates and chases have their own cooldowns so events don't repeat back to back.
- **Checkpoints** are written to `localStorage` (`hollow-house-save-v1`). Settings use `hollow-house-settings-v1`. Delete those keys to reset.

### Performance

- Quality presets: **Low** (no shadows, fewer lights, DPR up to 1.0, no MSAA, fewer particles), **Medium** (flashlight shadow map, all lights, DPR up to 1.35), **High** (window spotlight also casts shadows, DPR up to 2, MSAA, 420 dust particles).
- Only two shadow-casting lights at most (flashlight; and the hall window spot on High). Point lights have no shadows.
- Wet-floor reflections are faked with glossy floor materials plus additive light pools/streaks instead of a planar reflection pass, so the scene is rendered once per frame.
- `dt` is clamped to 50 ms to prevent physics tunnels on slow frames; textures and geometries are built once and cached.
- A capped device pixel ratio and lazy client-only loading keep the initial page light.

---

## Verification (what was exercised)

Tested in the v0 preview browser (software WebGL) and via the debug hook:

- game boots; title → intro → gameplay; pointer lock + fallback look; pause/resume; settings; credits
- walk down the hall, living room, bedroom, stair ramp and cellar; collision against walls, furniture and closed doors; sprint stamina; crouch; flashlight toggle/battery
- all three notes open, register clues, update the objective tracker and save checkpoints; battery pickup; key pickup; inspect subtitles; door open/close
- ghost: staged first sighting at the window → vanishes when you look away; chase → catch → jumpscare → game over → wake at checkpoint; hiding; caught while hiding if seen entering
- locked front door → key → unlock → escape ending (partial and full endings)
- `pnpm build` completes without errors

A dev/test hook is available in the browser console as `window.__hollow` (state inspection, `quickStart()`, `teleport(x,z,yaw)`, `lookAt(x,y,z)`, `spawnStalk(node)`, `chase(x,z)`, `advance(seconds)`, `escape()`, …). It is not linked from the UI and does not affect normal play.

### Known limitations

- Hiding spots do not have animated doors (you enter through a prompt); the view switches to a slatted overlay.
- The ghost pathfinds on a hand-authored waypoint graph, so it can briefly brush furniture corners when cutting a line through a room.
- Audio requires a user gesture; before the first click the game is silent.
- Touch controls are not implemented — a keyboard and mouse are required.

---

## Assets & licences

- **Code:** original work for this project.
- **3D models:** none imported. The entire house, furniture, props and the ghost are generated from primitive geometry and `LatheGeometry` at runtime.
- **Textures / illustrations:** procedural canvas drawings generated in `lib/game/textures.js` (including the family portrait, landscape paintings and note paper).
- **Audio:** synthesised live with the Web Audio API; no recordings or music files.
- **Fonts:** [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono), served via Google Fonts / `next/font`, SIL Open Font License 1.1.
- **Libraries:** Next.js (MIT), React (MIT), Three.js (MIT), @react-three/fiber (MIT), @react-three/drei (MIT), Zustand (MIT), Tailwind CSS (MIT).
