import * as THREE from 'three';
import { MapId } from '../types/game';
import { ProceduralTextureSet } from './textures';
import {
  buildCampfireProp,
} from './mapExtras';
import {
  buildCarPartProp,
  buildChestProp,
  buildCrashedJeepProp,
  buildLockerProp,
  buildMedkitProp,
} from './models';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractableObject {
  id: string;
  type: 'carpart' | 'jeep' | 'medkit' | 'chest' | 'locker';
  partKind?: 'engine' | 'fuel' | 'tire';
  partLabel?: string;
  carriedBy?: string | null;
  position: THREE.Vector3;
  facingYaw: number;
  done: boolean;
  occupantId: string | null;
  group: THREE.Group;
  orb?: THREE.Mesh;
  beacon?: THREE.Mesh;
  coil?: THREE.Mesh;
  light?: THREE.PointLight;
  lid?: THREE.Group;
  door?: THREE.Group;
  hood?: THREE.Mesh;
  missingWheel?: THREE.Group;
  headlights?: THREE.PointLight[];
}

export interface BuiltMap {
  root: THREE.Group;
  colliders: BoxCollider[];
  interactables: InteractableObject[];
  campfireLight: THREE.PointLight | null;
  campfireFlames: THREE.Mesh[];
  survivorSpawns: THREE.Vector3[];
  killerSpawn: THREE.Vector3;
  arenaRadius: number;
  patrolPoints: THREE.Vector3[];
}

function addBox(
  parent: THREE.Group,
  colliders: BoxCollider[],
  size: [number, number, number],
  pos: [number, number, number],
  mat: THREE.Material,
  collide = true,
  rotY = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.y = rotY;
  mesh.castShadow = size[1] > 1.2;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (collide) {
    const hw = Math.abs(Math.cos(rotY) * size[0]) / 2 + Math.abs(Math.sin(rotY) * size[2]) / 2;
    const hd = Math.abs(Math.sin(rotY) * size[0]) / 2 + Math.abs(Math.cos(rotY) * size[2]) / 2;
    colliders.push({
      minX: pos[0] - hw,
      maxX: pos[0] + hw,
      minZ: pos[2] - hd,
      maxZ: pos[2] + hd,
    });
  }
  return mesh;
}

function buildCabin(
  parent: THREE.Group,
  colliders: BoxCollider[],
  x: number,
  z: number,
  rotY: number,
  tex: ProceduralTextureSet
) {
  const cabin = new THREE.Group();
  cabin.position.set(x, 0, z);
  cabin.rotation.y = rotY;
  parent.add(cabin);

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, roughness: 0.82, metalness: 0.04 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, color: 0x3b2618, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x34231b, roughness: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffbe6e,
    emissive: 0xffa040,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });

  // Floor (no collision needed, y=0.15)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.3, 9), darkWoodMat);
  floor.position.y = 0.15;
  floor.receiveShadow = true;
  cabin.add(floor);

  const addLocalWall = (w: number, h: number, d: number, lx: number, ly: number, lz: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = true;
    m.receiveShadow = true;
    cabin.add(m);

    // Transform local wall center to world AABB
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    const hw = Math.abs(cos * w) / 2 + Math.abs(sin * d) / 2;
    const hd = Math.abs(sin * w) / 2 + Math.abs(cos * d) / 2;
    colliders.push({ minX: wx - hw, maxX: wx + hw, minZ: wz - hd, maxZ: wz + hd });
  };

  // Back wall, Left wall, Right wall, Front Left + Right (leaving 3.2m doorway)
  addLocalWall(10.5, 4.4, 0.6, 0, 2.35, -4.2, woodMat);
  addLocalWall(0.6, 4.4, 9.0, -4.95, 2.35, 0, woodMat);
  addLocalWall(0.6, 4.4, 9.0, 4.95, 2.35, 0, woodMat);
  addLocalWall(3.6, 4.4, 0.6, -3.45, 2.35, 4.2, woodMat);
  addLocalWall(3.6, 4.4, 0.6, 3.45, 2.35, 4.2, woodMat);

  // Lintel above doorway (no collider)
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.6), woodMat);
  lintel.position.set(0, 4.0, 4.2);
  cabin.add(lintel);

  // Windows
  const winL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.16), winMat);
  winL.position.set(-3.1, 2.5, 4.52);
  const winR = winL.clone();
  winR.position.x = 3.1;
  cabin.add(winL, winR);

  // Sloped Gable Roof
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 10.2), roofMat);
  roofL.position.set(-2.7, 5.4, 0);
  roofL.rotation.z = 0.42;
  roofL.castShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 10.2), roofMat);
  roofR.position.set(2.7, 5.4, 0);
  roofR.rotation.z = -0.42;
  roofR.castShadow = true;
  cabin.add(roofL, roofR);

  // Warm cabin porch lantern
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd084, emissive: 0xff9d3b, emissiveIntensity: 2.2 })
  );
  lantern.position.set(1.9, 3.4, 4.7);
  cabin.add(lantern);

  const lanternLight = new THREE.PointLight(0xffa448, 3.5, 13);
  lanternLight.position.set(1.9, 3.2, 4.9);
  cabin.add(lanternLight);
}

function buildPineForestPerimeter(
  parent: THREE.Group,
  colliders: BoxCollider[],
  arenaRadius: number,
  seedOffset = 0
) {
  // Multi-tier instanced pine trees: Trunk + Lower Tier + Mid Tier + Top Tier
  const treePositions: { x: number; z: number; scale: number; tint: number }[] = [];

  // Ring of dense forest around the arena perimeter
  const ringCount = 56;
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2;
    const r = arenaRadius + 3 + ((i * 17 + seedOffset) % 7) * 1.4;
    treePositions.push({
      x: Math.cos(angle) * r,
      z: Math.sin(angle) * r,
      scale: 0.9 + ((i * 13) % 5) * 0.14,
      tint: (i % 3) * 0.1,
    });
  }
  // Outer deep forest layer (non-colliding horizon filler)
  for (let i = 0; i < 64; i++) {
    const angle = ((i + 0.5) / 64) * Math.PI * 2;
    const r = arenaRadius + 15 + ((i * 23 + seedOffset) % 14);
    treePositions.push({
      x: Math.cos(angle) * r,
      z: Math.sin(angle) * r,
      scale: 1.05 + ((i * 11) % 6) * 0.16,
      tint: ((i + 1) % 3) * 0.12,
    });
  }
  // Interior scattered pines away from center & paths
  const interiorSpots: [number, number][] = [
    [-26, -24], [28, -26], [-34, 18], [32, 24],
    [-16, -44], [22, -46], [-44, -8], [45, -10],
    [-22, 44], [26, 46], [-46, 32], [44, -36],
  ];
  interiorSpots.forEach(([ix, iz], idx) => {
    const x = ix + (((idx * 7 + seedOffset) % 5) - 2);
    const z = iz + (((idx * 11 + seedOffset) % 5) - 2);
    treePositions.push({ x, z, scale: 0.85 + (idx % 3) * 0.15, tint: (idx % 3) * 0.09 });
    colliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.65, maxZ: z + 0.65 });
  });

  const count = treePositions.length;
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.6, 7);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.95 });

  const cone1Geo = new THREE.ConeGeometry(2.5, 4.2, 6);
  cone1Geo.translate(0, 4.8, 0);
  const cone2Geo = new THREE.ConeGeometry(2.0, 3.8, 6);
  cone2Geo.translate(0, 7.0, 0);
  const cone3Geo = new THREE.ConeGeometry(1.35, 3.2, 6);
  cone3Geo.translate(0, 9.0, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b3322, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const tier1 = new THREE.InstancedMesh(cone1Geo, foliageMat, count);
  const tier2 = new THREE.InstancedMesh(cone2Geo, foliageMat, count);
  const tier3 = new THREE.InstancedMesh(cone3Geo, foliageMat, count);
  trunks.castShadow = true;
  tier1.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 0, tp.z);
    dummy.rotation.y = idx * 1.1;
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    tier1.setMatrixAt(idx, dummy.matrix);
    tier2.setMatrixAt(idx, dummy.matrix);
    tier3.setMatrixAt(idx, dummy.matrix);

    color.setRGB(0.85 - tp.tint, 1.0 - tp.tint * 0.5, 0.88 - tp.tint);
    tier1.setColorAt(idx, color);
    tier2.setColorAt(idx, color);
    tier3.setColorAt(idx, color);
  });

  [trunks, tier1, tier2, tier3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    parent.add(m);
  });

  // Natural perimeter rock outcrops along the arena border
  const rockGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.92, metalness: 0.06 });
  const rockCount = 28;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + 0.1;
    const r = arenaRadius + 2.2;
    dummy.position.set(Math.cos(a) * r, 0.8, Math.sin(a) * r);
    dummy.rotation.set(i * 0.4, i * 0.9, i * 0.2);
    dummy.scale.set(1.2 + (i % 3) * 0.4, 0.9 + (i % 2) * 0.5, 1.2);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.computeBoundingSphere();
  parent.add(rocks);
}

export function buildMapScene(mapId: MapId, tex: ProceduralTextureSet): BuiltMap {
  const root = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const interactables: InteractableObject[] = [];
  const arenaRadius = 58;

  // Extended terrain plane beyond arena boundaries (no void drop-off)
  const groundTex = mapId === 'asylum' ? tex.groundAsylum : tex.groundForest;
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: mapId === 'asylum' ? 0.85 : 0.94,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Center eternal campfire
  const camp = buildCampfireProp(tex.contactShadow);
  camp.group.position.set(0, 0, 0);
  root.add(camp.group);
  colliders.push({ minX: -1.1, maxX: 1.1, minZ: -1.1, maxZ: 1.1 });

  // Map-specific architecture
  if (mapId === 'forest') {
    // Desa Terkutuk: 3 rustic cabins around dirt crossroads + watch fence
    buildCabin(root, colliders, -22, -16, 0.35, tex);
    buildCabin(root, colliders, 24, -14, -0.45, tex);
    buildCabin(root, colliders, -4, 30, Math.PI, tex);

    // Abandoned wooden barricades for looping the killer
    const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, roughness: 0.85 });
    addBox(root, colliders, [6, 1.6, 0.7], [-14, 0.8, 12], woodMat, true, 0.4);
    addBox(root, colliders, [6, 1.6, 0.7], [16, 0.8, 16], woodMat, true, -0.5);
    addBox(root, colliders, [5.5, 1.6, 0.7], [0, 0.8, -28], woodMat, true, 0.1);
    buildPineForestPerimeter(root, colliders, arenaRadius, 3);
  } else if (mapId === 'asylum') {
    // Rumah Sakit Tua: Concrete quarantine wings + courtyard walls
    const wallMat = new THREE.MeshStandardMaterial({ map: tex.concrete, roughness: 0.88, metalness: 0.06 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.7 });

    // North & South Ruins Wings with doorways
    addBox(root, colliders, [16, 5.2, 1.2], [-18, 2.6, -24], wallMat, true);
    addBox(root, colliders, [16, 5.2, 1.2], [18, 2.6, -24], wallMat, true);
    addBox(root, colliders, [1.2, 5.2, 18], [-25.5, 2.6, -15], wallMat, true);
    addBox(root, colliders, [1.2, 5.2, 18], [25.5, 2.6, -15], wallMat, true);

    // East & West Ward Partitions
    addBox(root, colliders, [14, 4.2, 1.1], [-18, 2.1, 20], wallMat, true);
    addBox(root, colliders, [14, 4.2, 1.1], [18, 2.1, 20], wallMat, true);
    addBox(root, colliders, [1.1, 4.2, 12], [-11, 2.1, 26], wallMat, true);
    addBox(root, colliders, [1.1, 4.2, 12], [11, 2.1, 26], wallMat, true);

    // Courtyard broken pillars & flickering street lamps
    [
      [-14, -6],
      [14, -6],
      [-14, 8],
      [14, 8],
    ].forEach(([px, pz]) => {
      addBox(root, colliders, [1.4, 4.5, 1.4], [px, 2.25, pz], trimMat, true);
    });
    buildPineForestPerimeter(root, colliders, arenaRadius, 17);
  } else {
    // Danau Kelam: Lake shoreline on East side + wooden dock + Watchtower + Tents + Cabins
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0b2232,
      roughness: 0.14,
      metalness: 0.65,
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(22, 24), waterMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(34, 0.04, 18);
    root.add(lake);

    // Wooden dock extending over lake
    const dockMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, roughness: 0.8 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 4.2), dockMat);
    dock.position.set(22, 0.35, 18);
    root.add(dock);

    // Two lakeside cabins
    buildCabin(root, colliders, -22, -20, 0.2, tex);
    buildCabin(root, colliders, -24, 22, -0.35, tex);

    // Watchtower on West side
    const towerWood = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, color: 0x452d1d, roughness: 0.85 });
    [
      [-34, -4],
      [-30, -4],
      [-34, 0],
      [-30, 0],
    ].forEach(([lx, lz]) => {
      addBox(root, colliders, [0.55, 7.2, 0.55], [lx, 3.6, lz], towerWood, true);
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 5.5), towerWood);
    deck.position.set(-32, 6.2, -2);
    root.add(deck);
    const tSpot = new THREE.PointLight(0xffe0a8, 4.5, 22);
    tSpot.position.set(-32, 7.6, -2);
    root.add(tSpot);

    // Camping tents
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x734a28, roughness: 0.88 });
    [
      [10, -28],
      [20, -24],
    ].forEach(([tx, tz]) => {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.5, 4), tentMat);
      tent.position.set(tx, 1.25, tz);
      tent.rotation.y = Math.PI / 4;
      tent.castShadow = true;
      root.add(tent);
      colliders.push({ minX: tx - 1.6, maxX: tx + 1.6, minZ: tz - 1.6, maxZ: tz + 1.6 });
    });

    buildPineForestPerimeter(root, colliders, arenaRadius, 31);
  }

  // Komponen Mobil (Mesin, Bensin, Ban) + Jeep Rusak dekat gerbang utara
  const partSpots: { kind: 'engine' | 'fuel' | 'tire'; label: string; coords: [number, number, number] }[] =
    mapId === 'asylum'
      ? [
          { kind: 'engine', label: 'Mesin Mobil', coords: [-20, -14, 0] },
          { kind: 'fuel', label: 'Jeriken Bensin', coords: [20, 14, Math.PI] },
          { kind: 'tire', label: 'Ban Cadangan', coords: [0, 34, 0] },
        ]
      : mapId === 'campground'
        ? [
            { kind: 'engine', label: 'Mesin Mobil', coords: [-18, -28, 0.4] },
            { kind: 'fuel', label: 'Jeriken Bensin', coords: [16, -12, -0.5] },
            { kind: 'tire', label: 'Ban Cadangan', coords: [-10, 34, 0.1] },
          ]
        : [
            { kind: 'engine', label: 'Mesin Mobil', coords: [-28, -26, 0.2] },
            { kind: 'fuel', label: 'Jeriken Bensin', coords: [28, -24, -0.3] },
            { kind: 'tire', label: 'Ban Cadangan', coords: [-6, 38, 0] },
          ];

  const medCoords: [number, number][] = [
    [-12, 6],
    [14, -34],
  ];

  const chestCoords: [number, number, number][] = [
    [10, 12, 0.6],
    [-34, -12, -0.4],
    [32, -32, 2.5],
  ];

  const lockerCoords: [number, number, number][] = [
    [-16, -18, 0],
    [18, -16, 0],
    [-2, 22, Math.PI],
    [28, 8, -Math.PI / 2],
  ];

  // Jeep Rusak dekat gerbang masuk (x=-8, z=-36)
  const jeepX = -8;
  const jeepZ = -36;
  const jeepRot = -0.55;
  const jeepProp = buildCrashedJeepProp(tex);
  jeepProp.group.position.set(jeepX, 0, jeepZ);
  jeepProp.group.rotation.y = jeepRot;
  root.add(jeepProp.group);
  colliders.push({ minX: jeepX - 2.6, maxX: jeepX + 2.6, minZ: jeepZ - 3.6, maxZ: jeepZ + 3.6 });
  interactables.push({
    id: 'jeep_escape',
    type: 'jeep',
    position: new THREE.Vector3(jeepX, 0, jeepZ),
    facingYaw: jeepRot,
    done: false,
    occupantId: null,
    group: jeepProp.group,
    orb: jeepProp.orb,
    beacon: jeepProp.beacon,
    light: jeepProp.light,
    hood: jeepProp.hood,
    missingWheel: jeepProp.missingWheel,
    headlights: jeepProp.headlights,
  });

  partSpots.forEach((sp) => {
    const [gx, gz, rot] = sp.coords;
    const part = buildCarPartProp(tex, sp.kind);
    part.group.position.set(gx, 0, gz);
    part.group.rotation.y = rot;
    root.add(part.group);
    colliders.push({ minX: gx - 1.0, maxX: gx + 1.0, minZ: gz - 1.0, maxZ: gz + 1.0 });
    interactables.push({
      id: `carpart_${sp.kind}`,
      type: 'carpart',
      partKind: sp.kind,
      partLabel: sp.label,
      carriedBy: null,
      position: new THREE.Vector3(gx, 0, gz),
      facingYaw: rot,
      done: false,
      occupantId: null,
      group: part.group,
      orb: part.orb,
      beacon: part.beacon,
      light: part.light,
    });
  });

  medCoords.forEach(([mx, mz], i) => {
    const med = buildMedkitProp(tex.contactShadow);
    med.group.position.set(mx, 0, mz);
    root.add(med.group);
    interactables.push({
      id: `med_${i + 1}`,
      type: 'medkit',
      position: new THREE.Vector3(mx, 0, mz),
      facingYaw: 0,
      done: false,
      occupantId: null,
      group: med.group,
      light: med.light,
    });
  });

  chestCoords.forEach(([cx, cz, rot], i) => {
    const chest = buildChestProp(tex);
    chest.group.position.set(cx, 0, cz);
    chest.group.rotation.y = rot;
    root.add(chest.group);
    colliders.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 0.65, maxZ: cz + 0.65 });
    interactables.push({
      id: `chest_${i + 1}`,
      type: 'chest',
      position: new THREE.Vector3(cx, 0, cz),
      facingYaw: rot,
      done: false,
      occupantId: null,
      group: chest.group,
      lid: chest.lid,
      light: chest.glow,
    });
  });

  lockerCoords.forEach(([lx, lz, rot], i) => {
    const locker = buildLockerProp(tex);
    locker.group.position.set(lx, 0, lz);
    locker.group.rotation.y = rot;
    root.add(locker.group);
    colliders.push({ minX: lx - 0.9, maxX: lx + 0.9, minZ: lz - 0.85, maxZ: lz + 0.85 });
    interactables.push({
      id: `locker_${i + 1}`,
      type: 'locker',
      position: new THREE.Vector3(lx, 0, lz),
      facingYaw: rot,
      done: false,
      occupantId: null,
      group: locker.group,
      door: locker.door,
    });
  });

  return {
    root,
    colliders,
    interactables,
    campfireLight: camp.light,
    campfireFlames: camp.flames,
    survivorSpawns: [
      new THREE.Vector3(-4, 0, 5),
      new THREE.Vector3(4, 0, 5),
      new THREE.Vector3(-5, 0, -4),
      new THREE.Vector3(5, 0, -4),
    ],
    killerSpawn: new THREE.Vector3(0, 0, -44),
    arenaRadius,
    patrolPoints: [
      new THREE.Vector3(-22, 0, -18),
      new THREE.Vector3(22, 0, -18),
      new THREE.Vector3(0, 0, 26),
      new THREE.Vector3(-30, 0, 12),
      new THREE.Vector3(26, 0, 16),
      new THREE.Vector3(0, 0, -6),
    ],
  };
}
