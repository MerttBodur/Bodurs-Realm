import * as THREE from 'three';
import { NPC_DATA, ENEMY_DATA, WORLD_WIDTH, WORLD_HEIGHT } from './constants';

export interface GameEngineCallbacks {
  onNPCInteract: (npcId: string) => void;
  onEnemyEncounter: (enemyId: string) => void;
}

// Player starts in the forest home area
const PLAYER_START = { x: 9, z: 22 };
const MOVE_SPEED = 6.0;

// Walkable bounds (inside the tree border)
const WALK_MIN_X = 5;
const WALK_MAX_X = WORLD_WIDTH - 5;
const WALK_MIN_Z = 5;
const WALK_MAX_Z = WORLD_HEIGHT - 5;

// Camera settings
const CAM_FRUSTUM = 9;
const CAM_Y = 32;
const CAM_OFFSET_X = 7;
const CAM_OFFSET_Z = 7;
const CAM_EDGE_MARGIN = 10; // clamp lookAt this far from world edge

// ─── Toon gradient (shared) ─────────────────────────────────────────────────
let _toonGrad: THREE.DataTexture | null = null;
function getToonGrad(): THREE.DataTexture {
  if (_toonGrad) return _toonGrad;
  // 4-step ramp: deep shadow → shadow → midtone → highlight
  const steps = new Uint8Array([30, 30, 30, 255, 90, 90, 90, 255, 160, 160, 160, 255, 230, 230, 230, 255]);
  const tex = new THREE.DataTexture(steps, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return (_toonGrad = tex);
}

function tm(color: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, gradientMap: getToonGrad() });
}
function tmFlat(color: number): THREE.MeshToonMaterial {
  // For ground/flat surfaces – no gradient map for cleaner flat look
  return new THREE.MeshToonMaterial({ color });
}

// ─── Outline (inverted-hull technique) ──────────────────────────────────────
function addOutline(group: THREE.Group, thickness = 0.055) {
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
  const pending: Array<{ parent: THREE.Object3D; child: THREE.Mesh }> = [];
  group.traverse(obj => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) pending.push({ parent: obj.parent ?? group, child: mesh });
  });
  pending.forEach(({ child }) => {
    const outline = new THREE.Mesh(child.geometry, outlineMat);
    outline.scale.setScalar(1 + thickness);
    outline.renderOrder = -1;
    child.add(outline);
  });
}

// ─── Characters ─────────────────────────────────────────────────────────────
function createVoxelCharacter(bodyColor: number, headColor: number, scale = 1): THREE.Group {
  const group = new THREE.Group();

  // Legs — short stubby for DST style
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.52 * scale, 0.36 * scale, 0.34 * scale), tm(bodyColor));
  legs.position.y = 0.18 * scale;
  legs.castShadow = true;
  group.add(legs);

  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.64 * scale, 0.52 * scale, 0.38 * scale), tm(bodyColor));
  body.position.y = 0.62 * scale;
  body.castShadow = true;
  group.add(body);

  // Head — oversized for DST charm
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.60 * scale, 0.56 * scale, 0.56 * scale), tm(headColor));
  head.position.y = 1.14 * scale;
  head.castShadow = true;
  group.add(head);

  // Eyes — two tiny dark dots
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a0a00 });
  const eyeGeo = new THREE.BoxGeometry(0.09 * scale, 0.09 * scale, 0.06 * scale);
  [-0.13, 0.13].forEach(xo => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(xo * scale, 1.18 * scale, 0.28 * scale);
    group.add(eye);
  });

  addOutline(group, 0.06);
  return group;
}

function createKingCharacter(): THREE.Group {
  const group = createVoxelCharacter(0x4A1080, 0xF0C080);
  const crownMat = tm(0xD4AF00);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.62), crownMat);
  crown.position.y = 1.50;
  group.add(crown);
  const peakGeo = new THREE.BoxGeometry(0.14, 0.22, 0.12);
  [-0.18, 0, 0.18].forEach(xo => {
    const peak = new THREE.Mesh(peakGeo, crownMat);
    peak.position.set(xo, 1.69, 0);
    group.add(peak);
  });
  return group;
}

function createSpider(color: number): THREE.Group {
  const group = new THREE.Group();
  const mat = tm(color);
  const redMat = tm(0xCC0000);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.54), mat);
  body.position.y = 0.28;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.30, 0.34), mat);
  head.position.set(0.50, 0.32, 0);
  group.add(head);

  const eyeGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  [-0.09, 0.09].forEach(xo => {
    const eye = new THREE.Mesh(eyeGeo, redMat);
    eye.position.set(0.65 + xo * 0.5, 0.42, 0.14);
    group.add(eye);
  });

  const legMat = tm(color);
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), legMat);
    const side = i < 2 ? 1 : -1;
    const fore = i % 2 === 0 ? 0.16 : -0.16;
    leg.position.set(side * 0.46, 0.22, fore);
    leg.rotation.z = side * 0.45;
    group.add(leg);
  }

  addOutline(group, 0.06);
  return group;
}

function createSnake(color: number): THREE.Group {
  const group = new THREE.Group();
  const mat = tm(color);
  const scaleColor = Math.round(color * 0.7);

  // Body segments — all boxes for blocky look
  const segData = [
    { w: 0.28, h: 0.22, d: 0.22, x: 0, z: 0 },
    { w: 0.24, h: 0.20, d: 0.20, x: 0.28, z: 0.06 },
    { w: 0.22, h: 0.18, d: 0.18, x: 0.52, z: 0.14 },
    { w: 0.20, h: 0.16, d: 0.16, x: 0.73, z: 0.2 },
    { w: 0.16, h: 0.14, d: 0.14, x: 0.9, z: 0.24 },
  ];
  segData.forEach(s => {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), mat);
    seg.position.set(s.x, 0.15, s.z);
    seg.castShadow = true;
    group.add(seg);
  });

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.26), tm(scaleColor));
  head.position.set(-0.3, 0.2, 0);
  group.add(head);

  // Eye
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07),
    new THREE.MeshBasicMaterial({ color: 0xFFFF00 }));
  eye.position.set(-0.38, 0.27, 0.12);
  group.add(eye);

  addOutline(group, 0.06);
  return group;
}

function createLion(color: number): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = tm(color);
  const maneMat = tm(0x6B3200);
  const darkMat = tm(Math.round(color * 0.6));

  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.48), bodyMat);
  body.position.y = 0.46;
  body.castShadow = true;
  group.add(body);

  // Legs
  [[0.26, 0.14], [0.26, -0.14], [-0.26, 0.14], [-0.26, -0.14]].forEach(([xo, zo]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.36, 0.20), bodyMat);
    leg.position.set(xo, 0.20, zo);
    group.add(leg);
  });

  // Mane (behind head)
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), maneMat);
  mane.position.set(0.56, 0.65, 0);
  group.add(mane);

  // Head (in front)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.50, 0.50), bodyMat);
  head.position.set(0.56, 0.65, 0);
  head.renderOrder = 1;
  group.add(head);

  // Snout
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), darkMat);
  snout.position.set(0.82, 0.56, 0);
  group.add(snout);

  // Tail
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.56), bodyMat);
  tail.position.set(-0.68, 0.60, 0);
  tail.rotation.z = -0.6;
  group.add(tail);

  addOutline(group, 0.055);
  return group;
}

// ─── DST-style chunky tree ───────────────────────────────────────────────────
function createTree(scale = 1.0, darkFactor = 1.0): THREE.Group {
  const group = new THREE.Group();
  const trunkC = darkenColor(0x2C1B0D, darkFactor);
  const leaf1C = darkenColor(0x163512, darkFactor);
  const leaf2C = darkenColor(0x0F2A0C, darkFactor);

  // Chunky square trunk
  const trunk = new THREE.Mesh(
    new THREE.BoxGeometry(0.38 * scale, 0.90 * scale, 0.38 * scale),
    tmFlat(trunkC)
  );
  trunk.position.y = 0.45 * scale;
  trunk.castShadow = true;
  group.add(trunk);

  // Main wide canopy block
  const canopy1 = new THREE.Mesh(
    new THREE.BoxGeometry(1.40 * scale, 0.85 * scale, 1.40 * scale),
    tmFlat(leaf1C)
  );
  canopy1.position.y = 1.18 * scale;
  canopy1.castShadow = true;
  group.add(canopy1);

  // Mid canopy
  const canopy2 = new THREE.Mesh(
    new THREE.BoxGeometry(1.00 * scale, 0.70 * scale, 1.00 * scale),
    tmFlat(leaf1C)
  );
  canopy2.position.y = 1.78 * scale;
  canopy2.castShadow = true;
  group.add(canopy2);

  // Top tuft — darker
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(0.56 * scale, 0.44 * scale, 0.56 * scale),
    tmFlat(leaf2C)
  );
  top.position.y = 2.25 * scale;
  group.add(top);

  // Outline
  addOutline(group, 0.04);
  return group;
}

function darkenColor(hex: number, factor: number): number {
  const r = Math.round(((hex >> 16) & 0xff) * factor);
  const g = Math.round(((hex >> 8) & 0xff) * factor);
  const b = Math.round((hex & 0xff) * factor);
  return (r << 16) | (g << 8) | b;
}

// ─── Buildings ──────────────────────────────────────────────────────────────
function createBuilding(wallColor: number, roofColor: number, w: number, h: number, d: number): THREE.Group {
  const group = new THREE.Group();

  // Wall — darkened toon style
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tm(darkenColor(wallColor, 0.65)));
  wall.position.y = h / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Roof overhang
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.3, 0.32, d + 0.3),
    tm(darkenColor(roofColor, 0.55))
  );
  roof.position.y = h + 0.16;
  roof.castShadow = true;
  group.add(roof);

  // Roof peak (2 stacked layers for pyramid shape)
  const roofPeak = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.7, 0.5, d * 0.7),
    tm(darkenColor(roofColor, 0.45))
  );
  roofPeak.position.y = h + 0.57;
  group.add(roofPeak);

  const roofTip = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.35, 0.3, d * 0.35),
    tm(darkenColor(roofColor, 0.38))
  );
  roofTip.position.y = h + 0.92;
  group.add(roofTip);

  // Door
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.68, 0.06),
    tm(0x1A0D06)
  );
  door.position.set(0, 0.34, d / 2 + 0.02);
  group.add(door);

  // Window
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.30, 0.06),
    tm(0x4A6A8A)
  );
  win.position.set(0.65, h * 0.6, d / 2 + 0.02);
  group.add(win);

  addOutline(group, 0.04);
  return group;
}

// ─── Rocks ───────────────────────────────────────────────────────────────────
function createRock(size: number): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size, size * 0.65, size * 0.9);
  const mesh = new THREE.Mesh(geo, tm(0x1E1E1C));
  mesh.rotation.y = Math.random() * Math.PI;
  mesh.castShadow = true;
  return mesh;
}

// ─── Ground tile patch (for variation) ───────────────────────────────────────
function makeGroundPatch(w: number, d: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// ─── GameEngine ──────────────────────────────────────────────────────────────
export class GameEngine {
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private renderer: THREE.WebGLRenderer;
  private clock: THREE.Clock;
  private animationId: number | null = null;
  private canvas: HTMLCanvasElement;

  private playerGroup!: THREE.Group;
  private playerPos: THREE.Vector3;
  private playerTarget: THREE.Vector3 | null = null;

  private npcMeshes = new Map<string, THREE.Group>();
  private enemyMeshes = new Map<string, THREE.Group>();

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private defeatedEnemyIds = new Set<string>();
  private interactionEnabled = true;

  private callbacks: GameEngineCallbacks;
  private hoverMesh!: THREE.Mesh;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.playerPos = new THREE.Vector3(PLAYER_START.x, 0, PLAYER_START.z);

    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 600;

    // ── Scene ──
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0B1809);
    // DST-style fog: dense, dark, atmospheric
    this.scene.fog = new THREE.Fog(0x0B1809, 38, 72);

    // ── Camera: orthographic, more top-down, closer ──
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      -CAM_FRUSTUM * aspect, CAM_FRUSTUM * aspect,
      CAM_FRUSTUM, -CAM_FRUSTUM,
      0.1, 220
    );

    // ── Renderer ──
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.setupLights();
    this.buildWorld();
    this.createPlayer();
    this.createNPCs();
    this.createEnemies();
    this.updateCameraPosition(true);

    canvas.addEventListener('click', this.handleClick);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('resize', this.handleResize);

    this.clock = new THREE.Clock();
    this.start();
  }

  // ── Lights ──────────────────────────────────────────────────────────────────
  private setupLights() {
    // Dark ambient — DST's signature moody feel
    const ambient = new THREE.AmbientLight(0x1A2E12, 0.5);
    this.scene.add(ambient);

    // Main directional — warm dusk light from high angle
    const sun = new THREE.DirectionalLight(0xC8B080, 0.85);
    sun.position.set(12, 40, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 120;
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    // Cold fill from opposite — blue-green bounce light
    const fill = new THREE.DirectionalLight(0x0D2010, 0.25);
    fill.position.set(-8, 10, -8);
    this.scene.add(fill);
  }

  // ── World ────────────────────────────────────────────────────────────────────
  private buildWorld() {
    const WW = WORLD_WIDTH;
    const WH = WORLD_HEIGHT;

    // ── Thick ground slab (not floating!) ──────────────────────────────
    // Multi-material BoxGeometry: top=grass, sides=dark soil
    const groundMats = [
      tmFlat(0x152812), // +x side
      tmFlat(0x152812), // -x side
      tmFlat(0x1C3614), // top (main grass — overridden below by zones)
      tmFlat(0x070E05), // bottom
      tmFlat(0x152812), // +z side
      tmFlat(0x152812), // -z side
    ];
    const groundGeo = new THREE.BoxGeometry(WW, 0.55, WH);
    const groundSlab = new THREE.Mesh(groundGeo, groundMats);
    groundSlab.position.set(WW / 2, -0.275, WH / 2);
    groundSlab.receiveShadow = true;
    this.scene.add(groundSlab);

    // Forest zone overlay (darker, denser)
    const forestZone = new THREE.Mesh(
      new THREE.PlaneGeometry(22, WH),
      tmFlat(0x142C0F)
    );
    forestZone.rotation.x = -Math.PI / 2;
    forestZone.position.set(11, 0.001, WH / 2);
    forestZone.receiveShadow = true;
    this.scene.add(forestZone);

    // Village zone
    const villageZone = new THREE.Mesh(
      new THREE.PlaneGeometry(WW - 22, WH),
      tmFlat(0x1C3D15)
    );
    villageZone.rotation.x = -Math.PI / 2;
    villageZone.position.set(22 + (WW - 22) / 2, 0.001, WH / 2);
    villageZone.receiveShadow = true;
    this.scene.add(villageZone);

    // Danger zones (eastern, darker/deadened ground)
    const dangerMat = tmFlat(0x1A2A0D);
    [[38, WH / 2, 20, WH - 8]].forEach(([x, z, w, d]) => {
      const dz = new THREE.Mesh(new THREE.PlaneGeometry(w, d), dangerMat);
      dz.rotation.x = -Math.PI / 2;
      dz.position.set(x, 0.002, z);
      this.scene.add(dz);
    });

    // Scattered dark ground patches (variation, DST-style)
    const patchPositions = [
      [8, 20, 4, 3], [14, 12, 3, 4], [30, 18, 5, 3], [40, 28, 4, 4],
      [22, 35, 5, 3], [45, 12, 4, 4], [35, 10, 3, 3], [16, 30, 4, 3],
    ];
    patchPositions.forEach(([px, pz, pw, pd]) => {
      const patch = makeGroundPatch(pw, pd, 0x0A1908);
      patch.position.set(px, 0.003, pz);
      this.scene.add(patch);
    });

    // ── Invisible click plane ────────────────────────────────────────────
    const clickGeo = new THREE.PlaneGeometry(WW, WH);
    const clickMat = new THREE.MeshBasicMaterial({ visible: false });
    const clickPlane = new THREE.Mesh(clickGeo, clickMat);
    clickPlane.rotation.x = -Math.PI / 2;
    clickPlane.position.set(WW / 2, 0, WH / 2);
    clickPlane.name = 'ground';
    this.scene.add(clickPlane);

    // ── Hover indicator ──────────────────────────────────────────────────
    const hoverMat = new THREE.MeshBasicMaterial({ color: 0xAAFFAA, transparent: true, opacity: 0.22 });
    this.hoverMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.90), hoverMat);
    this.hoverMesh.rotation.x = -Math.PI / 2;
    this.hoverMesh.position.y = 0.012;
    this.hoverMesh.visible = false;
    this.scene.add(this.hoverMesh);

    // ── Stone paths ───────────────────────────────────────────────────────
    const pathMat = tmFlat(0x2E2618);
    // Main north-south path through village
    const pathV = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 30), pathMat);
    pathV.rotation.x = -Math.PI / 2;
    pathV.position.set(32, 0.004, 22);
    this.scene.add(pathV);
    // Cross path
    const pathH = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.2), pathMat);
    pathH.rotation.x = -Math.PI / 2;
    pathH.position.set(33, 0.004, 22);
    this.scene.add(pathH);
    // Forest path from home to village
    const pathForest = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 14), pathMat);
    pathForest.rotation.x = -Math.PI / 2;
    pathForest.rotation.z = 0.3;
    pathForest.position.set(16, 0.004, 20);
    this.scene.add(pathForest);

    // ── Forest/village divider — rough mossy fence ─────────────────────
    for (let z = 5; z < WH - 5; z += 2.2) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.55, 0.22),
        tmFlat(0x1E1208)
      );
      post.position.set(22, 0.275, z);
      this.scene.add(post);
    }

    // ── Interior forest trees (scattered) ─────────────────────────────
    const forestTreePositions = [
      [2.5, 5.5, 1.1], [5.5, 5, 0.9], [1.5, 9, 1.0], [8, 8.5, 1.2],
      [3.5, 13, 1.0], [7, 14.5, 1.1], [2, 18, 0.95], [9, 17, 1.0],
      [4.5, 21, 1.1], [1.8, 25, 1.0], [8.5, 24, 1.0], [3, 28.5, 1.1],
      [6.5, 30, 0.9], [10, 28, 1.0], [2, 33, 1.1], [7.5, 35, 1.0],
      [4, 37.5, 0.95], [10, 38, 1.1], [15, 8, 0.9], [16, 35, 1.0],
      [14, 24, 0.95], [17, 40, 1.0],
    ];
    forestTreePositions.forEach(([x, z, s]) => {
      const tree = createTree(s);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    });

    // Village edge trees
    const villageEdgeTrees = [
      [22.5, 5, 0.95], [23, 38, 1.0], [24, 41, 0.9], [22, 40, 1.0],
      [48, 8, 0.9], [50, 14, 1.0], [49, 32, 0.95],
    ];
    villageEdgeTrees.forEach(([x, z, s]) => {
      const tree = createTree(s);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    });

    // ── BORDER FOREST WALLS (DST-style impenetrable dark forest) ────────
    this.buildBorderForest();

    // ── Rocks (scattered) ───────────────────────────────────────────────
    const rockPositions = [
      [4, 16, 0.45], [7.5, 10, 0.35], [3, 30, 0.5], [10.5, 20, 0.38],
      [20, 14, 0.42], [19, 28, 0.38], [36, 17, 0.44], [45, 25, 0.40],
      [41, 38, 0.48], [30, 34, 0.36], [26, 40, 0.42],
    ];
    rockPositions.forEach(([x, z, size]) => {
      const rock = createRock(size);
      rock.position.set(x, size * 0.3, z);
      this.scene.add(rock);
    });

    // ── NPC buildings ────────────────────────────────────────────────────
    NPC_DATA.forEach(npc => {
      const isKing = npc.type === 'king';
      const bw = isKing ? 5.0 : 3.4;
      const bh = isKing ? 2.4 : 2.0;
      const bd = isKing ? 5.0 : 3.4;
      const building = createBuilding(npc.buildingColor, npc.roofColor, bw, bh, bd);
      building.position.set(npc.position.x, 0, npc.position.z - 2.8);
      this.scene.add(building);
    });

    // ── Bodur's forest house ──────────────────────────────────────────────
    const bodurhome = createBuilding(0x4A2E18, 0x2A1A0C, 3.0, 1.9, 3.0);
    bodurhome.position.set(9, 0, 18);
    this.scene.add(bodurhome);

    // ── Danger zone skull signs ───────────────────────────────────────────
    const postMat = tmFlat(0x1A0D06);
    const signMat = tmFlat(0x8A8070);
    [[39.5, 8], [39.5, 25], [26, 36.5]].forEach(([x, z]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), postMat);
      post.position.set(x, 0.5, z);
      this.scene.add(post);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.08), signMat);
      sign.position.set(x, 1.18, z);
      this.scene.add(sign);
    });
  }

  // ── Dense border forest ─────────────────────────────────────────────────────
  private buildBorderForest() {
    const WW = WORLD_WIDTH;
    const WH = WORLD_HEIGHT;
    const BORDER = 5;

    // Dark solid walls — the "endless forest" backdrop
    const wallMat = tmFlat(0x060D04);

    // North wall
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(WW + 24, 18, 12), wallMat);
    wallN.position.set(WW / 2, 7, -7);
    this.scene.add(wallN);
    // South wall
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(WW + 24, 18, 12), wallMat);
    wallS.position.set(WW / 2, 7, WH + 7);
    this.scene.add(wallS);
    // West wall
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(12, 18, WH + 8), wallMat);
    wallW.position.set(-7, 7, WH / 2);
    this.scene.add(wallW);
    // East wall
    const wallE = new THREE.Mesh(new THREE.BoxGeometry(12, 18, WH + 8), wallMat);
    wallE.position.set(WW + 7, 7, WH / 2);
    this.scene.add(wallE);

    // Dense trees along all 4 borders (1 row, tightly spaced)
    const borderTreeScale = [1.3, 1.5, 1.7, 1.4, 1.6];
    let ti = 0;
    const STEP = 2.6; // spacing between border trees

    // North border (z = 0..BORDER)
    for (let x = 0; x <= WW; x += STEP) {
      const s = borderTreeScale[ti++ % borderTreeScale.length];
      const tree = createTree(s, 0.6);
      tree.position.set(x + (Math.random() - 0.5) * 0.9, 0, 1.5 + (Math.random() - 0.5) * 1.0);
      this.scene.add(tree);
    }
    // South border (z = WH - BORDER..WH)
    for (let x = 0; x <= WW; x += STEP) {
      const s = borderTreeScale[ti++ % borderTreeScale.length];
      const tree = createTree(s, 0.6);
      tree.position.set(x + (Math.random() - 0.5) * 0.9, 0, WH - 1.5 + (Math.random() - 0.5) * 1.0);
      this.scene.add(tree);
    }
    // West border (x = 0..BORDER)
    for (let z = BORDER; z < WH - BORDER; z += STEP) {
      const s = borderTreeScale[ti++ % borderTreeScale.length];
      const tree = createTree(s, 0.6);
      tree.position.set(1.5 + (Math.random() - 0.5) * 1.0, 0, z + (Math.random() - 0.5) * 0.9);
      this.scene.add(tree);
    }
    // East border (x = WW - BORDER..WW)
    for (let z = BORDER; z < WH - BORDER; z += STEP) {
      const s = borderTreeScale[ti++ % borderTreeScale.length];
      const tree = createTree(s, 0.6);
      tree.position.set(WW - 1.5 + (Math.random() - 0.5) * 1.0, 0, z + (Math.random() - 0.5) * 0.9);
      this.scene.add(tree);
    }
  }

  // ── Player ───────────────────────────────────────────────────────────────────
  private createPlayer() {
    this.playerGroup = createVoxelCharacter(0x1A4A90, 0xD4904A);
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.name = 'player';
    this.scene.add(this.playerGroup);
  }

  // ── NPCs ─────────────────────────────────────────────────────────────────────
  private createNPCs() {
    NPC_DATA.forEach(npc => {
      let mesh: THREE.Group;
      if (npc.type === 'king') {
        mesh = createKingCharacter();
      } else {
        const headColor = 0xC8804A;
        mesh = createVoxelCharacter(npc.color, headColor);
      }
      mesh.position.set(npc.position.x, 0, npc.position.z);
      mesh.name = `npc_${npc.id}`;
      mesh.userData = { type: 'npc', npcId: npc.id };
      this.npcMeshes.set(npc.id, mesh);
      this.scene.add(mesh);
    });
  }

  // ── Enemies ──────────────────────────────────────────────────────────────────
  private createEnemies() {
    ENEMY_DATA.forEach(enemy => {
      let mesh: THREE.Group;
      switch (enemy.type) {
        case 'spider': mesh = createSpider(enemy.color); break;
        case 'snake': mesh = createSnake(enemy.color); break;
        case 'lion': mesh = createLion(enemy.color); break;
        default: mesh = createVoxelCharacter(enemy.color, 0x88A060);
      }
      mesh.position.set(enemy.position.x, 0, enemy.position.z);
      mesh.name = `enemy_${enemy.id}`;
      mesh.userData = { type: 'enemy', enemyId: enemy.id };
      this.enemyMeshes.set(enemy.id, mesh);
      this.scene.add(mesh);
    });
  }

  // ── Camera (top-down with edge offset) ───────────────────────────────────────
  private updateCameraPosition(instant = false) {
    // Clamp lookAt so camera doesn't pan past world edge
    const lookX = Math.max(CAM_EDGE_MARGIN, Math.min(WORLD_WIDTH - CAM_EDGE_MARGIN, this.playerPos.x));
    const lookZ = Math.max(CAM_EDGE_MARGIN, Math.min(WORLD_HEIGHT - CAM_EDGE_MARGIN, this.playerPos.z));

    const cx = lookX + CAM_OFFSET_X;
    const cy = CAM_Y;
    const cz = lookZ + CAM_OFFSET_Z;

    if (instant) {
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(lookX, 0, lookZ);
    } else {
      const lerpSpeed = 0.07;
      this.camera.position.x += (cx - this.camera.position.x) * lerpSpeed;
      this.camera.position.z += (cz - this.camera.position.z) * lerpSpeed;
      this.camera.position.y += (cy - this.camera.position.y) * lerpSpeed;
      this.camera.lookAt(lookX, 0, lookZ);
    }
  }

  // ── Game loop ────────────────────────────────────────────────────────────────
  private start() {
    const animate = () => {
      this.animationId = requestAnimationFrame(animate);
      const delta = Math.min(this.clock.getDelta(), 0.05);
      this.update(delta);
      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }

  private update(delta: number) {
    const t = Date.now() * 0.0015;

    // ── Move player ──
    if (this.playerTarget) {
      const dir = new THREE.Vector3().subVectors(this.playerTarget, this.playerPos);
      const dist = dir.length();
      if (dist < 0.08) {
        this.playerPos.copy(this.playerTarget);
        this.playerTarget = null;
      } else {
        dir.normalize();
        const step = Math.min(MOVE_SPEED * delta, dist);
        this.playerPos.addScaledVector(dir, step);
        this.playerGroup.rotation.y = Math.atan2(dir.x, dir.z);
      }
    }

    this.playerGroup.position.copy(this.playerPos);
    // Subtle DST-style idle bob
    this.playerGroup.position.y = Math.sin(t * 2.5) * 0.03;

    // ── Animate NPCs ──
    this.npcMeshes.forEach((mesh, id) => {
      const offset = NPC_DATA.findIndex(n => n.id === id);
      mesh.position.y = Math.sin(t + offset * 1.3) * 0.03;
      mesh.rotation.y = Math.sin(t * 0.4 + offset) * 0.12;
    });

    // ── Animate enemies ──
    this.enemyMeshes.forEach((mesh, id) => {
      if (this.defeatedEnemyIds.has(id)) return;
      const ed = ENEMY_DATA.find(e => e.id === id);
      if (!ed) return;
      const offset = ENEMY_DATA.indexOf(ed);
      if (ed.type === 'spider') {
        mesh.position.y = Math.abs(Math.sin(t * 3.5 + offset)) * 0.07;
        mesh.rotation.y = t * 0.5 + offset;
      } else if (ed.type === 'snake') {
        const baseZ = ed.position.z;
        mesh.position.z = baseZ + Math.sin(t * 1.8 + offset) * 0.35;
        mesh.rotation.y = Math.sin(t * 1.0 + offset) * 0.5;
      } else if (ed.type === 'lion') {
        mesh.position.y = Math.sin(t * 1.5 + offset) * 0.04;
        mesh.rotation.y = Math.sin(t * 0.3 + offset) * 0.2;
      } else {
        // zombie — slow shamble
        mesh.position.y = Math.abs(Math.sin(t * 0.8 + offset)) * 0.06;
        mesh.rotation.y += delta * 0.3;
      }
    });

    this.updateCameraPosition();
  }

  // ── Resize ───────────────────────────────────────────────────────────────────
  private handleResize = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const aspect = w / h;
    this.camera.left = -CAM_FRUSTUM * aspect;
    this.camera.right = CAM_FRUSTUM * aspect;
    this.camera.top = CAM_FRUSTUM;
    this.camera.bottom = -CAM_FRUSTUM;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  // ── Mouse move (hover) ────────────────────────────────────────────────────────
  private handleMouseMove = (event: MouseEvent) => {
    if (!this.interactionEnabled) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const groundObjs = this.scene.children.filter(c => c.name === 'ground');
    const hits = this.raycaster.intersectObjects(groundObjs, false);
    if (hits.length > 0) {
      const p = hits[0].point;
      this.hoverMesh.position.set(Math.round(p.x), 0.012, Math.round(p.z));
      this.hoverMesh.visible = true;
    } else {
      this.hoverMesh.visible = false;
    }
  };

  // ── Click (interact / move) ───────────────────────────────────────────────────
  private handleClick = (event: MouseEvent) => {
    if (!this.interactionEnabled) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // NPCs
    const npcObjects: THREE.Object3D[] = [];
    this.npcMeshes.forEach(m => m.traverse(c => npcObjects.push(c)));
    const npcHits = this.raycaster.intersectObjects(npcObjects, true);
    if (npcHits.length > 0) {
      let obj: THREE.Object3D | null = npcHits[0].object;
      while (obj && !obj.userData.type) obj = obj.parent;
      if (obj?.userData.type === 'npc') {
        this.callbacks.onNPCInteract(obj.userData.npcId);
        return;
      }
    }

    // Enemies
    const enemyObjects: THREE.Object3D[] = [];
    this.enemyMeshes.forEach((m, id) => {
      if (!this.defeatedEnemyIds.has(id)) m.traverse(c => enemyObjects.push(c));
    });
    const enemyHits = this.raycaster.intersectObjects(enemyObjects, true);
    if (enemyHits.length > 0) {
      let obj: THREE.Object3D | null = enemyHits[0].object;
      while (obj && !obj.userData.type) obj = obj.parent;
      if (obj?.userData.type === 'enemy') {
        this.callbacks.onEnemyEncounter(obj.userData.enemyId);
        return;
      }
    }

    // Move to ground — clamped to walkable area
    const groundObjs = this.scene.children.filter(c => c.name === 'ground');
    const groundHits = this.raycaster.intersectObjects(groundObjs, false);
    if (groundHits.length > 0) {
      const p = groundHits[0].point;
      const tx = Math.max(WALK_MIN_X, Math.min(WALK_MAX_X, p.x));
      const tz = Math.max(WALK_MIN_Z, Math.min(WALK_MAX_Z, p.z));
      this.playerTarget = new THREE.Vector3(tx, 0, tz);
    }
  };

  // ── Public API ───────────────────────────────────────────────────────────────
  public setInteractionEnabled(enabled: boolean) {
    this.interactionEnabled = enabled;
  }

  public removeEnemy(enemyId: string) {
    this.defeatedEnemyIds.add(enemyId);
    const mesh = this.enemyMeshes.get(enemyId);
    if (!mesh) return;
    let frame = 0;
    const sink = () => {
      frame++;
      mesh.position.y -= 0.06;
      mesh.scale.setScalar(Math.max(0, 1 - frame * 0.05));
      if (frame < 20) requestAnimationFrame(sink);
      else this.scene.remove(mesh);
    };
    sink();
  }

  public getPlayerPosition(): { x: number; z: number } {
    return { x: this.playerPos.x, z: this.playerPos.z };
  }

  public dispose() {
    if (this.animationId !== null) cancelAnimationFrame(this.animationId);
    this.canvas.removeEventListener('click', this.handleClick);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (_toonGrad) { _toonGrad.dispose(); _toonGrad = null; }
  }
}
