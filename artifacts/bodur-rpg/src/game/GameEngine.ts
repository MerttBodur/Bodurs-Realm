import * as THREE from 'three';
import { NPC_DATA, ENEMY_DATA, WORLD_WIDTH, WORLD_HEIGHT } from './constants';

export interface GameEngineCallbacks {
  onNPCInteract: (npcId: string) => void;
  onEnemyEncounter: (enemyId: string) => void;
}

const PLAYER_START = { x: 9, z: 22 };
const MOVE_SPEED = 6.0;
const AGGRO_RADIUS = 6.0;
const WALK_MIN_X = 5;
const WALK_MAX_X = WORLD_WIDTH - 5;
const WALK_MIN_Z = 5;
const WALK_MAX_Z = WORLD_HEIGHT - 5;
const CAM_FRUSTUM = 9;
const CAM_Y = 32;
const CAM_OFFSET_X = 7;
const CAM_OFFSET_Z = 7;
const CAM_EDGE_MARGIN = 10;

// ─── Toon gradient ──────────────────────────────────────────────────────────
let _toonGrad: THREE.DataTexture | null = null;
function getToonGrad(): THREE.DataTexture {
  if (_toonGrad) return _toonGrad;
  const steps = new Uint8Array([50, 50, 50, 255, 110, 110, 110, 255, 180, 180, 180, 255, 240, 240, 240, 255]);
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
  return new THREE.MeshToonMaterial({ color });
}
function darkenColor(hex: number, factor: number): number {
  const r = Math.round(((hex >> 16) & 0xff) * factor);
  const g = Math.round(((hex >> 8) & 0xff) * factor);
  const b = Math.round((hex & 0xff) * factor);
  return (r << 16) | (g << 8) | b;
}

function phaseFromId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return ((hash % 1000) / 1000) * Math.PI * 2;
}

function addInteractionHitbox(
  group: THREE.Group,
  userData: Record<string, string>,
  width: number,
  height: number,
  depth: number,
) {
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.y = height / 2;
  hitbox.userData = userData;
  group.add(hitbox);
}

function disposeObject(object: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  object.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach(mat => materials.add(mat));
    } else if (material) {
      materials.add(material);
    }
  });

  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

function addOutline(group: THREE.Group, thickness = 0.05) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
  const pending: THREE.Mesh[] = [];
  group.traverse(o => { if ((o as THREE.Mesh).isMesh) pending.push(o as THREE.Mesh); });
  pending.forEach(mesh => {
    const outline = new THREE.Mesh(mesh.geometry, mat);
    outline.scale.setScalar(1 + thickness);
    outline.renderOrder = -1;
    mesh.add(outline);
  });
}

// ─── Voxel character factories ───────────────────────────────────────────────
function createVoxelCharacter(bodyColor: number, headColor: number, scale = 1): THREE.Group {
  const group = new THREE.Group();

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.52 * scale, 0.36 * scale, 0.34 * scale), tm(bodyColor));
  legs.position.y = 0.18 * scale;
  legs.castShadow = true;
  group.add(legs);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.64 * scale, 0.52 * scale, 0.38 * scale), tm(bodyColor));
  body.position.y = 0.62 * scale;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.60 * scale, 0.56 * scale, 0.56 * scale), tm(headColor));
  head.position.y = 1.14 * scale;
  head.castShadow = true;
  group.add(head);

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

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.26), tm(scaleColor));
  head.position.set(-0.3, 0.2, 0);
  group.add(head);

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

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.48), bodyMat);
  body.position.y = 0.46;
  body.castShadow = true;
  group.add(body);

  [[0.26, 0.14], [0.26, -0.14], [-0.26, 0.14], [-0.26, -0.14]].forEach(([xo, zo]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.36, 0.20), bodyMat);
    leg.position.set(xo, 0.20, zo);
    group.add(leg);
  });

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), maneMat);
  mane.position.set(0.56, 0.65, 0);
  group.add(mane);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.50, 0.50), bodyMat);
  head.position.set(0.56, 0.65, 0);
  head.renderOrder = 1;
  group.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), darkMat);
  snout.position.set(0.82, 0.56, 0);
  group.add(snout);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.56), bodyMat);
  tail.position.set(-0.68, 0.60, 0);
  tail.rotation.z = -0.6;
  group.add(tail);

  addOutline(group, 0.055);
  return group;
}

// ─── World props (3D, unchanged) ─────────────────────────────────────────────
function createTree(scale = 1.0, darkFactor = 1.0): THREE.Group {
  const group = new THREE.Group();
  const trunkC = darkenColor(0x5A3A1B, darkFactor);
  const leaf1C = darkenColor(0x2F6B26, darkFactor);
  const leaf2C = darkenColor(0x24521C, darkFactor);

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.38 * scale, 0.90 * scale, 0.38 * scale), tmFlat(trunkC));
  trunk.position.y = 0.45 * scale;
  trunk.castShadow = true;
  group.add(trunk);

  const canopy1 = new THREE.Mesh(new THREE.BoxGeometry(1.40 * scale, 0.88 * scale, 1.40 * scale), tmFlat(leaf1C));
  canopy1.position.y = 1.18 * scale;
  canopy1.castShadow = true;
  group.add(canopy1);

  const canopy2 = new THREE.Mesh(new THREE.BoxGeometry(1.00 * scale, 0.72 * scale, 1.00 * scale), tmFlat(leaf1C));
  canopy2.position.y = 1.78 * scale;
  canopy2.castShadow = true;
  group.add(canopy2);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.42 * scale, 0.55 * scale), tmFlat(leaf2C));
  top.position.y = 2.24 * scale;
  group.add(top);

  addOutline(group, 0.04);
  return group;
}

function createBuilding(wallColor: number, roofColor: number, w: number, h: number, d: number): THREE.Group {
  const group = new THREE.Group();

  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tm(darkenColor(wallColor, 0.9)));
  wall.position.y = h / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.30, d + 0.3), tm(darkenColor(roofColor, 0.82)));
  roof.position.y = h + 0.15;
  roof.castShadow = true;
  group.add(roof);

  const roofPeak = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.48, d * 0.7), tm(darkenColor(roofColor, 0.72)));
  roofPeak.position.y = h + 0.54;
  group.add(roofPeak);

  const roofTip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, 0.28, d * 0.35), tm(darkenColor(roofColor, 0.62)));
  roofTip.position.y = h + 0.88;
  group.add(roofTip);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.06), tm(0x4A2A12));
  door.position.set(0, 0.34, d / 2 + 0.02);
  group.add(door);

  const win = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.06), tm(0x9EC7DC));
  win.position.set(0.65, h * 0.6, d / 2 + 0.02);
  group.add(win);

  addOutline(group, 0.04);
  return group;
}

function createRock(size: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.65, size * 0.9), tm(0x56564F));
  mesh.rotation.y = Math.random() * Math.PI;
  mesh.castShadow = true;
  return mesh;
}

function makeGroundPatch(w: number, d: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4 })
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
  private playerFacing = 1; // 1=right, -1=left
  private elapsed = 0;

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

    this.scene = new THREE.Scene();
    // Lighter green atmosphere
    this.scene.background = new THREE.Color(0x5E7F4F);
    this.scene.fog = new THREE.Fog(0x5E7F4F, 65, 135);

    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      -CAM_FRUSTUM * aspect, CAM_FRUSTUM * aspect,
      CAM_FRUSTUM, -CAM_FRUSTUM,
      0.1, 220
    );

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.clock = new THREE.Clock();
    this.setupLights();
    this.buildWorld();
    this.createPlayer();
    this.createNPCs();
    this.createEnemies();
    this.updateCameraPosition(true);

    canvas.addEventListener('click', this.handleClick);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('resize', this.handleResize);
    this.start();
  }

  // ── Lights — visibly bright with DST moody tones ──────────────────────────
  private setupLights() {
    // Strong ambient so everything is readable
    const ambient = new THREE.AmbientLight(0xD9EBC2, 1.55);
    this.scene.add(ambient);

    // Warm directional from above-front
    const sun = new THREE.DirectionalLight(0xFFF0B8, 1.85);
    sun.position.set(14, 40, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 130;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    // Cool-green bounce fill
    const fill = new THREE.DirectionalLight(0x8DB879, 0.72);
    fill.position.set(-10, 12, -10);
    this.scene.add(fill);
  }

  // ── World ────────────────────────────────────────────────────────────────────
  private buildWorld() {
    const WW = WORLD_WIDTH;
    const WH = WORLD_HEIGHT;

    // Ground slab with visible sides
    const groundMats = [
      tmFlat(0x4A7037), tmFlat(0x4A7037),
      tmFlat(0x557D3D), // top
      tmFlat(0x294018),
      tmFlat(0x4A7037), tmFlat(0x4A7037),
    ];
    const groundSlab = new THREE.Mesh(new THREE.BoxGeometry(WW, 0.55, WH), groundMats);
    groundSlab.position.set(WW / 2, -0.275, WH / 2);
    groundSlab.receiveShadow = true;
    this.scene.add(groundSlab);

    // Forest zone
    const forestZone = new THREE.Mesh(new THREE.PlaneGeometry(22, WH), tmFlat(0x477236));
    forestZone.rotation.x = -Math.PI / 2;
    forestZone.position.set(11, 0.001, WH / 2);
    forestZone.receiveShadow = true;
    this.scene.add(forestZone);

    // Village zone
    const villageZone = new THREE.Mesh(new THREE.PlaneGeometry(WW - 22, WH), tmFlat(0x5A843D));
    villageZone.rotation.x = -Math.PI / 2;
    villageZone.position.set(22 + (WW - 22) / 2, 0.001, WH / 2);
    villageZone.receiveShadow = true;
    this.scene.add(villageZone);

    // Danger zone (eastern area)
    const dangerZ = new THREE.Mesh(new THREE.PlaneGeometry(20, WH - 8), tmFlat(0x506F32));
    dangerZ.rotation.x = -Math.PI / 2;
    dangerZ.position.set(38, 0.002, WH / 2);
    this.scene.add(dangerZ);

    // Ground variation patches
    [[8, 20, 4, 3], [14, 12, 3, 4], [30, 18, 5, 3], [40, 28, 4, 4],
      [22, 35, 5, 3], [45, 12, 4, 4], [35, 10, 3, 3], [16, 30, 4, 3]]
      .forEach(([px, pz, pw, pd]) => {
        const patch = makeGroundPatch(pw, pd, 0x2E4B1F);
        patch.position.set(px, 0.003, pz);
        this.scene.add(patch);
      });

    // Invisible click plane
    const clickPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(WW, WH),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    clickPlane.rotation.x = -Math.PI / 2;
    clickPlane.position.set(WW / 2, 0, WH / 2);
    clickPlane.name = 'ground';
    this.scene.add(clickPlane);

    // Hover indicator
    this.hoverMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ color: 0x88FF88, transparent: true, opacity: 0.2 })
    );
    this.hoverMesh.rotation.x = -Math.PI / 2;
    this.hoverMesh.position.y = 0.01;
    this.hoverMesh.visible = false;
    this.scene.add(this.hoverMesh);

    // Paths
    const pathMat = tmFlat(0x6B5A36);
    const pathV = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 30), pathMat);
    pathV.rotation.x = -Math.PI / 2;
    pathV.position.set(32, 0.004, 22);
    this.scene.add(pathV);

    const pathH = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.2), pathMat);
    pathH.rotation.x = -Math.PI / 2;
    pathH.position.set(33, 0.004, 22);
    this.scene.add(pathH);

    const pathF = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 14), pathMat);
    pathF.rotation.x = -Math.PI / 2;
    pathF.rotation.z = 0.3;
    pathF.position.set(16, 0.004, 20);
    this.scene.add(pathF);

    // Forest/village divider posts
    for (let z = 5; z < WH - 5; z += 2.2) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), tmFlat(0x2A1C0A));
      post.position.set(22, 0.25, z);
      this.scene.add(post);
    }

    // Interior forest trees
    [
      [2.5, 5.5, 1.1], [5.5, 5, 0.9], [1.5, 9, 1.0], [8, 8.5, 1.2],
      [3.5, 13, 1.0], [7, 14.5, 1.1], [2, 18, 0.95], [9, 17, 1.0],
      [4.5, 21, 1.1], [1.8, 25, 1.0], [8.5, 24, 1.0], [3, 28.5, 1.1],
      [6.5, 30, 0.9], [10, 28, 1.0], [2, 33, 1.1], [7.5, 35, 1.0],
      [4, 37.5, 0.95], [10, 38, 1.1], [15, 8, 0.9], [16, 35, 1.0],
      [14, 24, 0.95], [17, 40, 1.0],
    ].forEach(([x, z, s]) => {
      const tree = createTree(s);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    });

    // Village edge trees
    [[22.5, 5, 0.95], [23, 38, 1.0], [24, 41, 0.9], [22, 40, 1.0],
      [48, 8, 0.9], [50, 14, 1.0], [49, 32, 0.95]]
      .forEach(([x, z, s]) => {
        const tree = createTree(s);
        tree.position.set(x, 0, z);
        this.scene.add(tree);
      });

    // Border forest
    this.buildBorderForest();

    // Rocks
    [[4, 16, 0.45], [7.5, 10, 0.35], [3, 30, 0.5], [10.5, 20, 0.38],
      [20, 14, 0.42], [19, 28, 0.38], [36, 17, 0.44], [45, 25, 0.40],
      [41, 38, 0.48], [30, 34, 0.36], [26, 40, 0.42]]
      .forEach(([x, z, size]) => {
        const rock = createRock(size);
        rock.position.set(x, size * 0.3, z);
        this.scene.add(rock);
      });

    // NPC buildings
    NPC_DATA.forEach(npc => {
      const isKing = npc.type === 'king';
      const bw = isKing ? 5.0 : 3.4;
      const bh = isKing ? 2.4 : 2.0;
      const bd = isKing ? 5.0 : 3.4;
      const building = createBuilding(npc.buildingColor, npc.roofColor, bw, bh, bd);
      building.position.set(npc.position.x, 0, npc.position.z - 2.8);
      this.scene.add(building);
    });

    // Bodur's house
    const bodurhome = createBuilding(0x5A3820, 0x362010, 3.0, 1.9, 3.0);
    bodurhome.position.set(9, 0, 18);
    this.scene.add(bodurhome);

    // Danger zone signs
    [[39.5, 8], [39.5, 25], [26, 36.5]].forEach(([x, z]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), tmFlat(0x2A1208));
      post.position.set(x, 0.5, z);
      this.scene.add(post);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.08), tmFlat(0x8A8070));
      sign.position.set(x, 1.18, z);
      this.scene.add(sign);
    });
  }

  private buildBorderForest() {
    const WW = WORLD_WIDTH;
    const WH = WORLD_HEIGHT;

    // Solid dark backdrop walls
    const wallMat = tmFlat(0x223718);
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(WW + 24, 18, 12), wallMat);
    wallN.position.set(WW / 2, 7, -7);
    this.scene.add(wallN);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(WW + 24, 18, 12), wallMat);
    wallS.position.set(WW / 2, 7, WH + 7);
    this.scene.add(wallS);
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(12, 18, WH + 8), wallMat);
    wallW.position.set(-7, 7, WH / 2);
    this.scene.add(wallW);
    const wallE = new THREE.Mesh(new THREE.BoxGeometry(12, 18, WH + 8), wallMat);
    wallE.position.set(WW + 7, 7, WH / 2);
    this.scene.add(wallE);

    // Border trees
    const scales = [1.3, 1.5, 1.7, 1.4, 1.6];
    let ti = 0;
    const STEP = 2.6;

    for (let x = 0; x <= WW; x += STEP) {
      const s = scales[ti++ % scales.length];
      const t1 = createTree(s, 0.85);
      t1.position.set(x + (Math.random() - 0.5) * 0.9, 0, 1.5 + (Math.random() - 0.5));
      this.scene.add(t1);
      const t2 = createTree(s, 0.85);
      t2.position.set(x + (Math.random() - 0.5) * 0.9, 0, WH - 1.5 + (Math.random() - 0.5));
      this.scene.add(t2);
    }
    for (let z = 5; z < WH - 5; z += STEP) {
      const s = scales[ti++ % scales.length];
      const t1 = createTree(s, 0.85);
      t1.position.set(1.5 + (Math.random() - 0.5), 0, z + (Math.random() - 0.5) * 0.9);
      this.scene.add(t1);
      const t2 = createTree(s, 0.85);
      t2.position.set(WW - 1.5 + (Math.random() - 0.5), 0, z + (Math.random() - 0.5) * 0.9);
      this.scene.add(t2);
    }
  }

  // ── Characters (voxel blocks) ────────────────────────────────────────────────
  private createPlayer() {
    this.playerGroup = createVoxelCharacter(0x1A4A90, 0xD4904A);
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.name = 'player';
    this.scene.add(this.playerGroup);
  }

  private createNPCs() {
    NPC_DATA.forEach(npc => {
      const mesh = npc.type === 'king'
        ? createKingCharacter()
        : createVoxelCharacter(npc.color, 0xC8804A);
      mesh.position.set(npc.position.x, 0, npc.position.z);
      mesh.name = `npc_${npc.id}`;
      mesh.userData = { type: 'npc', npcId: npc.id };
      addInteractionHitbox(
        mesh,
        { type: 'npc', npcId: npc.id },
        npc.type === 'king' ? 2.2 : 1.55,
        npc.type === 'king' ? 2.4 : 1.8,
        npc.type === 'king' ? 1.8 : 1.35,
      );
      this.npcMeshes.set(npc.id, mesh);
      this.scene.add(mesh);
    });
  }

  private createEnemies() {
    ENEMY_DATA.forEach(enemy => {
      let mesh: THREE.Group;
      switch (enemy.type) {
        case 'spider': mesh = createSpider(enemy.color); break;
        case 'snake': mesh = createSnake(enemy.color); break;
        case 'lion': mesh = createLion(enemy.color); break;
        default: mesh = createVoxelCharacter(enemy.color, 0x88A060); // zombie
      }
      mesh.position.set(enemy.position.x, 0, enemy.position.z);
      mesh.name = `enemy_${enemy.id}`;
      mesh.userData = { type: 'enemy', enemyId: enemy.id };
      addInteractionHitbox(mesh, { type: 'enemy', enemyId: enemy.id }, 1.8, 1.6, 1.5);
      this.enemyMeshes.set(enemy.id, mesh);
      this.scene.add(mesh);
    });
  }

  // ── Camera ────────────────────────────────────────────────────────────────────
  private updateCameraPosition(instant = false) {
    const lookX = Math.max(CAM_EDGE_MARGIN, Math.min(WORLD_WIDTH - CAM_EDGE_MARGIN, this.playerPos.x));
    const lookZ = Math.max(CAM_EDGE_MARGIN, Math.min(WORLD_HEIGHT - CAM_EDGE_MARGIN, this.playerPos.z));
    const cx = lookX + CAM_OFFSET_X;
    const cz = lookZ + CAM_OFFSET_Z;

    if (instant) {
      this.camera.position.set(cx, CAM_Y, cz);
      this.camera.lookAt(lookX, 0, lookZ);
    } else {
      const L = 0.07;
      this.camera.position.x += (cx - this.camera.position.x) * L;
      this.camera.position.z += (cz - this.camera.position.z) * L;
      this.camera.position.y += (CAM_Y - this.camera.position.y) * L;
      this.camera.lookAt(lookX, 0, lookZ);
    }
  }

  // ── Loop ──────────────────────────────────────────────────────────────────────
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
    // Move player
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
        // Turn the block character toward horizontal movement.
        if (dir.x !== 0) this.playerFacing = dir.x > 0 ? 1 : -1;
      }
    }

    this.elapsed += delta;
    const moving = this.playerTarget !== null;
    const playerBob = Math.sin(this.elapsed * (moving ? 11 : 2.2)) * (moving ? 0.055 : 0.02);
    this.playerGroup.position.set(this.playerPos.x, playerBob, this.playerPos.z);
    this.playerGroup.rotation.y += ((this.playerFacing === 1 ? 0.28 : -0.28) - this.playerGroup.rotation.y) * 0.15;
    this.playerGroup.rotation.z = Math.sin(this.elapsed * (moving ? 9 : 1.8)) * (moving ? 0.035 : 0.01);

    this.npcMeshes.forEach((mesh, id) => {
      mesh.position.y = Math.sin(this.elapsed * 1.7 + phaseFromId(id)) * 0.018;
    });

    // Animate enemies in place; defeated enemies are removed by removeEnemy().
    this.enemyMeshes.forEach((mesh, id) => {
      const ed = ENEMY_DATA.find((e) => e.id === id);
      if (!ed) return;

      const dx = this.playerPos.x - ed.position.x;
      const dz = this.playerPos.z - ed.position.z;
      const near = Math.hypot(dx, dz) < AGGRO_RADIUS;
      const phase = phaseFromId(id);
      mesh.position.y = Math.sin(this.elapsed * (near ? 5.5 : 1.8) + phase) * (near ? 0.055 : 0.018);
      mesh.rotation.z = near ? Math.sin(this.elapsed * 5 + phase) * 0.08 : 0;
    });

    this.updateCameraPosition();
  }

  // ── Event handlers ────────────────────────────────────────────────────────────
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

  private handleMouseMove = (event: MouseEvent) => {
    if (!this.interactionEnabled) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.scene.children.filter(c => c.name === 'ground'), false
    );
    if (hits.length > 0) {
      const p = hits[0].point;
      this.hoverMesh.position.set(Math.round(p.x), 0.01, Math.round(p.z));
      this.hoverMesh.visible = true;
    } else {
      this.hoverMesh.visible = false;
    }
  };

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

    // Move to ground
    const groundHits = this.raycaster.intersectObjects(
      this.scene.children.filter(c => c.name === 'ground'), false
    );
    if (groundHits.length > 0) {
      const p = groundHits[0].point;
      const tx = Math.max(WALK_MIN_X, Math.min(WALK_MAX_X, p.x));
      const tz = Math.max(WALK_MIN_Z, Math.min(WALK_MAX_Z, p.z));
      this.playerTarget = new THREE.Vector3(tx, 0, tz);
    }
  };

  // ── Public API ────────────────────────────────────────────────────────────────
  public setInteractionEnabled(enabled: boolean) {
    this.interactionEnabled = enabled;
  }

  public removeEnemy(enemyId: string) {
    this.defeatedEnemyIds.add(enemyId);
    const mesh = this.enemyMeshes.get(enemyId);
    if (!mesh) return;

    this.scene.remove(mesh);
    disposeObject(mesh);
    this.enemyMeshes.delete(enemyId);
  }

  public getPlayerPosition(): { x: number; z: number } {
    return { x: this.playerPos.x, z: this.playerPos.z };
  }

  public dispose() {
    if (this.animationId !== null) cancelAnimationFrame(this.animationId);
    this.canvas.removeEventListener('click', this.handleClick);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('resize', this.handleResize);
    disposeObject(this.scene);
    this.renderer.dispose();
    if (_toonGrad) { _toonGrad.dispose(); _toonGrad = null; }
  }
}
