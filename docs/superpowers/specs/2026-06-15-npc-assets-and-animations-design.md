# Design: NPC Asset Cohesion & Character Animations

**Date:** 2026-06-15
**Project:** Bodur's Quest (`artifacts/bodur-rpg`)
**Status:** Approved design — ready for implementation planning

## Goal

Make the game's characters look like they belong to one cohesive world and feel alive.
Two user requests:

1. **Make NPC assets fit the game theme** — the sprites currently clash (baked-in
   scenery, a sticker border, no grounding).
2. **Create animations for assets** — the characters are nearly static billboards.

## Context (current state)

- Art style is Don't Starve Together-inspired: dark painterly cartoon, heavy black
  outlines, moody green atmosphere (`GameEngine` lighting comments say "DST moody tones").
- Overworld characters are flat `THREE.Sprite` billboards, one static PNG each, loaded
  by name from `public/sprites/`.
- **Theme-fit problems** found by inspecting the PNGs:
  - `blacksmith.png` — anvil + forge fire + ground shadow baked into the image.
  - `king.png` — a green ground platform baked in at the bottom.
  - `zombie.png` — a white die-cut "sticker" border (a treatment nothing else has).
  - `player.png` / `spider.png` — clean cutouts but **no contact shadow**, so they float.
- **Animation** today is minimal and scattered inline in `GameEngine.update()`: a sine-wave
  idle bob, a sprite-flip for facing, per-enemy idle motions, and a defeat sink+shrink.
- The **combat screen** (`CombatUI.tsx`) does not use the sprites at all — it shows
  **emoji placeholders** (🕷️🧟🐍🦁) and a letter "B" for Bodur. It is a DOM/Tailwind
  turn-based panel. `framer-motion` is already a dependency.

## Decisions (locked with the user)

| Decision | Choice |
|---|---|
| Asset approach | **User supplies new art.** I write a style spec + handle grounding, wiring, animation. I cannot generate raster art in this environment. |
| Animation depth | **Polished procedural states** — transform-based, works with single static PNGs (no sprite sheets). |
| Combat sprites | **Yes** — replace emoji with the real sprites and animate attack/hit/death with framer-motion. |
| Art per character | **One sprite per character, reused** in overworld + combat (~10 PNGs). |
| Combat event signal | **Add a small `lastEvent` field to `CombatState`** so animations fire from real hit events (not HP-diff guessing). |
| Verification | **Visual + `pnpm run typecheck`.** No test runner added. |

## Architecture: Approach 1 (chosen)

A dedicated `SpriteAnimator` module owns per-character overworld motion; combat uses an
explicit event field consumed by framer-motion. No new dependencies.

The work is three loosely-coupled units that do not cross:

- **Art style spec** (`ASSETS.md`) — a document the user generates art against.
- **Overworld motion** (Three.js, `SpriteAnimator.ts` + `GameEngine.ts`).
- **Combat motion** (React, `CombatUI.tsx` + a `CombatState.lastEvent` field).

---

### Part 1 — Art style spec (`artifacts/bodur-rpg/ASSETS.md`)

A written guide so the regenerated sprites drop in cleanly and look cohesive. Contents:

- **Roster (keep existing filenames, drop-in):** `player, blacksmith, healer, priest,
  warrior, king, spider, zombie, snake, lion`.
- **Format rules:** transparent PNG; **no baked-in scenery, props, ground shadows, or
  borders** (fixes blacksmith forge, king platform, zombie sticker edge); character
  centered horizontally; **feet on a fixed bottom baseline** with consistent headroom;
  uniform canvas (recommend 512×640).
- **Style rules:** DST-style heavy dark outline, painterly cartoon shading, key light from
  upper-front. Palette pulled from the world: moody greens (`#2A4820`, `#1E3A15`), earth
  browns (`#3A2510`), warm highlight (`#F0D890`).
- **Pose rules:** neutral standing, ¾ view, horizontally flippable, arms readable so the
  combat lunge reads.
- **Per-character art-direction notes** calling out each current offender to avoid.

This fixes "fit the theme" at the source; the code changes below make any conforming art
sit and move correctly.

---

### Part 2 — Overworld motion (`src/game/SpriteAnimator.ts`, new)

A small focused class wrapping one character's sprite group + its ground shadow.

**Interface**
- `setState(state: 'idle' | 'walk' | 'aggro' | 'dead')`
- `setFacing(dir: 1 | -1)` — flips `sprite.scale.x` sign.
- `update(dt: number, time: number)` — computes transforms from current state + time +
  a per-instance phase offset (so characters don't bob in unison).

**State behaviors**
| State | Motion |
|---|---|
| `idle` | gentle vertical bob (amp ≈ 0.04) + breathing squash/stretch (scale.y up while scale.x down, ≈1.5%), period ≈ 2.5s |
| `walk` | faster bob + slight lean (`rotation.z` ≈ ±0.05 rad toward facing); player only |
| `aggro` | quicker stir + lean toward player + slight menace scale-up (≈ +6%); enemies when player within radius (≈ 6 world units) |
| `dead` | sink (y↓) + shrink (scale→0) + tip-over (`rotation.z`) + fade (material `opacity`→0) over ≈ 0.6s; replaces the current `removeEnemy` effect |

**Grounding — `createGroundShadow()`**
A radial-gradient `DataTexture` generated once and cached (mirrors the existing
`getToonGrad()` pattern). A flat plane at `y ≈ 0.02` under each character, sized to its
footprint (≈ width × 0.7), opacity ≈ 0.35, that subtly shrinks/dims as the character bobs
"up." This is the single biggest "stop floating" fix and grounds even art that has no
baked-in shadow.

**Atmospheric cohesion**
Keep `SpriteMaterial.fog = true` (default) so distant characters recede into the green fog.
No heavy tint — the conforming art provides cohesion. (A tiny tint constant may exist as a
tuning knob, defaulting to no-op.)

**`GameEngine` refactor**
Replace the scattered per-type sine math in `update()` with one `SpriteAnimator` per
player / NPC / enemy, stored alongside `npcMeshes` / `enemyMeshes`. Player: idle/walk.
NPCs: idle. Enemies: idle / aggro (radius check vs. player) / dead. Route `removeEnemy()`
through the animator's `dead` state.

---

### Part 3 — Combat motion (`CombatUI.tsx` + `types.ts` + `GameCanvas.tsx`)

**`CombatState.lastEvent` (new field, `types.ts`)**
```ts
lastEvent?: {
  source: 'player' | 'enemy';   // who acted
  type: 'attack' | 'heal';      // basic/heavy/skill all map to 'attack'
  lethal?: boolean;             // did this blow defeat the target?
  nonce: number;                // increments each event so identical actions re-fire
};
```
Set in `handleCombatAction` (and the enemy-turn timeout) whenever damage/heal/defeat
occurs. The `nonce` counter guarantees a repeated identical action still retriggers the
animation.

**`CombatUI` rendering & animation**
- Replace the emoji box and the "B" box with the real sprites
  (`import.meta.env.BASE_URL + 'sprites/<name>.png'`), each wrapped in a framer-motion
  element with its own `useAnimationControls`.
- On `lastEvent.nonce` change, run the matching sequence:
  - **`type: 'attack'`** → `source` **lunges** toward the opponent and returns; the target
    does a **hit-flash + shake + small knockback**; if `lethal`, the target then **fades +
    falls**.
  - **`type: 'heal'`** → `source` (player) does a **green pulse**; no opponent reaction.
  - **flee** → no animation (or a quick fade); not lethal.
- HP bars, MP bar, and the combat log are unchanged.

Layout note: enemy is on the left, player on the right, so the player lunges left and the
enemy lunges right.

---

## Data flow

- **Overworld:** `GameEngine.update(dt)` → each `SpriteAnimator.update(dt, time)` → Three.js
  transforms. Aggro is a per-frame distance check from enemy to player.
- **Combat:** `handleCombatAction` reducer sets `combat.lastEvent` (with bumped `nonce`) →
  `CombatUI` `useEffect([lastEvent.nonce])` → framer-motion controls run the sequence.

The two arenas never share animation code (different render targets, different toolchains).

## Files

- **New:** `src/game/SpriteAnimator.ts`, `ASSETS.md`
- **Edit:** `src/game/GameEngine.ts` (animators, shadows, aggro, death routing),
  `src/game/types.ts` (`lastEvent`), `src/components/GameCanvas.tsx` (set `lastEvent`),
  `src/components/CombatUI.tsx` (sprites + framer-motion)
- **User-supplied later:** 10 regenerated PNGs in `public/sprites/`

## Learning-mode contribution points

Two spots have genuine "feel" decisions; these will be scaffolded with signatures +
context and handed to the user rather than decided automatically:

1. The **idle squash-and-stretch breathing curve** in `SpriteAnimator`.
2. The **attack-lunge / hit-react keyframes** in `CombatUI`.

## Verification

- `pnpm run typecheck` passes.
- Run the game (`$env:PORT=19425; $env:BASE_PATH="/"; pnpm --filter @workspace/bodur-rpg run dev`)
  and confirm: characters are grounded (no floating), idle/walk/aggro read clearly,
  combat shows real sprites, and attack/hit/death animations fire on the right turns.

## Out of scope (YAGNI)

- Generating the raster art (user supplies it).
- Sprite-sheet / frame-based animation.
- Floating combat damage numbers, combat backgrounds, sound.
- A test runner / unit tests (verification is visual + typecheck).
