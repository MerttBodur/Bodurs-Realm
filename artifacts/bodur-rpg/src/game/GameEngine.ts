import * as THREE from 'three';
import { NPC_DATA, ENEMY_DATA, WORLD_WIDTH, WORLD_HEIGHT } from './constants';

export interface GameEngineCallbacks {
  onNPCInteract: (npcId: string) => void;
  onEnemyEncounter: (enemyId: string) => void;
}

const PLAYER_START = { x: 5, z: 10 };
const MOVE_SPEED = 5.0;

function createVoxelCharacter(bodyColor: number, headColor: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });

  // Legs
  const legsGeo = new THREE.BoxGeometry(0.5 * scale, 0.4 * scale, 0.3 * scale);
  const legs = new THREE.Mesh(legsGeo, mat(bodyColor));
  legs.position.y = 0.2 * scale;
  group.add(legs);

  // Body
  const bodyGeo = new THREE.BoxGeometry(0.6 * scale, 0.5 * scale, 0.35 * scale);
  const body = new THREE.Mesh(bodyGeo, mat(bodyColor));
  body.position.y = 0.65 * scale;
  group.add(body);

  // Head
  const headGeo = new THREE.BoxGeometry(0.45 * scale, 0.4 * scale, 0.4 * scale);
  const head = new THREE.Mesh(headGeo, mat(headColor));
  head.position.y = 1.1 * scale;
  group.add(head);

  group.traverse(c => { if ((c as THREE.Mesh).isMesh) { (c as THREE.Mesh).castShadow = true; } });
  return group;
}

function createSpider(color: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });

  const bodyGeo = new THREE.BoxGeometry(0.7, 0.35, 0.5);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.y = 0.25;
  group.add(body);

  const headGeo = new THREE.BoxGeometry(0.3, 0.25, 0.3);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.set(0.45, 0.3, 0);
  group.add(head);

  // Eyes
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0xff0000 });
  const eyeGeo = new THREE.BoxGeometry(0.07, 0.07, 0.1);
  [-0.08, 0.08].forEach(xo => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(0.6 + xo, 0.38, 0.1);
    group.add(eye);
  });

  // Legs
  const legMat = new THREE.MeshLambertMaterial({ color });
  for (let i = 0; i < 4; i++) {
    const legGeo = new THREE.BoxGeometry(0.6, 0.07, 0.07);
    const leg = new THREE.Mesh(legGeo, legMat);
    const side = i < 2 ? 1 : -1;
    const fore = i % 2 === 0 ? 0.15 : -0.15;
    leg.position.set(side * 0.45, 0.2, fore);
    leg.rotation.z = side * 0.4;
    group.add(leg);
  }

  group.traverse(c => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true; });
  return group;
}

function createSnake(color: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  const bodyGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.1, 8);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.15;
  group.add(body);

  const headGeo = new THREE.BoxGeometry(0.28, 0.2, 0.22);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.set(0.6, 0.22, 0);
  group.add(head);

  const eyeMat = new THREE.MeshLambertMaterial({ color: 0xffff00 });
  const eyeGeo = new THREE.BoxGeometry(0.06, 0.06, 0.1);
  const eye = new THREE.Mesh(eyeGeo, eyeMat);
  eye.position.set(0.68, 0.3, 0.1);
  group.add(eye);

  group.traverse(c => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true; });
  return group;
}

function createLion(color: number): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const maneMat = new THREE.MeshLambertMaterial({ color: 0x8D4900 });

  const bodyGeo = new THREE.BoxGeometry(0.8, 0.5, 0.45);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.45;
  group.add(body);

  const headGeo = new THREE.BoxGeometry(0.48, 0.48, 0.48);
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.position.set(0.52, 0.65, 0);
  group.add(head);

  const maneGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
  const mane = new THREE.Mesh(maneGeo, maneMat);
  mane.position.set(0.52, 0.65, 0);
  group.add(mane);
  head.renderOrder = 1;

  const tailGeo = new THREE.CylinderGeometry(0.05, 0.08, 0.6, 6);
  const tail = new THREE.Mesh(tailGeo, bodyMat);
  tail.position.set(-0.7, 0.65, 0);
  tail.rotation.z = 0.7;
  group.add(tail);

  for (let i = 0; i < 4; i++) {
    const legGeo = new THREE.BoxGeometry(0.18, 0.35, 0.18);
    const leg = new THREE.Mesh(legGeo, bodyMat);
    const xo = (i < 2 ? 0.28 : -0.28);
    const zo = (i % 2 === 0 ? 0.12 : -0.12);
    leg.position.set(xo, 0.2, zo);
    group.add(leg);
  }

  group.traverse(c => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true; });
  return group;
}

function createKingCharacter(): THREE.Group {
  const group = createVoxelCharacter(0x7B1FA2, 0xFFCCBC);
  // Crown
  const crownMat = new THREE.MeshLambertMaterial({ color: 0xFFD700 });
  const crownGeo = new THREE.BoxGeometry(0.52, 0.18, 0.45);
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.y = 1.42;
  group.add(crown);

  const peakGeo = new THREE.BoxGeometry(0.12, 0.2, 0.1);
  [-0.15, 0, 0.15].forEach(xo => {
    const peak = new THREE.Mesh(peakGeo, crownMat);
    peak.position.set(xo, 1.62, 0);
    group.add(peak);
  });
  return group;
}

function createBuilding(wallColor: number, roofColor: number, w: number, h: number, d: number): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ color: wallColor });
  const roofMat = new THREE.MeshLambertMaterial({ color: roofColor });

  const wallGeo = new THREE.BoxGeometry(w, h, d);
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = h / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Roof (pyramid-like)
  const roofGeo = new THREE.BoxGeometry(w + 0.2, 0.35, d + 0.2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = h + 0.175;
  roof.castShadow = true;
  group.add(roof);

  // Door
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x5D4037 });
  const doorGeo = new THREE.BoxGeometry(0.4, 0.65, 0.05);
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, 0.325, d / 2 + 0.01);
  group.add(door);

  // Window
  const winMat = new THREE.MeshLambertMaterial({ color: 0x81D4FA });
  const winGeo = new THREE.BoxGeometry(0.35, 0.3, 0.05);
  const win = new THREE.Mesh(winGeo, winMat);
  win.position.set(0.6, 0.9, d / 2 + 0.01);
  group.add(win);

  return group;
}

function createTree(): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5D4037 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2E7D32 });

  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.15, 0.7, 6);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.35;
  trunk.castShadow = true;
  group.add(trunk);

  const canopyGeo = new THREE.ConeGeometry(0.6, 1.2, 7);
  const canopy = new THREE.Mesh(canopyGeo, leafMat);
  canopy.position.y = 1.35;
  canopy.castShadow = true;
  group.add(canopy);

  const canopy2Geo = new THREE.ConeGeometry(0.45, 0.9, 7);
  const canopy2 = new THREE.Mesh(canopy2Geo, leafMat);
  canopy2.position.y = 1.85;
  group.add(canopy2);

  return group;
}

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
  private groundMesh!: THREE.Mesh;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private defeatedEnemyIds = new Set<string>();
  private interactionEnabled = true;

  private callbacks: GameEngineCallbacks;

  // Hover indicator
  private hoverMesh!: THREE.Mesh;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.playerPos = new THREE.Vector3(PLAYER_START.x, 0, PLAYER_START.z);

    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 600;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB);
    this.scene.fog = new THREE.Fog(0x87CEEB, 40, 80);

    const frustum = 12;
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      -frustum * aspect, frustum * aspect,
      frustum, -frustum,
      0.1, 200
    );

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

    this.start();
  }

  private setupLights() {
    const ambient = new THREE.AmbientLight(0xfff0e0, 0.65);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfff5c0, 1.0);
    sun.position.set(15, 25, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 80;
    sun.shadow.camera.left = -25;
    sun.shadow.camera.right = 25;
    sun.shadow.camera.top = 25;
    sun.shadow.camera.bottom = -25;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x9be5ff, 0.3);
    fill.position.set(-10, 10, -10);
    this.scene.add(fill);
  }

  private buildWorld() {
    // Ground - forest area (left) + village area (right)
    const forestGeo = new THREE.PlaneGeometry(12, WORLD_HEIGHT);
    const forestMat = new THREE.MeshLambertMaterial({ color: 0x2D6A2D });
    const forestFloor = new THREE.Mesh(forestGeo, forestMat);
    forestFloor.rotation.x = -Math.PI / 2;
    forestFloor.position.set(6, -0.01, WORLD_HEIGHT / 2);
    forestFloor.receiveShadow = true;
    this.scene.add(forestFloor);

    const villageGeo = new THREE.PlaneGeometry(WORLD_WIDTH - 12, WORLD_HEIGHT);
    const villageMat = new THREE.MeshLambertMaterial({ color: 0x8DB87B });
    const villageFloor = new THREE.Mesh(villageGeo, villageMat);
    villageFloor.rotation.x = -Math.PI / 2;
    villageFloor.position.set(12 + (WORLD_WIDTH - 12) / 2, -0.01, WORLD_HEIGHT / 2);
    villageFloor.receiveShadow = true;
    this.scene.add(villageFloor);
    this.groundMesh = villageFloor;

    // Invisible click plane for movement
    const clickGeo = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT);
    const clickMat = new THREE.MeshBasicMaterial({ visible: false });
    const clickPlane = new THREE.Mesh(clickGeo, clickMat);
    clickPlane.rotation.x = -Math.PI / 2;
    clickPlane.position.set(WORLD_WIDTH / 2, 0, WORLD_HEIGHT / 2);
    clickPlane.name = 'ground';
    this.scene.add(clickPlane);

    // Hover indicator
    const hoverGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const hoverMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 });
    this.hoverMesh = new THREE.Mesh(hoverGeo, hoverMat);
    this.hoverMesh.rotation.x = -Math.PI / 2;
    this.hoverMesh.position.y = 0.01;
    this.hoverMesh.visible = false;
    this.scene.add(this.hoverMesh);

    // Stone path through village
    const pathMat = new THREE.MeshLambertMaterial({ color: 0xB0A090 });
    const mainPath = new THREE.Mesh(new THREE.PlaneGeometry(2, 18), pathMat);
    mainPath.rotation.x = -Math.PI / 2;
    mainPath.position.set(19, 0.005, 14);
    this.scene.add(mainPath);

    const hPath = new THREE.Mesh(new THREE.PlaneGeometry(18, 2), pathMat);
    hPath.rotation.x = -Math.PI / 2;
    hPath.position.set(20, 0.005, 9);
    this.scene.add(hPath);

    // Forest edge divider
    const divMat = new THREE.MeshLambertMaterial({ color: 0x5D4037 });
    const divGeo = new THREE.BoxGeometry(0.3, 0.4, WORLD_HEIGHT);
    const div = new THREE.Mesh(divGeo, divMat);
    div.position.set(11.85, 0.2, WORLD_HEIGHT / 2);
    this.scene.add(div);

    // Trees in forest
    const treePositions = [
      [1,2],[3,1],[7,3],[2,5],[5,6],[1,8],[8,8],[3,11],[6,12],[2,14],
      [8,14],[4,17],[7,19],[2,19],[9,22],[3,23],[6,24],[1,25],[8,26],[4,26]
    ];
    treePositions.forEach(([x, z]) => {
      const tree = createTree();
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    });

    // Trees at village edges
    const edgeTrees = [
      [12, 1],[13, 2],[12, 22],[12, 24],[35, 2],[34, 1],[35, 22],[34, 24]
    ];
    edgeTrees.forEach(([x, z]) => {
      const tree = createTree();
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    });

    // Rocks
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x9E9E9E });
    [[3,15],[7,7],[2,22],[9,16]].forEach(([x, z]) => {
      const geo = new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.15);
      const rock = new THREE.Mesh(geo, rockMat);
      rock.position.set(x, 0.15, z);
      rock.castShadow = true;
      this.scene.add(rock);
    });

    // NPC buildings
    NPC_DATA.forEach(npc => {
      const bw = npc.type === 'king' ? 4.5 : 3.2;
      const bh = npc.type === 'king' ? 2.2 : 1.8;
      const bd = npc.type === 'king' ? 4.5 : 3.2;
      const building = createBuilding(npc.buildingColor, npc.roofColor, bw, bh, bd);
      building.position.set(npc.position.x, 0, npc.position.z - 2.5);
      building.name = `building_${npc.id}`;
      this.scene.add(building);
    });

    // Bodur's house in forest
    const bodurhome = createBuilding(0x795548, 0x4E342E, 2.8, 1.7, 2.8);
    bodurhome.position.set(4, 0, 8);
    this.scene.add(bodurhome);

    // Enemy zone markers (darkened ground)
    const dangerMat = new THREE.MeshLambertMaterial({ color: 0x5C4D3C, transparent: true, opacity: 0.6 });
    [[28, 5, 7, 7], [28, 14, 7, 7], [18, 22, 10, 5], [27, 22, 10, 5]].forEach(([x, z, w, d]) => {
      const geo = new THREE.PlaneGeometry(w, d);
      const mesh = new THREE.Mesh(geo, dangerMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.002, z);
      this.scene.add(mesh);
    });

    // Skull signs at danger zones
    const skullMat = new THREE.MeshLambertMaterial({ color: 0xE0E0E0 });
    [[24.5, 0.5, 5], [24.5, 0.5, 14], [13.5, 0.5, 20.5], [23.5, 0.5, 20.5]].forEach(([x, y, z]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9), new THREE.MeshLambertMaterial({ color: 0x795548 }));
      post.position.set(x, 0.45, z);
      this.scene.add(post);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.05), skullMat);
      sign.position.set(x, 1.0, z);
      this.scene.add(sign);
    });
  }

  private createPlayer() {
    this.playerGroup = createVoxelCharacter(0x1565C0, 0xFFCCBC);
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.name = 'player';
    this.scene.add(this.playerGroup);
  }

  private createNPCs() {
    const headColors: Record<string, number> = {
      blacksmith: 0xFFCCBC,
      healer: 0xFFCCBC,
      priest: 0xFFCCBC,
      warrior: 0xFFCCBC,
      king: 0xFFCCBC,
    };

    NPC_DATA.forEach(npc => {
      let mesh: THREE.Group;
      if (npc.type === 'king') {
        mesh = createKingCharacter();
      } else {
        mesh = createVoxelCharacter(npc.color, headColors[npc.type] ?? 0xFFCCBC);
      }
      mesh.position.set(npc.position.x, 0, npc.position.z);
      mesh.name = `npc_${npc.id}`;
      mesh.userData = { type: 'npc', npcId: npc.id };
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
        default: mesh = createVoxelCharacter(enemy.color, 0xBDBDBD);
      }
      mesh.position.set(enemy.position.x, 0, enemy.position.z);
      mesh.name = `enemy_${enemy.id}`;
      mesh.userData = { type: 'enemy', enemyId: enemy.id };
      this.enemyMeshes.set(enemy.id, mesh);
      this.scene.add(mesh);
    });
  }

  private updateCameraPosition(instant = false) {
    const cx = this.playerPos.x + 18;
    const cy = 20;
    const cz = this.playerPos.z + 18;

    if (instant) {
      this.camera.position.set(cx, cy, cz);
    } else {
      this.camera.position.x += (cx - this.camera.position.x) * 0.06;
      this.camera.position.z += (cz - this.camera.position.z) * 0.06;
    }
    this.camera.lookAt(this.playerPos.x, 0, this.playerPos.z);
  }

  private start() {
    const animate = () => {
      this.animationId = requestAnimationFrame(animate);
      const delta = this.clock?.getDelta() ?? 0.016;
      this.update(delta);
      this.renderer.render(this.scene, this.camera);
    };
    this.clock = new THREE.Clock();
    animate();
  }

  private update(delta: number) {
    const t = Date.now() * 0.002;

    // Move player towards target
    if (this.playerTarget) {
      const dir = new THREE.Vector3().subVectors(this.playerTarget, this.playerPos);
      const dist = dir.length();
      if (dist < 0.1) {
        this.playerPos.copy(this.playerTarget);
        this.playerTarget = null;
      } else {
        dir.normalize();
        const step = Math.min(MOVE_SPEED * delta, dist);
        this.playerPos.addScaledVector(dir, step);
        // Face direction
        this.playerGroup.rotation.y = Math.atan2(dir.x, dir.z);
      }
    }

    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.position.y = Math.sin(t * 2) * 0.04;

    // Animate NPCs (gentle bob)
    this.npcMeshes.forEach((mesh, id) => {
      const offset = NPC_DATA.findIndex(n => n.id === id);
      mesh.position.y = Math.sin(t + offset) * 0.04;
      mesh.rotation.y = Math.sin(t * 0.3 + offset) * 0.15;
    });

    // Animate enemies
    this.enemyMeshes.forEach((mesh, id) => {
      if (this.defeatedEnemyIds.has(id)) return;
      const ed = ENEMY_DATA.find(e => e.id === id);
      if (!ed) return;
      const offset = ENEMY_DATA.indexOf(ed);
      if (ed.type === 'spider') {
        mesh.position.y = Math.abs(Math.sin(t * 3 + offset)) * 0.08;
      } else if (ed.type === 'snake') {
        mesh.position.z = ENEMY_DATA[offset]?.position.z + Math.sin(t * 1.5 + offset) * 0.3;
        mesh.rotation.y = Math.sin(t * 0.8 + offset) * 0.4;
      } else {
        mesh.position.y = Math.sin(t * 1.5 + offset) * 0.05;
      }
    });

    this.updateCameraPosition();
  }

  private handleResize = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const frustum = 12;
    const aspect = w / h;
    this.camera.left = -frustum * aspect;
    this.camera.right = frustum * aspect;
    this.camera.top = frustum;
    this.camera.bottom = -frustum;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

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

    // Check NPCs first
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

    // Check enemies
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

    // Move player to clicked ground
    const groundObjs = this.scene.children.filter(c => c.name === 'ground');
    const groundHits = this.raycaster.intersectObjects(groundObjs, false);
    if (groundHits.length > 0) {
      const p = groundHits[0].point;
      const tx = Math.max(0.5, Math.min(WORLD_WIDTH - 0.5, p.x));
      const tz = Math.max(0.5, Math.min(WORLD_HEIGHT - 0.5, p.z));
      this.playerTarget = new THREE.Vector3(tx, 0, tz);
    }
  };

  public setInteractionEnabled(enabled: boolean) {
    this.interactionEnabled = enabled;
  }

  public removeEnemy(enemyId: string) {
    this.defeatedEnemyIds.add(enemyId);
    const mesh = this.enemyMeshes.get(enemyId);
    if (mesh) {
      // Fade/sink animation
      const startY = mesh.position.y;
      let frame = 0;
      const sink = () => {
        frame++;
        mesh.position.y = startY - frame * 0.05;
        mesh.scale.setScalar(Math.max(0, 1 - frame * 0.05));
        if (frame < 20) requestAnimationFrame(sink);
        else this.scene.remove(mesh);
      };
      sink();
    }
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
  }
}
