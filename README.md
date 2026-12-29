# Halcyon Thermopile

A 2D cyber-ocean thermal logic puzzle game built with vanilla HTML, CSS, Canvas, and Web Audio API. Opens directly from `index.html` with no server required.

## How to Play
1. **Harvest Cooling Embers** — Move to glowing embers and press `E`, `Space`, or click to gather heat into your rig.
2. **Charge Hot & Cold Nodes** — Feed **Hot** nodes during **Expansion** (`1.35x` bonus) and chill **Cold** nodes during **Contraction** (`1.35x` bonus).
3. **Power Ordered Doors** — Triggering temperature surges powers doors in sequence until they open.
4. **Dodge Eddies & Reach the Exit** — Avoid patrolling eddies (knockback + heat loss) and enter the teal exit before the moon-tide timer expires.

## Controls
- `WASD` / `Arrow Keys` or `Click`: Move drone
- `Space` / `E`: Harvest ember or charge nearby node
- `R`: Restart current level
- `M`: Mute / unmute audio
- `Esc`: Return to Level Select

## Project Structure
- `index.html` — Homepage, Level Select, `#game-view` HUD, 16:10 canvas, and Win/Lose popup
- `styles.css` — Dark ocean cyber theme (`#061017`, `#0c1c26`, cyan, teal, amber), responsive layout, focus outlines, and temperature bar
- `src/audio.js` — Procedural Web Audio `SoundEngine` (`window.Halcyon.sound`)
- `src/levels.js` — Playable 960×600 level definitions (`window.Halcyon.LEVEL_DATA`)
- `src/game.js` — `ThermopileGame` loop, collision helpers, player actions, rules, VFX, and canvas renderer
- `src/main.js` — Connects UI, `localStorage` persistence (cleared levels & best times), and `ThermopileGame`

## Level Progression
1. **Sheltered Cove Tidepools** (Easy) — 2 embers, 1 thermopile, 1 door (2 surges), no eddies
2. **Moon Tide Surge** (Easy+) — 95s timer, 4 embers, 2 thermopiles, 2 ordered doors, 3 patrolling eddies
3–10. **Amber Vent Channel** through **Halcyon Thermopile Core** — progressive catalog unlocked sequentially as each prior level is cleared.
