import * as THREE from 'three';
import type {
  ArticulatedArmRig,
  ArticulatedLegRig,
  EnemyModelRefs,
  FirstPersonRigRefs,
  FullBodyCharacterRig,
} from './models';
import { ProceduralTextureSet } from './textures';
import { EnemyType } from './types';

export interface PatientZeroArmsMeta {
  clawsL: THREE.Mesh[];
  clawsR: THREE.Mesh[];
  veinMeshes: THREE.Mesh[];
  veinMat: THREE.MeshStandardMaterial;
  chitinMeshes: THREE.Mesh[];
  humanSleeveMeshes: THREE.Mesh[];
  sporeSacMat: THREE.MeshStandardMaterial;
  sporeSacL: THREE.Mesh;
  sporeSacR: THREE.Mesh;
}

function makeShadowDisk(textures: ProceduralTextureSet, radius = 0.52): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.smokeSpriteMap,
    color: 0x040507,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const disk = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mat);
  disk.rotation.x = -Math.PI / 2;
  disk.position.y = 0.02;
  return disk;
}

/**
 * Composite First-Person Predator Arms for Patient Zero.
 * Supports smooth visual progression from normal human technician hands (pre-exposure)
 * to crimson-veined obsidian chitin claws and wrist spore sacs.
 */
export function buildPatientZeroFirstPersonRig(
  textures: ProceduralTextureSet
): FirstPersonRigRefs & { pzMeta: PatientZeroArmsMeta } {
  const root = new THREE.Group();
  const weaponPivot = new THREE.Group();
  root.add(weaponPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc29379,
    roughness: 0.68,
    metalness: 0.04,
  });
  const humanJacketMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.84,
    metalness: 0.08,
  });
  const chitinMat = new THREE.MeshStandardMaterial({
    color: 0x160a0e,
    map: textures.infectedFleshMap,
    normalMap: textures.infectedFleshNormal,
    normalScale: new THREE.Vector2(1.6, 1.6),
    roughness: 0.36,
    metalness: 0.24,
  });
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.9,
    roughness: 0.22,
    metalness: 0.06,
  });
  const clawBoneMat = new THREE.MeshStandardMaterial({
    color: 0x261217,
    emissive: 0x9f1239,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.48,
  });
  const sporeSacMat = new THREE.MeshStandardMaterial({
    color: 0xa21caf,
    emissive: 0xd946ef,
    emissiveIntensity: 1.45,
    roughness: 0.24,
    metalness: 0.08,
  });
  const wearMat = new THREE.MeshStandardMaterial({
    color: 0x5c0d11,
    roughness: 0.3,
    metalness: 0.05,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const clawsL: THREE.Mesh[] = [];
  const clawsR: THREE.Mesh[] = [];
  const veinMeshes: THREE.Mesh[] = [];
  const chitinMeshes: THREE.Mesh[] = [];
  const humanSleeveMeshes: THREE.Mesh[] = [];

  const buildPredatorArm = (side: -1 | 1, armGroup: THREE.Group, clawList: THREE.Mesh[]) => {
    const xBase = side * 0.21;

    // Human technician sleeve base (visible before & during early mutation)
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.34, 10), humanJacketMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(xBase, -0.15, -0.06);
    armGroup.add(sleeve);
    humanSleeveMeshes.push(sleeve);

    // Wrist human watch / ID band on left arm
    if (side === -1) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.092, 0.022, 0.036),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.7,
          roughness: 0.35,
        })
      );
      band.position.set(xBase, -0.12, -0.17);
      armGroup.add(band);
      humanSleeveMeshes.push(band);
    }

    // Bare/mutating forearm & hand base
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.24, 10), skinMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(xBase * 0.88, -0.13, -0.19);
    armGroup.add(forearm);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.045, 0.115), skinMat);
    palm.position.set(xBase * 0.74, -0.1, -0.32);
    palm.rotation.z = side * -0.25;
    armGroup.add(palm);

    // Chitin dorsal armor ridges along forearm & knuckles
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.03, 0.26), chitinMat);
    plate.position.set(xBase * 0.85, -0.105, -0.22);
    plate.rotation.z = side * -0.22;
    armGroup.add(plate);
    chitinMeshes.push(plate);

    const spur = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 6), chitinMat);
    spur.position.set(xBase * 0.96, -0.08, -0.12);
    spur.rotation.x = -0.9;
    spur.rotation.z = side * -0.35;
    armGroup.add(spur);
    chitinMeshes.push(spur);

    // Bioluminescent fungal veins wrapping forearm
    for (let v = 0; v < 2; v++) {
      const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.007, 0.26, 6), veinMat);
      vein.rotation.x = Math.PI / 2;
      vein.rotation.z = (v === 0 ? 1 : -1) * 0.18;
      vein.position.set(xBase * 0.84 + (v - 0.5) * 0.024, -0.102, -0.21);
      armGroup.add(vein);
      veinMeshes.push(vein);
    }

    // Wrist spore infection gland sac
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), sporeSacMat);
    sac.scale.set(1.0, 0.75, 1.45);
    sac.position.set(xBase * 0.76, -0.095, -0.24);
    armGroup.add(sac);

    // 4 elongated razor talons + thumb claw
    for (let f = 0; f < 4; f++) {
      const fingerOffset = (f - 1.5) * 0.021;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0095, 0.145, 5), clawBoneMat);
      claw.rotation.x = -Math.PI * 0.58;
      claw.rotation.z = side * -0.12 + (f - 1.5) * 0.06;
      claw.position.set(xBase * 0.72 + fingerOffset, -0.105, -0.42 - (f === 1 || f === 2 ? 0.014 : 0));
      armGroup.add(claw);
      clawList.push(claw);
    }
    const thumbClaw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.095, 5), clawBoneMat);
    thumbClaw.rotation.set(-Math.PI * 0.45, 0, side * 0.65);
    thumbClaw.position.set(xBase * 0.58, -0.11, -0.35);
    armGroup.add(thumbClaw);
    clawList.push(thumbClaw);

    return sac;
  };

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const sporeSacL = buildPredatorArm(-1, leftArm, clawsL);
  const sporeSacR = buildPredatorArm(1, rightArm, clawsR);

  // Dummy hidden weapon/syringe slots to satisfy FirstPersonRigRefs cleanly
  const weaponGroup = new THREE.Group();
  weaponGroup.visible = false;
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), chitinMat);
  magazine.visible = false;
  const muzzleFlash = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), veinMat);
  muzzleFlash.visible = false;
  const muzzleLight = new THREE.PointLight(0xf43f5e, 0, 8, 2);
  const flashlightLensMat = new THREE.MeshStandardMaterial({ color: 0x111827 });

  const syringeGroup = new THREE.Group();
  syringeGroup.visible = false;
  const syringePlunger = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), chitinMat);
  const syringeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.6,
  });

  weaponPivot.add(leftArm, rightArm, weaponGroup, muzzleFlash, muzzleLight, syringeGroup);
  weaponPivot.position.set(0, -0.06, -0.12);

  return {
    root,
    weaponPivot,
    weaponGroup,
    leftArm,
    rightArm,
    magazine,
    muzzleFlash,
    muzzleLight,
    flashlightMountPos: new THREE.Vector3(0, -0.1, -0.35),
    flashlightLensMat,
    syringeGroup,
    syringePlunger,
    syringeGlowMat,
    wearMat,
    accentMat: veinMat,
    baseAccentHex: 0xf43f5e,
    baseAccentIntensity: 1.9,
    pzMeta: {
      clawsL,
      clawsR,
      veinMeshes,
      veinMat,
      chitinMeshes,
      humanSleeveMeshes,
      sporeSacMat,
      sporeSacL,
      sporeSacR,
    },
  };
}

/**
 * Composite Human NPC Models (Civilian, Scientist, Security Guard, Heavy Purifier, Commander).
 * Compatible with EnemyModelRefs & updateMonsterAnimations for walk/run/aim/death/convulsion.
 */
export function buildHumanNpcModel(
  type: Extract<
    EnemyType,
    'human_civilian' | 'human_scientist' | 'human_guard' | 'human_heavy' | 'human_commander'
  >,
  textures: ProceduralTextureSet
): EnemyModelRefs {
  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const limbs: THREE.Object3D[] = [];
  const legRigs: ArticulatedLegRig[] = [];
  const armRigs: ArticulatedArmRig[] = [];
  const eyeMeshes: THREE.Mesh[] = [];

  const isGuard = type === 'human_guard';
  const isHeavy = type === 'human_heavy';
  const isCommander = type === 'human_commander';
  const isScientist = type === 'human_scientist';
  const isCivilian = type === 'human_civilian';

  const bulk = isHeavy ? 1.24 : isCommander ? 1.18 : isGuard ? 1.05 : 0.94;
  const heightScale = isCommander ? 1.12 : isHeavy ? 1.08 : 1.0;

  const torsoColor = isScientist
    ? 0xe2e8f0
    : isGuard
      ? 0x1e293b
      : isHeavy
        ? 0x2f3b2e
        : isCommander
          ? 0x1c1917
          : 0x475569;

  const pantsColor = isScientist
    ? 0x1e293b
    : isGuard
      ? 0x0f172a
      : isHeavy
        ? 0x1c211c
        : isCommander
          ? 0x18181b
          : 0x27272a;

  const accentColor = isCommander
    ? 0xf59e0b
    : isHeavy
      ? 0xf97316
      : isGuard
        ? 0x38bdf8
        : isScientist
          ? 0xfbbf24
          : 0x94a3b8;

  const coatMat = new THREE.MeshStandardMaterial({
    color: torsoColor,
    map: isGuard || isHeavy || isCommander ? textures.metalPlateMap : textures.concreteMap,
    normalMap: isGuard || isHeavy || isCommander ? textures.metalNormal : undefined,
    roughness: isGuard || isHeavy ? 0.48 : 0.82,
    metalness: isHeavy ? 0.65 : isGuard || isCommander ? 0.42 : 0.08,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.86,
    metalness: 0.08,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: isScientist ? 0xd9b399 : isHeavy ? 0xb48469 : 0xc99c80,
    roughness: 0.64,
    metalness: 0.04,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: isCivilian ? 0.15 : 1.35,
    roughness: 0.2,
    metalness: 0.25,
  });

  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.44,
    metalness: 0.72,
  });

  // Pelvis & Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.94, 0);
  group.add(torsoPivot);

  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(0.42 * bulk, 0.56, 0.26 * bulk),
    coatMat
  );
  chest.position.set(0, 0.3, 0);
  chest.userData.hitZone = 'body';
  torsoPivot.add(chest);
  hitMeshes.push(chest);

  // Role-distinctive chest / coat details
  if (isScientist) {
    // Lab coat skirt & glowing cyan ID badge
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.32, 0.25), coatMat);
    skirt.position.set(0, -0.08, 0);
    torsoPivot.add(skirt);
    const idBadge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), visorMat);
    idBadge.position.set(0.11, 0.38, 0.135);
    torsoPivot.add(idBadge);
  } else if (isGuard || isHeavy || isCommander) {
    // Tactical vest armor plate & chest status bar
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36 * bulk, 0.38, 0.29 * bulk),
      gearMat
    );
    plate.position.set(0, 0.34, 0.01);
    torsoPivot.add(plate);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.02), visorMat);
    emblem.position.set(0, 0.41, 0.16 * bulk);
    torsoPivot.add(emblem);
    if (isCommander) {
      // Tactical commander pauldrons & short shoulder cape
      [-1, 1].forEach((dir) => {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), visorMat);
        pauldron.position.set(dir * 0.27 * bulk, 0.54, 0);
        torsoPivot.add(pauldron);
      });
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.72, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.78 })
      );
      cape.position.set(0, 0.16, -0.17);
      cape.rotation.x = 0.08;
      torsoPivot.add(cape);
    }
  } else {
    // Civilian hoodie / collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 12), gearMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.58, 0);
    torsoPivot.add(collar);
  }

  // Head assembly
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0);
  torsoPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), skinMat);
  headMesh.userData.hitZone = 'head';
  headGroup.add(headMesh);
  hitMeshes.push(headMesh);

  if (isGuard || isHeavy || isCommander) {
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), gearMat);
    helmet.position.set(0, 0.07, -0.01);
    headGroup.add(helmet);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.05), visorMat);
    visor.position.set(0, 0.02, 0.11);
    headGroup.add(visor);
    eyeMeshes.push(visor);
  } else {
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.08, 0.23),
      new THREE.MeshStandardMaterial({ color: isScientist ? 0x94a3b8 : 0x27201c, roughness: 0.88 })
    );
    hair.position.set(0, 0.11, -0.01);
    headGroup.add(hair);
    if (isScientist) {
      const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.06, 0.04), visorMat);
      goggles.position.set(0, 0.02, 0.11);
      headGroup.add(goggles);
      eyeMeshes.push(goggles);
    } else {
      [-0.05, 0.05].forEach((ex) => {
        const eye = new THREE.Mesh(
          new THREE.BoxGeometry(0.035, 0.022, 0.02),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x94a3b8, emissiveIntensity: 0.2 })
        );
        eye.position.set(ex, 0.02, 0.112);
        headGroup.add(eye);
        eyeMeshes.push(eye);
      });
    }
  }

  // Articulated Arms
  ([-1, 1] as const).forEach((dir) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(dir * 0.26 * bulk, 0.52, 0);
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.11 * bulk, 0.28, 0.11 * bulk), coatMat);
    upperArm.position.set(0, -0.14, 0);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.095 * bulk, 0.26, 0.095 * bulk), coatMat);
    forearm.position.set(0, -0.13, 0);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), skinMat);
    hand.position.set(0, -0.27, 0);
    elbow.add(forearm, hand);

    // Armed humans carry a visible rifle + tactical flashlight glow in right hand
    if (dir === 1 && (isGuard || isHeavy || isCommander)) {
      const rifle = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.09, isHeavy ? 0.72 : 0.56),
        gearMat
      );
      rifle.position.set(0, -0.26, 0.24);
      const barrelGlow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.08), visorMat);
      barrelGlow.position.set(0, -0.25, isHeavy ? 0.58 : 0.48);
      elbow.add(rifle, barrelGlow);
    }

    shoulder.add(elbow);
    torsoPivot.add(shoulder);
    limbs.push(shoulder);
    armRigs.push({
      shoulder,
      elbow,
      phaseOffset: dir === -1 ? 0 : Math.PI,
      baseShoulderX: dir === 1 && (isGuard || isHeavy || isCommander) ? -0.95 : 0.08,
      baseElbowX: dir === 1 && (isGuard || isHeavy || isCommander) ? -0.45 : -0.25,
    });
  });

  // Articulated Legs
  ([-1, 1] as const).forEach((dir) => {
    const hip = new THREE.Group();
    hip.position.set(dir * 0.12 * bulk, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.14 * bulk, 0.44, 0.14 * bulk), pantsMat);
    thigh.position.set(0, -0.22, 0);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.12 * bulk, 0.42, 0.12 * bulk), pantsMat);
    shin.position.set(0, -0.21, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13 * bulk, 0.09, 0.22), gearMat);
    boot.position.set(0, -0.44, 0.04);
    knee.add(shin, boot);

    hip.add(knee);
    group.add(hip);
    limbs.push(hip);
    legRigs.push({
      hip,
      knee,
      phaseOffset: dir === -1 ? 0 : Math.PI,
      baseHipX: 0,
      baseKneeX: 0,
    });
  });

  const shadowPlane = makeShadowDisk(textures, 0.52 * bulk);
  group.add(shadowPlane);
  group.scale.setScalar(heightScale);

  const flashMaterials = [coatMat, pantsMat, visorMat];
  const flashBaseEmissives = flashMaterials.map((m) => ({
    hex: m.emissive.getHex(),
    intensity: m.emissiveIntensity,
  }));

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== shadowPlane) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    group,
    hitMeshes,
    limbs,
    legRigs,
    armRigs,
    tendrils: [],
    tentacleChains: [],
    torsoExclusionRadius: 0.42 * bulk,
    mandibleFlaps: [],
    destructibleArmor: [],
    torsoPulse: torsoPivot,
    headGroup,
    shadowPlane,
    flashMaterials,
    flashBaseEmissives,
    eyeMeshes,
  };
}

/**
 * Full-body Patient Zero model (for 3rd-person view & Three.js cutscenes).
 * Supports 'HUMAN' (Daniel Vance normal technician) or mutated carrier stages.
 */
export function buildPatientZeroThirdPersonModel(
  textures: ProceduralTextureSet,
  stage: 'HUMAN' | 'EARLY_MUTATION' | 'CARRIER' | 'APEX_HIVE' = 'CARRIER'
): THREE.Group {
  const group = new THREE.Group();
  const isHuman = stage === 'HUMAN';
  const isApex = stage === 'APEX_HIVE';

  const coatMat = new THREE.MeshStandardMaterial({
    color: isHuman ? 0x334155 : isApex ? 0x14080d : 0x1f1318,
    map: isHuman ? undefined : textures.infectedFleshMap,
    roughness: isHuman ? 0.8 : 0.44,
    metalness: isHuman ? 0.08 : 0.28,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isHuman ? 0x1e293b : 0x110a0f,
    roughness: 0.82,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isHuman ? 0x64748b : 0x9f1239,
    roughness: 0.38,
    metalness: 0.45,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: isHuman ? 0x38bdf8 : 0xf43f5e,
    emissive: isHuman ? 0x0ea5e9 : 0xf43f5e,
    emissiveIntensity: isHuman ? 0.45 : 2.1,
    roughness: 0.18,
    metalness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isHuman ? 0xc99c80 : 0x736c6b,
    roughness: 0.62,
  });

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.94, 0);
  group.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.26), coatMat);
  chest.position.set(0, 0.3, 0);
  torsoGroup.add(chest);

  if (!isHuman) {
    // Glowing dorsal spore spine nodes
    for (let i = 0; i < 3; i++) {
      const node = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), visorMat);
      node.rotation.x = -0.7;
      node.position.set(0, 0.18 + i * 0.14, -0.15);
      torsoGroup.add(node);
    }
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), skinMat);
  headGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.BoxGeometry(0.23, 0.08, 0.23),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 })
  );
  hair.position.set(0, 0.11, -0.01);
  headGroup.add(hair);

  [-0.05, 0.05].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.025, 0.03), visorMat);
    eye.position.set(ex, 0.02, 0.112);
    headGroup.add(eye);
  });

  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.27, 0.52, 0);
  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.27, 0.52, 0);

  ([
    { g: leftArmGroup, dir: -1 },
    { g: rightArmGroup, dir: 1 },
  ] as const).forEach(({ g, dir }) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.5, 0.11), coatMat);
    arm.position.set(0, -0.25, 0);
    g.add(arm);
    if (!isHuman && (dir === 1 || stage !== 'EARLY_MUTATION')) {
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.2, 5), visorMat);
        claw.rotation.x = Math.PI;
        claw.position.set(c * 0.028, -0.56, 0.02);
        g.add(claw);
      }
    }
    torsoGroup.add(g);
  });

  const leftLegGroup = new THREE.Group();
  leftLegGroup.position.set(-0.12, 0.92, 0);
  const rightLegGroup = new THREE.Group();
  rightLegGroup.position.set(0.12, 0.92, 0);
  [leftLegGroup, rightLegGroup].forEach((legGrp) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.14), pantsMat);
    leg.position.set(0, -0.43, 0);
    legGrp.add(leg);
    group.add(legGrp);
  });

  const weaponGroup = new THREE.Group();
  weaponGroup.visible = false;
  torsoGroup.add(weaponGroup);

  const shadow = makeShadowDisk(textures, 0.52);
  group.add(shadow);

  const rig: FullBodyCharacterRig = {
    headGroup,
    torsoGroup,
    leftArmGroup,
    rightArmGroup,
    leftLegGroup,
    rightLegGroup,
    weaponGroup,
    armorMat: coatMat,
    trimMat,
    visorMat,
    baseVisorHex: isHuman ? 0x38bdf8 : 0xf43f5e,
    stealthMaterials: [coatMat, pantsMat, trimMat],
  };
  group.userData.rig = rig;

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== shadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return group;
}
