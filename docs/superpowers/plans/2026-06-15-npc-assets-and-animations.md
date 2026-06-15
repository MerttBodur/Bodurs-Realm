# NPC Asset Cohesion & Character Animations — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Bodur's Quest characters cohesive and alive — ground the sprites, give them polished procedural overworld motion, and replace the combat screen's emoji placeholders with the real sprites driven by framer-motion.

**Architecture:** A new `SpriteAnimator` class owns per-character overworld motion (Three.js transforms on the sprite child + a ground contact shadow). Combat animation is driven by a new explicit `CombatState.lastEvent` field that `CombatUI` consumes via framer-motion. The two arenas never share animation code.

**Tech Stack:** TypeScript, Three.js (overworld, `THREE.Sprite` billboards), React 19 + framer-motion (combat DOM), Vite.

**Verification model:** No test runner exists and the user opted for visual verification. Each task is gated by `pnpm --filter @workspace/bodur-rpg run typecheck` plus a described manual check in the running game. Run the game with:
```powershell
$env:PORT=19425; $env:BASE_PATH="/"; pnpm --filter @workspace/bodur-rpg run dev
```
then open http://localhost:19425/ .

**Spec:** `docs/superpowers/specs/2026-06-15-npc-assets-and-animations-design.md`

**Commit/branch note:** All `git` steps assume the user has approved committing. Work happens in the `Bodurs-Realm/` repo (nested git repo). If on `main`, create the branch in Task 0 first.

---

## File Structure

| File | Responsibility | Change |
|---|---|---|
| `artifacts/bodur-rpg/ASSETS.md` | Art style guide the user generates the 10 PNGs against | Create |
| `artifacts/bodur-rpg/src/game/SpriteAnimator.ts` | Ground-shadow factory + per-character procedural animation | Create |
| `artifacts/bodur-rpg/src/game/GameEngine.ts` | Wire animators for player/NPCs/enemies; aggro; death routing | Modify |
| `artifacts/bodur-rpg/src/game/types.ts` | Add `lastEvent` to `CombatState` | Modify |
| `artifacts/bodur-rpg/src/components/GameCanvas.tsx` | Set `lastEvent` on each combat action | Modify |
| `artifacts/bodur-rpg/src/components/CombatUI.tsx` | Render real sprites; framer-motion attack/hit/heal/death | Modify |

All paths below are relative to `Bodurs-Realm/`.

---

## Task 0: Create feature branch

**Files:** none

- [ ] **Step 1: Branch off main (only if user approved committing)**

```bash
cd "Bodurs-Realm"
git checkout -b feat/asset-animations
```

- [ ] **Step 2: Confirm clean starting typecheck**

Run: `pnpm --filter @workspace/bodur-rpg run typecheck`
Expected: exits 0 (no errors) — establishes a green baseline.

---

## Task 1: Art style guide (`ASSETS.md`)

**Files:**
- Create: `artifacts/bodur-rpg/ASSETS.md`

- [ ] **Step 1: Write the art style guide**

Create `artifacts/bodur-rpg/ASSETS.md` with this content:

````markdown
# Bodur's Quest — Character Art Guide

The game world is a **Don't Starve Together-inspired** isometric RPG: dark painterly
cartoon, heavy black outlines, moody green atmosphere. Every character sprite must read as
part of that one world. Generate replacements for the 10 PNGs in `public/sprites/` using
these rules.

## Roster (keep these exact filenames — they are drop-in replacements)

`player.png`, `blacksmith.png`, `healer.png`, `priest.png`, `warrior.png`, `king.png`,
`spider.png`, `zombie.png`, `snake.png`, `lion.png`

## Format rules (hard requirements)

- **Transparent background.** PNG with alpha.
- **No baked-in scenery, props, ground shadows, or borders.** Just the character. (The old
  `blacksmith.png` had a forge + anvil, `king.png` had a green platform, `zombie.png` had a
  white sticker border — none of that.)
- **Canvas 512×640**, character centered horizontally.
- **Feet on a fixed baseline:** the character's feet sit at ~92% of the height (small,
  consistent bottom margin) with headroom above. This makes every sprite ground correctly
  in-engine.
- Consistent relative scale: the king/lion may be larger, but proportions stay believable.

## Style rules

- Heavy dark outline, painterly cartoon shading.
- Key light from the upper-front; soft.
- Palette anchored to the world: moody greens (`#2A4820`, `#1E3A15`), earth browns
  (`#3A2510`), warm highlight (`#F0D890`).

## Pose rules

- Neutral standing pose, ¾ view.
- Roughly symmetrical so a horizontal flip reads as "facing the other way."
- Arms visible and readable — the combat screen lunges the whole sprite, so silhouette
  matters.

## Per-character notes

- **player** — young hero, sword + light armor. Clean cutout (current one is close).
- **blacksmith** — burly, apron. NO anvil/forge/fire in the image.
- **healer / priest** — robed casters; distinct colors.
- **warrior** — armored guard.
- **king** — regal robe + crown. NO ground platform under him.
- **spider / snake / lion** — keep painterly monster style on transparent bg.
- **zombie** — NO white die-cut sticker outline; same treatment as the others.
````

- [ ] **Step 2: Commit**

```bash
cd "Bodurs-Realm"
git add artifacts/bodur-rpg/ASSETS.md
git commit -m "docs: add character art style guide"
```

---

## Task 2: `SpriteAnimator` module + ground shadow

**Files:**
- Create: `artifacts/bodur-rpg/src/game/SpriteAnimator.ts`

This module is self-contained and typechecks without being wired in yet.

- [ ] **Step 1: Create the ground-shadow factory and animator class**

Create `artifacts/bodur-rpg/src/game/SpriteAnimator.ts`:

```ts
import * as THREE from 'three';

export type AnimState = 'idle' | 'walk' | 'aggro' | 'dead';

const TWO_PI = Math.PI * 2;
const DEATH_DURATION = 0.6; // seconds

// ─── Shared soft contact-shadow texture (generated once) ──────────────────────
let _shadowTex: THREE.DataTexture | null = null;
function getShadowTexture(): THREE.DataTexture {
  if (_shadowTex) return _shadowTex;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - c) / c;
      const dy = (y - c) / c;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const a = (1 - d) * (1 - d); // soft quadratic falloff
      const i = (y * size + x) * 4;
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = Math.round(a * 180);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return (_shadowTex = tex);
}

export function createGroundShadow(width: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.6),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  mesh.renderOrder = -2;
  return mesh;
}

export function disposeAnimatorShared() {
  if (_shadowTex) {
    _shadowTex.dispose();
    _shadowTex = null;
  }
}

// ─── Per-state motion parameters ──────────────────────────────────────────────
interface MotionParams {
  bobY: number;
  squashX: number;
  squashY: number;
  leanAmp: number;
  freq: number;
}

function paramsFor(state: AnimState): MotionParams {
  switch (state) {
    case 'walk':
      return { bobY: 0.10, squashX: 0.04, squashY: 0.04, leanAmp: 0.05, freq: 6.0 };
    case 'aggro':
      return { bobY: 0.08, squashX: 0.05, squashY: 0.05, leanAmp: 0.07, freq: 5.0 };
    default: // idle
      return { bobY: 0.05, squashX: 0.02, squashY: 0.02, leanAmp: 0.0, freq: 2.2 };
  }
}

// ── LEARNING HANDOFF #1: the breathing curve ──────────────────────────────────
// Returns a value in roughly [-1, 1] driving bob + squash/stretch. A plain sine is
// the default; the user may replace this to change how "alive" idle feels (e.g. a
// curve that dwells at the bottom like a real breath).
export function breathingCurve(phase: number): number {
  return Math.sin(phase);
}

// ─── Animator ─────────────────────────────────────────────────────────────────
export class SpriteAnimator {
  private sprite: THREE.Sprite;
  private spriteMat: THREE.SpriteMaterial;
  private shadow: THREE.Mesh;
  private shadowMat: THREE.MeshBasicMaterial;
  private baseW: number;
  private baseH: number;
  private state: AnimState = 'idle';
  private facing: 1 | -1 = 1;
  private phase: number;
  private deadT = 0;

  constructor(group: THREE.Group, width: number, height: number) {
    this.baseW = width;
    this.baseH = height;
    this.phase = Math.random() * TWO_PI;

    const sprite = group.children.find(
      (c) => (c as THREE.Sprite).isSprite,
    ) as THREE.Sprite | undefined;
    if (!sprite) throw new Error('SpriteAnimator: group has no Sprite child');
    this.sprite = sprite;
    this.spriteMat = sprite.material as THREE.SpriteMaterial;

    this.shadow = createGroundShadow(width * 0.85);
    this.shadowMat = this.shadow.material as THREE.MeshBasicMaterial;
    group.add(this.shadow);
  }

  setState(state: AnimState) {
    if (this.state === 'dead') return; // dead is terminal
    this.state = state;
  }

  setFacing(dir: 1 | -1) {
    this.facing = dir;
  }

  isDeadDone(): boolean {
    return this.state === 'dead' && this.deadT >= 1;
  }

  update(dt: number, time: number) {
    if (this.state === 'dead') {
      this.deadT = Math.min(1, this.deadT + dt / DEATH_DURATION);
      const k = this.deadT;
      const s = Math.max(0, 1 - k);
      this.sprite.position.y = this.baseH / 2 - k * (this.baseH * 0.5);
      this.spriteMat.rotation = k * 0.6 * this.facing;
      this.sprite.scale.set(this.baseW * this.facing * s, this.baseH * s, 1);
      this.spriteMat.opacity = 1 - k;
      this.shadow.scale.setScalar(s);
      this.shadowMat.opacity = 0.55 * s;
      return;
    }

    const p = paramsFor(this.state);
    const t = (time + this.phase) * p.freq;
    const breath = breathingCurve(t); // -1..1

    this.sprite.position.y = this.baseH / 2 + breath * p.bobY;
    this.sprite.scale.set(
      this.baseW * this.facing * (1 - breath * p.squashX),
      this.baseH * (1 + breath * p.squashY),
      1,
    );
    this.spriteMat.rotation =
      p.leanAmp > 0 ? Math.sin(t) * p.leanAmp * this.facing : 0;

    // Shadow shrinks/dims while the character is "up" in the bob.
    const up = Math.max(0, breath);
    this.shadow.scale.setScalar(1 - up * 0.18);
    this.shadowMat.opacity = 0.55 - up * 0.15;
  }

  dispose() {
    this.shadow.geometry.dispose();
    this.shadowMat.dispose();
    this.shadow.removeFromParent();
  }
}
```

- [ ] **Step 2: Typecheck the new module**

Run: `pnpm --filter @workspace/bodur-rpg run typecheck`
Expected: exits 0. (Module compiles standalone; not wired in yet.)

- [ ] **Step 3: Commit**

```bash
cd "Bodurs-Realm"
git add artifacts/bodur-rpg/src/game/SpriteAnimator.ts
git commit -m "feat: add SpriteAnimator with ground contact shadows"
```

---

## Task 3: Wire player + NPC animators into GameEngine

**Files:**
- Modify: `artifacts/bodur-rpg/src/game/GameEngine.ts`

- [ ] **Step 1: Import the animator and add fields**

At the top of `GameEngine.ts`, add to the existing import block:

```ts
import { SpriteAnimator, disposeAnimatorShared } from './SpriteAnimator';
```

In the class field declarations (near `private npcMeshes = new Map...`), add:

```ts
  private playerAnimator!: SpriteAnimator;
  private npcAnimators = new Map<string, SpriteAnimator>();
  private enemyAnimators = new Map<string, SpriteAnimator>();
  private elapsed = 0;
```

- [ ] **Step 2: Build animators when characters are created**

In `createPlayer()`, after `this.scene.add(this.playerGroup);` add:

```ts
    this.playerAnimator = new SpriteAnimator(this.playerGroup, 1.7, 2.0);
```

In `createNPCs()`, inside the `NPC_DATA.forEach` loop, after `this.npcMeshes.set(npc.id, mesh);` add:

```ts
      this.npcAnimators.set(
        npc.id,
        new SpriteAnimator(mesh, isKing ? 2.0 : 1.7, isKing ? 2.4 : 2.0),
      );
```

In `createEnemies()`, inside the `ENEMY_DATA.forEach` loop, after `this.enemyMeshes.set(enemy.id, mesh);` add:

```ts
      this.enemyAnimators.set(enemy.id, new SpriteAnimator(mesh, w, h));
```

- [ ] **Step 3: Replace the player/NPC motion in `update()`**

In `update(delta)`, replace this existing block:

```ts
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.position.y = Math.sin(t * 2.5) * 0.04;

    // Flip player sprite left/right
    const playerSprite = this.playerGroup.children[0] as THREE.Sprite;
    if (playerSprite?.isSprite) {
      const s = playerSprite.scale;
      playerSprite.scale.set(Math.abs(s.x) * this.playerFacing, s.y, s.z);
    }

    // Animate NPCs — gentle bob
    this.npcMeshes.forEach((mesh, id) => {
      const offset = NPC_DATA.findIndex(n => n.id === id);
      mesh.position.y = Math.sin(t + offset * 1.3) * 0.04;
    });
```

with:

```ts
    this.elapsed += delta;
    this.playerGroup.position.copy(this.playerPos);

    const moving = this.playerTarget !== null;
    this.playerAnimator.setFacing(this.playerFacing === -1 ? -1 : 1);
    this.playerAnimator.setState(moving ? 'walk' : 'idle');
    this.playerAnimator.update(delta, this.elapsed);

    this.npcAnimators.forEach((anim) => anim.update(delta, this.elapsed));
```

Note: `this.playerGroup.position.y` is no longer set here — it stays at the ground (the
animator bobs the sprite child instead, keeping the shadow on the floor).

- [ ] **Step 4: Typecheck**

Run: `pnpm --filter @workspace/bodur-rpg run typecheck`
Expected: exits 0. (The enemy `forEach` block in `update()` still references `t`; leave it
until Task 4. `t` is still defined at the top of `update()`.)

- [ ] **Step 5: Visual check**

Run the dev server and confirm: the player and the 5 NPCs each have a soft oval shadow on
the ground, breathe gently when idle, and the player bobs faster + leans while walking
(click to move). NPCs no longer float.

- [ ] **Step 6: Commit**

```bash
cd "Bodurs-Realm"
git add artifacts/bodur-rpg/src/game/GameEngine.ts
git commit -m "feat: ground and animate player + NPCs via SpriteAnimator"
```

---

## Task 4: Enemy idle/aggro + death routing

**Files:**
- Modify: `artifacts/bodur-rpg/src/game/GameEngine.ts`

- [ ] **Step 1: Add the aggro radius constant**

Near the other movement constants at the top of the file (e.g. after `const MOVE_SPEED = 6.0;`), add:

```ts
const AGGRO_RADIUS = 6.0;
```

- [ ] **Step 2: Replace the enemy animation block in `update()`**

In `update(delta)`, replace this existing block:

```ts
    // Animate enemies
    this.enemyMeshes.forEach((mesh, id) => {
      if (this.defeatedEnemyIds.has(id)) return;
      const ed = ENEMY_DATA.find(e => e.id === id);
      if (!ed) return;
      const offset = ENEMY_DATA.indexOf(ed);

      if (ed.type === 'spider') {
        mesh.position.y = Math.abs(Math.sin(t * 3.5 + offset)) * 0.08;
      } else if (ed.type === 'snake') {
        mesh.position.z = ed.position.z + Math.sin(t * 1.8 + offset) * 0.38;
      } else if (ed.type === 'lion') {
        mesh.position.y = Math.sin(t * 1.4 + offset) * 0.05;
      } else {
        // zombie shamble
        mesh.position.y = Math.abs(Math.sin(t * 0.8 + offset)) * 0.06;
      }
    });
```

with:

```ts
    // Animate enemies — idle, or aggro when the player is close; remove when death is done.
    this.enemyAnimators.forEach((anim, id) => {
      const ed = ENEMY_DATA.find((e) => e.id === id);
      if (!ed) return;

      if (this.defeatedEnemyIds.has(id)) {
        anim.update(delta, this.elapsed);
        if (anim.isDeadDone()) {
          const mesh = this.enemyMeshes.get(id);
          if (mesh) {
            this.scene.remove(mesh);
            this.enemyMeshes.delete(id);
          }
          anim.dispose();
          this.enemyAnimators.delete(id);
        }
        return;
      }

      const dx = this.playerPos.x - ed.position.x;
      const dz = this.playerPos.z - ed.position.z;
      const near = Math.hypot(dx, dz) < AGGRO_RADIUS;
      anim.setFacing(dx >= 0 ? 1 : -1);
      anim.setState(near ? 'aggro' : 'idle');
      anim.update(delta, this.elapsed);
    });
```

- [ ] **Step 3: Remove the now-unused `t` variable**

At the top of `update(delta)`, delete this line (nothing references `t` anymore):

```ts
    const t = Date.now() * 0.0015;
```

- [ ] **Step 4: Route death through the animator in `removeEnemy()`**

Replace the entire `removeEnemy` method body:

```ts
  public removeEnemy(enemyId: string) {
    this.defeatedEnemyIds.add(enemyId);
    const mesh = this.enemyMeshes.get(enemyId);
    if (!mesh) return;
    let frame = 0;
    const sink = () => {
      frame++;
      mesh.position.y -= 0.07;
      mesh.scale.setScalar(Math.max(0, 1 - frame * 0.05));
      if (frame < 20) requestAnimationFrame(sink);
      else this.scene.remove(mesh);
    };
    sink();
  }
```

with:

```ts
  public removeEnemy(enemyId: string) {
    this.defeatedEnemyIds.add(enemyId);
    // The death animation + scene removal are handled by the enemy's SpriteAnimator
    // in the update loop (state 'dead' -> isDeadDone -> remove).
    this.enemyAnimators.get(enemyId)?.setState('dead');
  }
```

- [ ] **Step 5: Dispose shared shadow texture on teardown**

In `dispose()`, after the line `if (_toonGrad) { _toonGrad.dispose(); _toonGrad = null; }` add:

```ts
    this.playerAnimator?.dispose();
    this.npcAnimators.forEach((a) => a.dispose());
    this.enemyAnimators.forEach((a) => a.dispose());
    disposeAnimatorShared();
```

- [ ] **Step 6: Typecheck**

Run: `pnpm --filter @workspace/bodur-rpg run typecheck`
Expected: exits 0.

- [ ] **Step 7: Visual check**

Run the game. Enemies idle with a shadow; as the player walks near one it "wakes up"
(quicker stir, leans toward the player). Defeating an enemy (click it, win the fight) makes
it tip over, shrink, and fade rather than just sink.

- [ ] **Step 8: Commit**

```bash
cd "Bodurs-Realm"
git add artifacts/bodur-rpg/src/game/GameEngine.ts
git commit -m "feat: enemy aggro state and animated death"
```

---

## Task 5: Add `lastEvent` to combat state

**Files:**
- Modify: `artifacts/bodur-rpg/src/game/types.ts`
- Modify: `artifacts/bodur-rpg/src/components/GameCanvas.tsx`

- [ ] **Step 1: Extend `CombatState`**

In `types.ts`, replace the `CombatState` interface:

```ts
export interface CombatState {
  enemyId: string;
  enemyHp: number;
  enemyMaxHp: number;
  turn: 'player' | 'enemy';
  log: string[];
  phase: 'selecting' | 'animating' | 'result';
  result?: 'victory' | 'defeat';
  statusEffect?: { type: 'poison' | 'stun'; duration: number };
}
```

with (adds `lastEvent`):

```ts
export interface CombatEvent {
  source: 'player' | 'enemy'; // who acted
  type: 'attack' | 'heal';    // basic/heavy/skill all map to 'attack'
  lethal?: boolean;           // did this blow defeat the target?
  nonce: number;              // increments per event so identical actions re-fire
}

export interface CombatState {
  enemyId: string;
  enemyHp: number;
  enemyMaxHp: number;
  turn: 'player' | 'enemy';
  log: string[];
  phase: 'selecting' | 'animating' | 'result';
  result?: 'victory' | 'defeat';
  statusEffect?: { type: 'poison' | 'stun'; duration: number };
  lastEvent?: CombatEvent;
}
```

- [ ] **Step 2: Import the type in GameCanvas**

In `GameCanvas.tsx`, update the types import to include `CombatEvent`:

```ts
import type { PlayerStats, InventoryItem, CombatState, CombatEvent } from '../game/types';
```

- [ ] **Step 3: Add a nonce helper above the `GameCanvas` component**

Just above `export function GameCanvas() {`, add:

```ts
function nextEvent(prev: CombatState, ev: Omit<CombatEvent, 'nonce'>): CombatEvent {
  return { ...ev, nonce: (prev.lastEvent?.nonce ?? 0) + 1 };
}
```

- [ ] **Step 4: Set `lastEvent` on the player's attack**

In `handleCombatAction`, find the line `newCombat.enemyHp = Math.max(0, newCombat.enemyHp - playerDmg);` and immediately after it add:

```ts
      newCombat.lastEvent = nextEvent(newCombat, {
        source: 'player',
        type: 'attack',
        lethal: newCombat.enemyHp <= 0,
      });
```

- [ ] **Step 5: Set `lastEvent` on heal (item use)**

In `handleCombatAction`, inside the `action === 'item'` branch, after the
`setInventory(...)` call and before its closing of that branch (right after the inventory
update block), add:

```ts
      newCombat.lastEvent = nextEvent(newCombat, { source: 'player', type: 'heal' });
```

- [ ] **Step 6: Set `lastEvent` on the enemy's attack**

In `handleCombatAction`, inside the enemy-turn `setTimeout` → `setCombat(prev => {...})`,
replace the success-path return:

```ts
        setPlayer(p => ({ ...p, hp: updatedHp }));
        return { ...prev, turn: 'player', phase: 'selecting', log };
```

with:

```ts
        setPlayer(p => ({ ...p, hp: updatedHp }));
        return {
          ...prev,
          turn: 'player',
          phase: 'selecting',
          log,
          lastEvent: nextEvent(prev, { source: 'enemy', type: 'attack', lethal: false }),
        };
```

And replace the defeat-path return:

```ts
          return { ...prev, phase: 'result', result: 'defeat', turn: 'player', log };
```

with:

```ts
          return {
            ...prev,
            phase: 'result',
            result: 'defeat',
            turn: 'player',
            log,
            lastEvent: nextEvent(prev, { source: 'enemy', type: 'attack', lethal: true }),
          };
```

- [ ] **Step 7: Typecheck**

Run: `pnpm --filter @workspace/bodur-rpg run typecheck`
Expected: exits 0. (No visible change yet — `CombatUI` consumes `lastEvent` in Task 6.)

- [ ] **Step 8: Commit**

```bash
cd "Bodurs-Realm"
git add artifacts/bodur-rpg/src/game/types.ts artifacts/bodur-rpg/src/components/GameCanvas.tsx
git commit -m "feat: emit combat events for animation"
```

---

## Task 6: Real sprites + framer-motion in CombatUI

**Files:**
- Modify: `artifacts/bodur-rpg/src/components/CombatUI.tsx`

- [ ] **Step 1: Update imports and add a sprite-URL helper**

Replace the top import line:

```ts
import { useEffect, useRef, useState } from 'react';
```

with:

```ts
import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
```

Then, just below the imports (above the `interface CombatUIProps`), add:

```ts
const SPRITE_BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');
const spriteUrl = (name: string) => `${SPRITE_BASE}/sprites/${name}.png`;
```

- [ ] **Step 2: Add animation controls and the event-driven effect**

Inside the component, just after `const [selectedItem, setSelectedItem] = useState<string | null>(null);`, add:

```ts
  const enemyControls = useAnimationControls();
  const playerControls = useAnimationControls();

  // Drive attack/hit/heal/death animations off the explicit combat event.
  // LEARNING HANDOFF #2: the lunge + hit-react keyframes below define combat "feel".
  useEffect(() => {
    const ev = combat.lastEvent;
    if (!ev) return;

    if (ev.type === 'heal') {
      playerControls.start({
        filter: ['brightness(1)', 'brightness(1.15) hue-rotate(70deg) saturate(2)', 'brightness(1)'],
        scale: [1, 1.08, 1],
        transition: { duration: 0.5 },
      });
      return;
    }

    // attack: attacker lunges toward the opponent; target flashes + shakes (+ dies if lethal)
    const attacker = ev.source === 'player' ? playerControls : enemyControls;
    const target = ev.source === 'player' ? enemyControls : playerControls;
    const lungeX = ev.source === 'player' ? -28 : 28; // player is on the right, enemy on the left
    const shakeX = ev.source === 'player' ? [0, 8, -6, 4, 0] : [0, -8, 6, -4, 0];

    attacker.start({ x: [0, lungeX, 0], transition: { duration: 0.3, times: [0, 0.45, 1] } });
    target
      .start({
        x: shakeX,
        filter: ['brightness(1)', 'brightness(2.4) sepia(1) saturate(3) hue-rotate(-30deg)', 'brightness(1)'],
        transition: { duration: 0.4, delay: 0.12 },
      })
      .then(() => {
        if (ev.lethal) {
          target.start({ opacity: [1, 0], y: [0, 18], rotate: [0, 12], transition: { duration: 0.5 } });
        }
      });
  }, [combat.lastEvent?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
```

- [ ] **Step 3: Replace the enemy emoji box with the real sprite**

Find this block:

```tsx
            <div
              className="w-20 h-20 rounded-xl border-2 border-gray-600 flex items-center justify-center text-4xl mb-1"
              style={{ background: 'rgba(255,255,255,0.04)' }}
            >
              {enemy.type === 'spider' ? '🕷️' : enemy.type === 'zombie' ? '🧟' : enemy.type === 'snake' ? '🐍' : '🦁'}
            </div>
```

and replace it with:

```tsx
            <div
              className="w-20 h-20 rounded-xl border-2 border-gray-600 flex items-center justify-center mb-1 overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.04)' }}
            >
              <motion.img
                src={spriteUrl(enemy.type)}
                alt={enemy.name}
                animate={enemyControls}
                className="w-full h-full object-contain"
                style={{ imageRendering: 'auto' }}
                draggable={false}
              />
            </div>
```

- [ ] **Step 4: Replace the player "B" box with the real sprite**

Find this block:

```tsx
            <div
              className="w-20 h-20 rounded-xl border-2 border-blue-500 flex items-center justify-center text-3xl font-black text-white mb-1"
              style={{ background: 'linear-gradient(135deg,#1a3a6e,#0d1f3c)' }}
            >
              B
            </div>
```

and replace it with:

```tsx
            <div
              className="w-20 h-20 rounded-xl border-2 border-blue-500 flex items-center justify-center mb-1 overflow-hidden"
              style={{ background: 'linear-gradient(135deg,#1a3a6e,#0d1f3c)' }}
            >
              <motion.img
                src={spriteUrl('player')}
                alt="Bodur"
                animate={playerControls}
                className="w-full h-full object-contain"
                draggable={false}
              />
            </div>
```

- [ ] **Step 5: Typecheck**

Run: `pnpm --filter @workspace/bodur-rpg run typecheck`
Expected: exits 0.

- [ ] **Step 6: Visual check**

Run the game and start a fight. Confirm: the combat panel shows the real enemy + Bodur
sprites (no emoji/"B"). Basic/Heavy/Skill make Bodur lunge left and the enemy flash + shake;
a potion makes Bodur pulse green; the killing blow makes the enemy fade and fall; if Bodur
loses, Bodur fades.

- [ ] **Step 7: Commit**

```bash
cd "Bodurs-Realm"
git add artifacts/bodur-rpg/src/components/CombatUI.tsx
git commit -m "feat: animate combat with real sprites via framer-motion"
```

---

## Task 7: Final verification

- [ ] **Step 1: Full typecheck across the workspace**

Run: `pnpm run typecheck` (from `Bodurs-Realm/`)
Expected: exits 0 across all packages.

- [ ] **Step 2: Full visual pass**

Run the game and walk through: title → world (grounded, breathing characters) → approach an
enemy (aggro) → talk to an NPC (idle) → fight (real sprites, attack/hit/heal/death) → win
(enemy death in both combat and overworld). Confirm no console errors.

- [ ] **Step 3 (after the user supplies new art): drop in the PNGs**

Replace the 10 files in `artifacts/bodur-rpg/public/sprites/` per `ASSETS.md`. No code
changes needed — filenames are unchanged. Re-run the visual pass to confirm the new art
grounds and animates correctly.

---

## Self-Review

**Spec coverage:**
- Art style spec → Task 1 (`ASSETS.md`). ✅
- `SpriteAnimator` + ground shadows + idle/walk/aggro/dead → Tasks 2–4. ✅
- Atmospheric cohesion (sprites keep `fog: true`) → unchanged from current `createSprite` (no edit removes it). ✅
- `lastEvent` field + emission → Task 5. ✅
- Combat real sprites + framer-motion attack/hit/heal/death → Task 6. ✅
- Learning handoffs (breathing curve, lunge keyframes) → marked in Tasks 2 and 6. ✅
- Verification visual + typecheck (no test runner) → every task + Task 7. ✅
- Out of scope (art gen, sprite sheets, damage numbers) → not included. ✅

**Placeholder scan:** No TBD/TODO; every code step shows complete code. The two "learning
handoff" spots ship with working defaults, so the plan is runnable as-is. ✅

**Type consistency:** `SpriteAnimator`, `AnimState`, `createGroundShadow`,
`disposeAnimatorShared`, `breathingCurve`, `CombatEvent`, `nextEvent`, `spriteUrl`,
`enemyControls`/`playerControls` are defined before use and referenced consistently across
tasks. `removeEnemy` keeps its existing name/signature. ✅
