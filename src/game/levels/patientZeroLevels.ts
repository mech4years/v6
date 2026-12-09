import * as THREE from 'three';
import {
  addAlienFungusColonies,
  addBeaconRing,
  addDetailedPillar,
  addDynamicDoor,
  addFireSpot,
  addLevelExitGate,
  addPerimeterWalls,
  addPipeConduit,
  addRoomLighting,
  addSolidBox,
  addStandardFloor,
  addStructuralArchRibs,
  addWallXWithDoor,
  createLevelContext,
  finalizeLevelWorld,
  LevelBuildContext,
  makeTiledMat,
} from './levelShared';
import { getPatientZeroMissionDef } from '../patientZeroData';
import { ProceduralTextureSet } from '../textures';
import { EnemyType } from '../types';
import { BuiltWorld } from '../worldBuilder';

function addBiomassNode(
  ctx: LevelBuildContext,
  id: string,
  x: number,
  z: number,
  color = 0xe11d48
): void {
  const grp = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1a0912,
    roughness: 0.45,
    metalness: 0.25,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });
  ctx.disposeables.push(baseMat, glowMat);

  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.34, 10), baseMat);
  mound.position.y = 0.17;
  const sac = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), glowMat);
  sac.position.y = 0.56;
  const ring = addBeaconRing(color);
  ring.position.y = 0.05;
  grp.add(mound, sac, ring);
  grp.position.set(x, 0, z);
  ctx.scene.add(grp);

  ctx.animatedProps.push({
    kind: 'hoverSpin',
    object: sac,
    speed: 1.6,
    baseY: 0.56,
    amplitude: 0.09,
    phase: x * 0.4 + z * 0.2,
  });

  ctx.interactables.push({
    id,
    kind: 'biomass_node',
    label: 'ABSORB BIOMASS CORE (+HP & SPORE)',
    position: new THREE.Vector3(x, 0.7, z),
    radius: 2.9,
    mesh: grp,
    consumed: false,
    highlightRing: ring,
  });
}

function addSamplePodInteractable(ctx: LevelBuildContext, x: number, z: number): void {
  const grp = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: ctx.textures.metalPlateMap,
    normalMap: ctx.textures.metalNormal,
    metalness: 0.85,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    emissive: 0xe11d48,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xff1e4d,
    emissiveIntensity: 2.5,
    roughness: 0.2,
  });
  ctx.disposeables.push(frameMat, glassMat, coreMat);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.65, 12), frameMat);
  plinth.position.y = 0.325;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 12), frameMat);
  topCap.position.y = 2.65;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 1.95, 14), glassMat);
  tube.position.y = 1.6;
  const meteorShard = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), coreMat);
  meteorShard.position.y = 1.6;

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), frameMat);
    strut.position.set(Math.cos(a) * 0.92, 1.6, Math.sin(a) * 0.92);
    grp.add(strut);
  }

  const light = new THREE.PointLight(0xf43f5e, 7.5, 18, 1.5);
  light.position.set(0, 1.9, 0);
  const ring = addBeaconRing(0xf43f5e);
  ring.scale.setScalar(1.8);

  grp.add(plinth, topCap, tube, meteorShard, light, ring);
  grp.position.set(x, 0, z);
  ctx.scene.add(grp);

  ctx.animatedProps.push({
    kind: 'hoverSpin',
    object: meteorShard,
    speed: 1.35,
    baseY: 1.6,
    amplitude: 0.11,
    phase: 0,
  });

  ctx.colliders.push({
    minX: x - 1.1,
    maxX: x + 1.1,
    minY: 0,
    maxY: 2.8,
    minZ: z - 1.1,
    maxZ: z + 1.1,
    tag: 'pz_sample_pod',
  });

  ctx.interactables.push({
    id: 'pz_sample_pod',
    kind: 'pz_sample_pod',
    label: 'INSPECT METEOR SAMPLE CANISTER [BREACH]',
    position: new THREE.Vector3(x, 1.4, z),
    radius: 3.6,
    mesh: grp,
    consumed: false,
    highlightRing: ring,
  });
}

function addHumanSpawn(
  ctx: LevelBuildContext,
  id: string,
  type: Extract<
    EnemyType,
    'human_civilian' | 'human_scientist' | 'human_guard' | 'human_heavy' | 'human_commander'
  >,
  x: number,
  z: number,
  patrolX: number,
  patrolZ: number,
  isBoss = false
): void {
  ctx.enemySpawns.push({
    id,
    type,
    position: new THREE.Vector3(x, 0, z),
    patrolTarget: new THREE.Vector3(patrolX, 0, patrolZ),
    initiallyActive: true,
    isBoss,
  });
}

function addStealthCoverRows(
  ctx: LevelBuildContext,
  mat: THREE.Material,
  accentMat: THREE.Material,
  zRows: number[],
  halfW: number
): void {
  zRows.forEach((z, rowIdx) => {
    const offset = rowIdx % 2 === 0 ? 5.5 : 8.5;
    addSolidBox(ctx, -offset, 1.15, z, 3.2, 2.3, 1.2, mat, 'stealth_cover');
    addSolidBox(ctx, offset, 1.15, z, 3.2, 2.3, 1.2, mat, 'stealth_cover');
    if (halfW > 18) {
      addDetailedPillar(ctx, -halfW + 4.5, z - 4, 1.4, 6.2, 1.4, mat, accentMat);
      addDetailedPillar(ctx, halfW - 4.5, z - 4, 1.4, 6.2, 1.4, mat, accentMat);
    }
  });
}

function addDeadMallPzLandmarks(
  ctx: LevelBuildContext,
  arenaHalfW: number,
  minZ: number
): void {
  const { scene } = ctx;

  // Warm mall terrazzo central concourse runner
  const terrazzoCanvas = document.createElement('canvas');
  terrazzoCanvas.width = 256;
  terrazzoCanvas.height = 256;
  const tCtx = terrazzoCanvas.getContext('2d')!;
  tCtx.fillStyle = '#d3cbbd';
  tCtx.fillRect(0, 0, 256, 256);
  tCtx.strokeStyle = '#9b865e';
  tCtx.lineWidth = 4;
  tCtx.strokeRect(4, 4, 248, 248);
  tCtx.strokeStyle = '#b4ab9c';
  tCtx.lineWidth = 2;
  tCtx.beginPath();
  tCtx.moveTo(128, 0);
  tCtx.lineTo(128, 256);
  tCtx.moveTo(0, 128);
  tCtx.lineTo(256, 128);
  tCtx.stroke();
  for (let i = 0; i < 65; i++) {
    tCtx.fillStyle = i % 3 === 0 ? '#a99f8e' : i % 3 === 1 ? '#ebe5d9' : '#7b7468';
    tCtx.fillRect((i * 73) % 248, (i * 139) % 248, 3, 3);
  }
  const terrazzoTex = new THREE.CanvasTexture(terrazzoCanvas);
  terrazzoTex.colorSpace = THREE.SRGBColorSpace;
  terrazzoTex.wrapS = THREE.RepeatWrapping;
  terrazzoTex.wrapT = THREE.RepeatWrapping;
  terrazzoTex.repeat.set(10, 32);

  const terrazzoMat = new THREE.MeshStandardMaterial({
    map: terrazzoTex,
    roughness: 0.52,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0x7c6848, roughness: 0.4, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa5d8f3,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.36,
  });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.72 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6748, roughness: 0.7, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.45, metalness: 0.78 });
  ctx.disposeables.push(terrazzoTex, terrazzoMat, brassMat, glassMat, shutterMat, woodMat, steelMat);

  const aisleLen = Math.abs(minZ) + 18;
  const aisleCenterZ = (minZ + 20) * 0.5;
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(25.5, aisleLen), terrazzoMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.015, aisleCenterZ);
  runner.receiveShadow = true;
  scene.add(runner);

  // Storefront bays & neon mall signage along West & East perimeter walls
  const addMallStorefront = (
    side: -1 | 1,
    z: number,
    title: string,
    accent: string,
    bg: string,
    emissiveHex: number
  ) => {
    const wallX = side * (arenaHalfW - 0.65);
    const faceOffset = -side * 0.42;

    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, 11.2), brassMat);
    bulkhead.position.set(wallX, 0.375, z);
    const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 10.6), glassMat);
    windowGlass.position.set(wallX, 2.35, z);
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 10.8), shutterMat);
    shutter.position.set(wallX, 3.45, z);
    scene.add(bulkhead, windowGlass, shutter);

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 96;
    const sCtx = signCanvas.getContext('2d')!;
    sCtx.fillStyle = bg;
    sCtx.fillRect(0, 0, 512, 96);
    sCtx.strokeStyle = accent;
    sCtx.lineWidth = 5;
    sCtx.strokeRect(6, 6, 500, 84);
    sCtx.fillStyle = accent;
    sCtx.font = 'bold 42px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText(title, 256, 48);

    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: emissiveHex,
      emissiveMap: signTex,
      emissiveIntensity: 0.95,
      roughness: 0.3,
    });
    ctx.disposeables.push(signTex, signMat);

    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 8.8), signMat);
    signBoard.position.set(wallX + faceOffset, 4.7, z);
    scene.add(signBoard);
  };

  addMallStorefront(-1, 6, 'VELOUR & CHROME', '#f5d0fe', '#1c1222', 0xd946ef);
  addMallStorefront(-1, -12, 'SYNAPSE TECH', '#38bdf8', '#091524', 0x0ea5e9);
  addMallStorefront(-1, -34, 'WONDERBOTS TOYS', '#fde047', '#261328', 0xeab308);
  addMallStorefront(-1, -56, 'AURORA VAULT', '#fcd34d', '#15161f', 0xf59e0b);

  addMallStorefront(1, 6, 'SOLARIS LUXE', '#fde68a', '#181410', 0xf59e0b);
  addMallStorefront(1, -12, 'HYPER-MART 24/7', '#86efac', '#0d1f17', 0x22c55e);
  addMallStorefront(1, -34, 'STARLIGHT FOOD COURT', '#fb923c', '#24120c', 0xf97316);
  addMallStorefront(1, -56, 'ARCHIVIST SERVER HUB', '#7dd3fc', '#0b1628', 0x0284c7);

  // Twin shattered decorative escalators along outer aisles (X = ±15.2, Z = -22..-34)
  [-15.2, 15.2].forEach((ex) => {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 11.4), steelMat);
    truss.position.set(ex, 2.35, -28.0);
    truss.rotation.x = 0.42;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 11.4), glassMat);
    railL.position.set(ex - 0.88, 2.85, -28.0);
    railL.rotation.x = 0.42;
    const railR = railL.clone();
    railR.position.x = ex + 0.88;
    scene.add(truss, railL, railR);
    ctx.colliders.push({
      minX: ex - 0.95,
      maxX: ex + 0.95,
      minY: 0,
      maxY: 4.5,
      minZ: -33.2,
      maxZ: -22.8,
      tag: 'pz_mall_escalator',
    });
  });

  // Mall benches & planters framing the concourse walk
  [6, -10, -46].forEach((bz) => {
    [-13.4, 13.4].forEach((bx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.46, 2.4), woodMat);
      bench.position.set(bx, 0.23, bz);
      scene.add(bench);
      ctx.colliders.push({
        minX: bx - 0.4,
        maxX: bx + 0.4,
        minY: 0,
        maxY: 0.65,
        minZ: bz - 1.25,
        maxZ: bz + 1.25,
        tag: 'pz_mall_bench',
      });
    });
  });

  // Food court tables & vending kiosks near outer bays (clear of all spawns & biomass nodes)
  [
    [16.8, -38.5],
    [19.2, -41.5],
    [-16.8, -40.5],
  ].forEach(([tx, tz]) => {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 12), terrazzoMat);
    top.position.set(tx, 0.78, tz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.26, 0.76, 8), steelMat);
    leg.position.set(tx, 0.38, tz);
    scene.add(top, leg);
    ctx.colliders.push({
      minX: tx - 0.72,
      maxX: tx + 0.72,
      minY: 0,
      maxY: 0.9,
      minZ: tz - 0.72,
      maxZ: tz + 0.72,
      tag: 'pz_food_table',
    });
  });

  // Glowing mall vending machines against storefront facades
  [
    [-20.5, 13.5, 0x0ea5e9],
    [20.5, 13.5, 0x22c55e],
    [-20.5, -24.5, 0xf59e0b],
  ].forEach(([vx, vz, col]) => {
    const vend = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 1.15), steelMat);
    vend.position.set(vx, 1.0, vz);
    const glowMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    ctx.disposeables.push(glowMat);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.65), glowMat);
    front.rotation.y = vx < 0 ? Math.PI / 2 : -Math.PI / 2;
    front.position.set(vx + (vx < 0 ? 0.46 : -0.46), 1.05, vz);
    scene.add(vend, front);
  });

  // Overhead skylight glass truss frames down the mall spine
  [10, -8, -26, -44, -62].forEach((sz) => {
    const skylightFrame = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.22, 6.2), glassMat);
    skylightFrame.position.set(0, 8.35, sz);
    scene.add(skylightFrame);
  });
}

interface ChapterPalette {
  bg: number;
  fog: number;
  fogDensity: number;
  floorColor: number;
  wallColor: number;
  trimColor: number;
  lightPrimary: number;
  lightSecondary: number;
  outdoor?: boolean;
  hasFire?: boolean;
  fungusTint?: number;
}

const CHAPTER_PALETTES: Record<number, ChapterPalette> = {
  1: {
    bg: 0x070b12,
    fog: 0x0a111a,
    fogDensity: 0.017,
    floorColor: 0x1e293b,
    wallColor: 0x2a3444,
    trimColor: 0x38bdf8,
    lightPrimary: 0x93c5fd,
    lightSecondary: 0xf43f5e,
  },
  2: {
    bg: 0x050a11,
    fog: 0x061019,
    fogDensity: 0.021,
    floorColor: 0x14222f,
    wallColor: 0x1d2b3a,
    trimColor: 0x0ea5e9,
    lightPrimary: 0x38bdf8,
    lightSecondary: 0xe11d48,
  },
  3: {
    bg: 0x0b070a,
    fog: 0x11090e,
    fogDensity: 0.02,
    floorColor: 0x1e1820,
    wallColor: 0x2c222c,
    trimColor: 0xf59e0b,
    lightPrimary: 0xf59e0b,
    lightSecondary: 0xf43f5e,
    hasFire: true,
  },
  4: {
    bg: 0x060911,
    fog: 0x090e1a,
    fogDensity: 0.016,
    floorColor: 0x161b24,
    wallColor: 0x252c39,
    trimColor: 0x60a5fa,
    lightPrimary: 0x60a5fa,
    lightSecondary: 0xe11d48,
    outdoor: true,
  },
  5: {
    bg: 0x06070d,
    fog: 0x090b13,
    fogDensity: 0.018,
    floorColor: 0x191d26,
    wallColor: 0x272a36,
    trimColor: 0xa855f7,
    lightPrimary: 0x94a3b8,
    lightSecondary: 0xd946ef,
    outdoor: true,
  },
  6: {
    bg: 0x080c12,
    fog: 0x0c131c,
    fogDensity: 0.019,
    floorColor: 0x222c38,
    wallColor: 0x334155,
    trimColor: 0x22d3ee,
    lightPrimary: 0xa5f3fc,
    lightSecondary: 0xf43f5e,
  },
  7: {
    bg: 0x0b0807,
    fog: 0x140d0a,
    fogDensity: 0.017,
    floorColor: 0x1b1a19,
    wallColor: 0x2c2824,
    trimColor: 0xf97316,
    lightPrimary: 0xfb923c,
    lightSecondary: 0xef4444,
    outdoor: true,
    hasFire: true,
  },
  8: {
    bg: 0x0e1522,
    fog: 0x141d2d,
    fogDensity: 0.014,
    floorColor: 0xc2b9a8,
    wallColor: 0x9b9284,
    trimColor: 0x38bdf8,
    lightPrimary: 0xdbeafe,
    lightSecondary: 0xf43f5e,
  },
  9: {
    bg: 0x110705,
    fog: 0x1a0b08,
    fogDensity: 0.019,
    floorColor: 0x1f1614,
    wallColor: 0x2e1f1c,
    trimColor: 0xf97316,
    lightPrimary: 0xfb923c,
    lightSecondary: 0xe11d48,
    hasFire: true,
  },
  10: {
    bg: 0x050914,
    fog: 0x081022,
    fogDensity: 0.016,
    floorColor: 0x162032,
    wallColor: 0x22304a,
    trimColor: 0x38bdf8,
    lightPrimary: 0x38bdf8,
    lightSecondary: 0xe11d48,
    outdoor: true,
  },
  11: {
    bg: 0x0b060a,
    fog: 0x140a10,
    fogDensity: 0.016,
    floorColor: 0x19171e,
    wallColor: 0x292432,
    trimColor: 0xf43f5e,
    lightPrimary: 0xfbbf24,
    lightSecondary: 0xe11d48,
    outdoor: true,
    hasFire: true,
  },
  12: {
    bg: 0x080209,
    fog: 0x120414,
    fogDensity: 0.018,
    floorColor: 0x140914,
    wallColor: 0x240f20,
    trimColor: 0xe11d48,
    lightPrimary: 0xf43f5e,
    lightSecondary: 0xc084fc,
    hasFire: true,
  },
};

export function buildPatientZeroLevelWorld(
  missionId: string,
  scene: THREE.Scene,
  textures: ProceduralTextureSet
): BuiltWorld {
  const missionDef = getPatientZeroMissionDef(missionId);
  const chapter = missionDef?.number ?? 1;
  const pal = CHAPTER_PALETTES[chapter] ?? CHAPTER_PALETTES[1];

  const ctx = createLevelContext(scene, textures, pal.bg, pal.fog, pal.fogDensity);

  const floorMat = makeTiledMat(ctx, {
    map: pal.outdoor ? textures.asphaltMap : textures.concreteMap,
    normalMap: pal.outdoor ? textures.asphaltNormal : textures.concreteNormal,
    roughnessMap: pal.outdoor ? textures.asphaltRoughness : undefined,
    repeatX: 16,
    repeatY: 24,
    color: pal.floorColor,
    roughness: pal.outdoor ? 0.8 : 0.68,
    metalness: 0.1,
  });

  const wallMat = makeTiledMat(ctx, {
    map: textures.metalPlateMap,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    repeatX: 10,
    repeatY: 3,
    color: pal.wallColor,
    roughness: 0.56,
    metalness: 0.48,
  });

  const trimMat = makeTiledMat(ctx, {
    map: textures.metalPlateMap,
    normalMap: textures.metalNormal,
    repeatX: 4,
    repeatY: 2,
    color: pal.trimColor,
    roughness: 0.34,
    metalness: 0.72,
    emissive: pal.trimColor,
    emissiveIntensity: 0.25,
  });

  const arenaHalfW = chapter === 1 ? 18 : chapter % 2 === 0 ? 22 : 24;
  const minZ = chapter === 1 ? -76 : -88;
  const maxZ = 22;
  const centerZ = (minZ + maxZ) * 0.5;
  const depth = maxZ - minZ;

  addStandardFloor(
    ctx,
    arenaHalfW * 2 + 4,
    depth + 4,
    0,
    centerZ,
    floorMat,
    pal.outdoor ? undefined : 8.5,
    pal.outdoor ? undefined : wallMat
  );
  addPerimeterWalls(ctx, -arenaHalfW, arenaHalfW, minZ, maxZ, pal.outdoor ? 7.2 : 8.5, wallMat);

  if (!pal.outdoor) {
    addStructuralArchRibs(ctx, -arenaHalfW, arenaHalfW, [6, -14, -34, -54, -72], 8.2, wallMat, trimMat);
  }

  // Overhead bio-conduits & pipes running down the spine
  addPipeConduit(ctx, -arenaHalfW + 1.4, 5.2, 16, -arenaHalfW + 1.4, 5.2, minZ + 4, 0.22, wallMat, trimMat);
  addPipeConduit(ctx, arenaHalfW - 1.4, 5.2, 16, arenaHalfW - 1.4, 5.2, minZ + 4, 0.22, wallMat, trimMat);

  // Room lighting along the stealth hunting path
  addRoomLighting(ctx, [
    [0, 6.2, 12, pal.lightPrimary, false],
    [-9, 5.8, -6, pal.lightPrimary, chapter === 1],
    [9, 5.8, -12, pal.lightSecondary, true],
    [0, 6.2, -28, pal.lightPrimary, false],
    [-10, 5.8, -46, pal.lightSecondary, true],
    [10, 5.8, -50, pal.lightPrimary, false],
    [0, 6.4, minZ + 12, pal.lightSecondary, false],
  ]);

  if (pal.hasFire) {
    addFireSpot(ctx, `pz_fire_a_${chapter}`, -8, 0, -24, 0.9);
    addFireSpot(ctx, `pz_fire_b_${chapter}`, 10, 0, -56, 1.0);
  }

  // Chapter 1 starts with a sealed Quarantine Bulkhead behind the cleanroom bay
  if (chapter === 1) {
    addWallXWithDoor(ctx, -16, -arenaHalfW, arenaHalfW, 8.2, 1.1, 0, 5.6, 4.4, wallMat);
    addDynamicDoor(ctx, 'pz_quarantine_gate', 0, -16, 5.6, 4.4, 0.9, 0x1e293b, 0xf43f5e);
    addSamplePodInteractable(ctx, 0, -8);

    // Pre-breach technician desk & cleanroom lockers
    addSolidBox(ctx, -11, 0.65, 6, 3.6, 1.3, 1.4, wallMat, 'tech_desk');
    addSolidBox(ctx, 11, 1.1, 4, 2.2, 2.2, 4.2, wallMat, 'cryo_lockers');
  } else {
    // Mid-arena choke gate that opens automatically via spore burst or breach pressure
    addStealthCoverRows(ctx, wallMat, trimMat, [2, -16, -34, -52, -68], arenaHalfW);
  }

  if (chapter === 1) {
    addStealthCoverRows(ctx, wallMat, trimMat, [-26, -42, -58], arenaHalfW);
  }

  // Chapter-specific architectural landmarks
  if (chapter === 4 || chapter === 5 || chapter === 7) {
    // Stalled transit railcar / highway truck barricades for flanking ambush
    addSolidBox(ctx, -11, 1.5, -24, 3.4, 3.0, 12.0, wallMat, 'transit_car_l');
    addSolidBox(ctx, 11, 1.5, -44, 3.4, 3.0, 12.0, wallMat, 'transit_car_r');
  } else if (chapter === 8) {
    addDeadMallPzLandmarks(ctx, arenaHalfW, minZ);
  } else if (chapter === 10 || chapter === 11) {
    // HELIOS Dish Base / Ares-IX Booster Gantry
    addDetailedPillar(ctx, 0, minZ + 18, 3.2, 11.5, 3.2, wallMat, trimMat, pal.trimColor);
  } else if (chapter === 12) {
    // Chamber Zero Crimson Spire Anchor
    addDetailedPillar(ctx, 0, minZ + 14, 2.6, 13.5, 2.6, wallMat, trimMat, 0xf43f5e);
    addAlienFungusColonies(
      ctx,
      [
        { kind: 'spreading', x: -8, y: 0, z: -40, mount: 'floor', scale: 1.4, substrate: 'meteor_rock' },
        { kind: 'spreading', x: 8, y: 0, z: -64, mount: 'floor', scale: 1.6, substrate: 'meteor_rock' },
        { kind: 'mature', x: 0, y: 0, z: minZ + 14, mount: 'floor', scale: 2.1, withGlowLight: true, substrate: 'meteor_rock' },
      ],
      3060 + chapter
    );
  } else if (chapter >= 4) {
    addAlienFungusColonies(
      ctx,
      [
        { kind: 'large', x: -arenaHalfW + 3, y: 0, z: -28, mount: 'floor', scale: 1.1, substrate: 'damp_masonry' },
        { kind: 'spreading', x: arenaHalfW - 3, y: 0, z: -54, mount: 'floor', scale: 1.2, substrate: 'damp_masonry' },
      ],
      3060 + chapter
    );
  }

  // Biomass nodes (healing + spore charge top-ups) along flanking routes
  addBiomassNode(ctx, `pz_bio_${chapter}_1`, -arenaHalfW + 4.2, -18);
  addBiomassNode(ctx, `pz_bio_${chapter}_2`, arenaHalfW - 4.2, -46);
  addBiomassNode(ctx, `pz_bio_${chapter}_3`, -6.5, minZ + 22);

  // Level Exit / Hive Ascension Node at far end
  addLevelExitGate(
    ctx,
    `pz_exit_${chapter}`,
    chapter === 12 ? 'INITIATE HIVE ASCENSION [E]' : 'BREACH NEXT SECTOR [E]',
    0,
    minZ + 3.2,
    2
  );

  // Spawn Human Targets (always >= quota + 4 so player has ample hosts to convert!)
  const quota = missionDef?.infectedQuota ?? 8;
  const totalHumans = quota + 5;
  const hasBoss = Boolean(missionDef?.isBossMission);

  for (let i = 0; i < totalHumans; i++) {
    const lane = (i % 3) - 1; // -1, 0, 1
    const baseZ = chapter === 1 ? -22 - i * 6.2 : -6 - i * ((Math.abs(minZ) - 18) / totalHumans);
    const clampedZ = Math.max(minZ + 11, Math.min(-4, baseZ));
    const x = lane * (arenaHalfW * 0.42) + (i % 2 === 0 ? -2.2 : 2.2);
    const patrolX = -x * 0.55;
    const patrolZ = Math.max(minZ + 10, clampedZ - 5);

    let type: Extract<
      EnemyType,
      'human_civilian' | 'human_scientist' | 'human_guard' | 'human_heavy' | 'human_commander'
    > = 'human_civilian';

    if (chapter <= 2) {
      type = i % 3 === 0 ? 'human_guard' : i % 2 === 0 ? 'human_scientist' : 'human_civilian';
    } else if (chapter <= 5) {
      type = i % 3 === 0 ? 'human_guard' : i % 3 === 1 ? 'human_civilian' : 'human_scientist';
      if (chapter === 5 && i >= totalHumans - 2) type = 'human_heavy';
    } else if (chapter <= 8) {
      type = i % 4 === 0 ? 'human_heavy' : i % 2 === 0 ? 'human_guard' : 'human_scientist';
    } else {
      type = i % 3 === 0 ? 'human_heavy' : i % 4 === 1 ? 'human_scientist' : 'human_guard';
    }

    addHumanSpawn(ctx, `pz_h_${chapter}_${i}`, type, x, clampedZ, patrolX, patrolZ, false);
  }

  if (hasBoss) {
    addHumanSpawn(
      ctx,
      `pz_boss_${chapter}`,
      'human_commander',
      0,
      minZ + 14,
      0,
      minZ + 22,
      true
    );
  }

  const spawnPos = new THREE.Vector3(0, 0.05, 14);
  const bossCenter = hasBoss ? new THREE.Vector3(0, 0, minZ + 14) : undefined;
  return finalizeLevelWorld(ctx, spawnPos, 0, bossCenter);
}
