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
