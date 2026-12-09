import * as THREE from 'three';
import { EnemyModelRefs } from './models';
import { EnemyType } from './types';

export type NpcTransformationPhase = 'NONE' | 'INJECTING' | 'SEIZURE' | 'ERUPTING' | 'CONVERTED';
export type NpcTransformSource = 'interact' | 'combat';

export interface NpcMutationRig {
  rootGroup: THREE.Group;
  headVeinGroup: THREE.Group;
  veinMeshes: THREE.Mesh[];
  sporeNodes: THREE.Mesh[];
  clawMeshesL: THREE.Mesh[];
  clawMeshesR: THREE.Mesh[];
  veinMat: THREE.MeshStandardMaterial;
  sporeMat: THREE.MeshStandardMaterial;
  clawMat: THREE.MeshStandardMaterial;
  mistRing: THREE.Mesh;
  mistMat: THREE.MeshBasicMaterial;
  rifleMeshes: THREE.Object3D[];
}

export interface NpcTransformLifecycleRecord {
  enemyId: string;
  phase: Exclude<NpcTransformationPhase, 'NONE'>;
  source: NpcTransformSource;
  elapsed: number;
  duration: number;
  seizureCueFired: boolean;
  eruptCueFired: boolean;
  rig: NpcMutationRig;
  seed: number;
}

export interface NpcTransformStepResult {
  phaseChanged: boolean;
  newPhase: NpcTransformationPhase;
  completed: boolean;
}

export function isNpcTransformableHumanType(type: EnemyType): boolean {
  return (
    type === 'human_civilian' ||
    type === 'human_scientist' ||
    type === 'human_guard' ||
    type === 'human_heavy'
  );
}

export function getNpcRoleLabel(type: EnemyType): string {
  switch (type) {
    case 'human_civilian':
      return 'CIVILIAN';
    case 'human_scientist':
      return 'SCIENTIST';
    case 'human_guard':
      return 'GUARD';
    case 'human_heavy':
      return 'HEAVY GUARD';
    case 'human_commander':
      return 'COMMANDER';
    default:
      return 'HOST';
  }
}

/**
 * Attaches procedural 3D mutation veins, erupting spore sacs, razor hand claws,
 * and a ground bio-mist aura onto a human NPC's articulated skeleton.
 */
export function attachNpcMutationRig(refs: EnemyModelRefs): NpcMutationRig {
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0x9f1239,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.15,
    roughness: 0.34,
    metalness: 0.12,
  });

  const sporeMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    emissive: 0xe11d48,
    emissiveIntensity: 0.2,
    roughness: 0.28,
    metalness: 0.08,
  });

  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x1f0a10,
    emissive: 0x9f1239,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.42,
  });

  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const veinMeshes: THREE.Mesh[] = [];
  const sporeNodes: THREE.Mesh[] = [];
  const clawMeshesL: THREE.Mesh[] = [];
  const clawMeshesR: THREE.Mesh[] = [];
  const rifleMeshes: THREE.Object3D[] = [];

  const rootGroup = new THREE.Group();
  const torsoHost = refs.torsoPulse ?? refs.group;
  torsoHost.add(rootGroup);

  // Chest & spine fungal veins
  const chestVeinDefs: Array<{ pos: [number, number, number]; rot: [number, number, number]; len: number }> = [
    { pos: [-0.07, 0.34, 0.14], rot: [0.08, 0, 0.34], len: 0.38 },
    { pos: [0.08, 0.32, 0.14], rot: [0.08, 0, -0.32], len: 0.38 },
    { pos: [0.0, 0.28, -0.14], rot: [-0.06, 0, 0.08], len: 0.44 },
    { pos: [-0.14, 0.46, 0.02], rot: [0.22, 0, 1.05], len: 0.24 },
    { pos: [0.14, 0.46, 0.02], rot: [0.22, 0, -1.05], len: 0.24 },
  ];
  for (const def of chestVeinDefs) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.015, def.len, 6), veinMat);
    m.position.set(...def.pos);
    m.rotation.set(...def.rot);
    m.scale.setScalar(0.01);
    rootGroup.add(m);
    veinMeshes.push(m);
  }

  // Erupting bio-spore sacs across chest, shoulders & upper back
  const sporePositions: Array<[number, number, number, number]> = [
    [-0.17, 0.54, 0.06, 0.068],
    [0.18, 0.56, -0.05, 0.074],
    [-0.08, 0.42, -0.14, 0.062],
    [0.09, 0.24, 0.14, 0.055],
    [0.0, 0.58, 0.1, 0.052],
  ];
  for (const [sx, sy, sz, rad] of sporePositions) {
    const spore = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), sporeMat);
    spore.position.set(sx, sy, sz);
    spore.scale.setScalar(0.01);
    rootGroup.add(spore);
    sporeNodes.push(spore);
  }

  // Cranial infection veins on head
  const headVeinGroup = new THREE.Group();
  const headHost = refs.headGroup ?? rootGroup;
  headHost.add(headVeinGroup);
  [-1, 1].forEach((side) => {
    const neckVein = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.18, 5), veinMat);
    neckVein.position.set(side * 0.075, -0.06, 0.075);
    neckVein.rotation.set(0.18, 0, side * -0.28);
    neckVein.scale.setScalar(0.01);
    headVeinGroup.add(neckVein);
    veinMeshes.push(neckVein);
  });

  // Forearm veins + mutated bone claws at each elbow/hand rig
  refs.armRigs.forEach((arm, armIdx) => {
    const side = armIdx === 0 ? -1 : 1;
    const armVein = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.24, 5), veinMat);
    armVein.position.set(side * 0.032, -0.15, 0.032);
    armVein.scale.setScalar(0.01);
    arm.elbow.add(armVein);
    veinMeshes.push(armVein);

    // Track long objects (guard rifles) so we can retract/corrupt them cleanly if present
    for (const child of arm.elbow.children) {
      if (child instanceof THREE.Mesh && child.position.z > 0.18) {
        rifleMeshes.push(child);
      }
    }

    const clawArr = armIdx === 0 ? clawMeshesL : clawMeshesR;
    for (let f = 0; f < 3; f++) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.21, 5), clawMat);
      talon.position.set((f - 1) * 0.028, -0.34, 0.045);
      talon.rotation.x = Math.PI * 0.84;
      talon.rotation.z = side * -0.12 + (f - 1) * 0.08;
      talon.scale.set(0.01, 0.01, 0.01);
      arm.elbow.add(talon);
      clawArr.push(talon);
    }
  });

  // Transient crimson ground mist aura
  const mistRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.92, 24), mistMat);
  mistRing.rotation.x = -Math.PI / 2;
  mistRing.position.set(0, 0.06, 0);
  refs.group.add(mistRing);

  return {
    rootGroup,
    headVeinGroup,
    veinMeshes,
    sporeNodes,
    clawMeshesL,
    clawMeshesR,
    veinMat,
    sporeMat,
    clawMat,
    mistRing,
    mistMat,
    rifleMeshes,
  };
}

/**
 * Steps the 3-stage skeletal convulsion & mutation rig growth animation.
 * Stages: INJECTING (0..0.28) -> SEIZURE (0.28..0.72) -> ERUPTING (0.72..1.0).
 */
export function stepNpcMutationAnimation(
  refs: EnemyModelRefs,
  record: NpcTransformLifecycleRecord,
  time: number,
  dt: number
): NpcTransformStepResult {
  record.elapsed += dt;
  const p = THREE.MathUtils.clamp(record.elapsed / Math.max(0.1, record.duration), 0, 1);
  const prevPhase = record.phase;

  let nextPhase: NpcTransformationPhase = 'INJECTING';
  if (p >= 1.0) nextPhase = 'CONVERTED';
  else if (p >= 0.72) nextPhase = 'ERUPTING';
  else if (p >= 0.28) nextPhase = 'SEIZURE';

  record.phase = nextPhase === 'CONVERTED' ? 'CONVERTED' : nextPhase;
  const rig = record.rig;
  const phaseSeed = record.seed;

  // Compute stage envelopes
  const injectT = THREE.MathUtils.clamp(p / 0.28, 0, 1);
  const seizureT = THREE.MathUtils.clamp((p - 0.28) / 0.44, 0, 1);
  const eruptT = THREE.MathUtils.clamp((p - 0.72) / 0.28, 0, 1);

  const seizureIntensity =
    nextPhase === 'SEIZURE'
      ? Math.sin(seizureT * Math.PI) * 0.9 + 0.35
      : nextPhase === 'INJECTING'
        ? injectT * 0.35
        : (1 - eruptT) * 0.5;

  // 1. Torso hunch -> violent arch/twisting -> predator stance
  if (refs.torsoPulse) {
    const convulsePitch =
      nextPhase === 'INJECTING'
        ? 0.46 * injectT + Math.sin(time * 24 + phaseSeed) * 0.08
        : nextPhase === 'SEIZURE'
          ? 0.14 + Math.sin(time * 28 + phaseSeed) * 0.34 * seizureIntensity
          : THREE.MathUtils.lerp(-0.18, 0.26, eruptT);
    const convulseRoll =
      Math.sin(time * 19 + phaseSeed * 1.7) * 0.22 * seizureIntensity +
      Math.cos(time * 33) * 0.09 * seizureIntensity;
    const convulseYaw = Math.sin(time * 15 + phaseSeed) * 0.24 * seizureIntensity;

    refs.torsoPulse.rotation.x = THREE.MathUtils.damp(refs.torsoPulse.rotation.x, convulsePitch, 18, dt);
    refs.torsoPulse.rotation.z = THREE.MathUtils.damp(refs.torsoPulse.rotation.z, convulseRoll, 18, dt);
    refs.torsoPulse.rotation.y = THREE.MathUtils.damp(refs.torsoPulse.rotation.y, convulseYaw, 18, dt);

    const pulseScale = 1 + Math.sin(time * 22 + phaseSeed) * 0.06 * (0.4 + seizureIntensity);
    refs.torsoPulse.scale.set(pulseScale, 1 - seizureT * 0.04, pulseScale);
  }

  // 2. Head thrash & neck snap
  if (refs.headGroup) {
    const headPitch =
      nextPhase === 'INJECTING'
        ? -0.35 * injectT
        : nextPhase === 'SEIZURE'
          ? Math.sin(time * 31 + phaseSeed) * 0.48
          : THREE.MathUtils.lerp(-0.45, 0.16, eruptT);
    const headYaw = Math.cos(time * 23 + phaseSeed * 2.1) * 0.52 * seizureIntensity;
    const headRoll = Math.sin(time * 27 + phaseSeed) * 0.38 * seizureIntensity;
    refs.headGroup.rotation.x = THREE.MathUtils.damp(refs.headGroup.rotation.x, headPitch, 20, dt);
    refs.headGroup.rotation.y = THREE.MathUtils.damp(refs.headGroup.rotation.y, headYaw, 20, dt);
    refs.headGroup.rotation.z = THREE.MathUtils.damp(refs.headGroup.rotation.z, headRoll, 20, dt);
  }

  // 3. Arms: clutch chest on injection -> flail during seizure -> throw wide & claw ready
  refs.armRigs.forEach((arm, idx) => {
    const side = idx === 0 ? -1 : 1;
    let targetShoulderX = -0.35;
    let targetShoulderZ = side * 0.15;
    let targetElbowX = -0.7;

    if (nextPhase === 'INJECTING') {
      targetShoulderX = -0.88 * injectT + Math.sin(time * 26 + idx) * 0.12;
      targetShoulderZ = side * (-0.28 * injectT);
      targetElbowX = -1.25 * injectT;
    } else if (nextPhase === 'SEIZURE') {
      targetShoulderX = -0.55 + Math.sin(time * 30 + idx * 2.1 + phaseSeed) * 0.65;
      targetShoulderZ = side * (0.42 + Math.cos(time * 24 + idx) * 0.38);
      targetElbowX = -0.65 + Math.sin(time * 34 + idx) * 0.48;
    } else {
      // ERUPTING: fling arms out and snap into feral claw lunge pose
      const snap = Math.sin(eruptT * Math.PI);
      targetShoulderX = THREE.MathUtils.lerp(-0.95, -0.72, eruptT) - snap * 0.32;
      targetShoulderZ = side * (0.34 + snap * 0.45);
      targetElbowX = THREE.MathUtils.lerp(-0.45, -0.82, eruptT);
    }

    arm.shoulder.rotation.x = THREE.MathUtils.damp(arm.shoulder.rotation.x, targetShoulderX, 18, dt);
    arm.shoulder.rotation.z = THREE.MathUtils.damp(arm.shoulder.rotation.z, targetShoulderZ, 18, dt);
    arm.elbow.rotation.x = THREE.MathUtils.damp(arm.elbow.rotation.x, targetElbowX, 18, dt);
  });

  // 4. Legs: buckle under spasms then spring upright
  refs.legRigs.forEach((leg, idx) => {
    const side = idx === 0 ? -1 : 1;
    const buckle =
      nextPhase === 'ERUPTING'
        ? (1 - eruptT) * 0.45 + 0.12
        : 0.25 + seizureIntensity * 0.38;
    const spasmJitter = Math.sin(time * 26 + idx * 1.9) * 0.18 * seizureIntensity;
    leg.hip.rotation.x = THREE.MathUtils.damp(leg.hip.rotation.x, -buckle + spasmJitter, 16, dt);
    leg.knee.rotation.x = THREE.MathUtils.damp(leg.knee.rotation.x, buckle * 1.55, 16, dt);
    leg.hip.rotation.z = THREE.MathUtils.damp(leg.hip.rotation.z, side * 0.08 * seizureIntensity, 14, dt);
  });

  // 5. Sprouting Veins, Spore Sacs, and Razor Bone Claws
  const veinGrowth = THREE.MathUtils.clamp(p / 0.68, 0.04, 1);
  rig.veinMeshes.forEach((v, idx) => {
    const pulse = 1 + Math.sin(time * 16 + idx * 0.8) * 0.14 * veinGrowth;
    v.scale.set(veinGrowth * pulse, veinGrowth, veinGrowth * pulse);
  });
  rig.veinMat.emissiveIntensity = 0.25 + p * 2.55 + Math.sin(time * 20) * 0.35 * seizureIntensity;

  const sporeGrowth = THREE.MathUtils.clamp((p - 0.15) / 0.62, 0.02, 1.15);
  rig.sporeNodes.forEach((s, idx) => {
    const throb = 1 + Math.sin(time * 14 + idx * 1.3) * 0.18;
    s.scale.setScalar(sporeGrowth * throb);
  });
  rig.sporeMat.emissiveIntensity = 0.2 + p * 2.2;

  const clawGrowth = nextPhase === 'ERUPTING' || nextPhase === 'CONVERTED'
    ? THREE.MathUtils.clamp(0.12 + eruptT * 0.92, 0.05, 1.04)
    : THREE.MathUtils.clamp(seizureT * 0.18, 0.02, 0.18);
  for (const claw of [...rig.clawMeshesL, ...rig.clawMeshesR]) {
    claw.scale.set(clawGrowth, clawGrowth, clawGrowth);
  }

  // Hide carried human rifle as hands mutate into talons during eruption
  if (rig.rifleMeshes.length > 0 && p >= 0.65) {
    const fadeScale = Math.max(0.01, 1 - (p - 0.65) / 0.22);
    for (const r of rig.rifleMeshes) {
      if (fadeScale <= 0.04) {
        r.visible = false;
      } else {
        r.scale.setScalar(fadeScale);
      }
    }
  }

  // 6. Eye/Visor infection surge (flickers during seizure -> locks crimson)
  if (refs.eyeMeshes) {
    const eyeFlicker =
      nextPhase === 'SEIZURE'
        ? Math.sin(time * 36 + phaseSeed) > 0
          ? 2.8
          : 0.4
        : 0.6 + p * 2.3;
    for (const eye of refs.eyeMeshes) {
      const m = eye.material as THREE.MeshStandardMaterial;
      m.color.setHex(0xf43f5e);
      m.emissive.setHex(0xe11d48);
      m.emissiveIntensity = eyeFlicker;
    }
  }

  // 7. Coat / Skin necrotic flesh tint shift
  if (refs.flashMaterials) {
    refs.flashMaterials.forEach((mat, idx) => {
      if (idx < 2) {
        mat.emissive.setHex(0x881337);
        mat.emissiveIntensity = 0.08 + p * 0.52;
      }
    });
  }

  // 8. Ground spore mist aura expansion
  const ringScale = 0.65 + p * 2.15;
  rig.mistRing.scale.setScalar(ringScale);
  rig.mistRing.rotation.z += dt * (2.5 + p * 4.5);
  rig.mistMat.opacity = nextPhase === 'ERUPTING' ? Math.max(0, 0.72 * (1 - eruptT)) : 0.72;

  return {
    phaseChanged: nextPhase !== prevPhase,
    newPhase: nextPhase,
    completed: p >= 1.0,
  };
}

/**
 * Finalizes visual state after the NPC transforms into a converted Infected Ally.
 */
export function applyPostConversionAllyAppearance(
  refs: EnemyModelRefs,
  rig: NpcMutationRig,
  time: number
): void {
  rig.mistRing.visible = false;
  for (const r of rig.rifleMeshes) {
    r.visible = false;
  }

  const pulse = 1 + Math.sin(time * 4.2) * 0.08;
  for (const v of rig.veinMeshes) {
    v.scale.setScalar(1.0);
  }
  rig.veinMat.emissiveIntensity = 1.65 * pulse;

  for (const s of rig.sporeNodes) {
    s.scale.setScalar(0.88 * pulse);
  }
  rig.sporeMat.emissiveIntensity = 1.45 * pulse;

  for (const c of [...rig.clawMeshesL, ...rig.clawMeshesR]) {
    c.scale.set(1.0, 1.0, 1.0);
  }

  if (refs.torsoPulse) {
    refs.torsoPulse.rotation.set(0.14, 0, 0);
    refs.torsoPulse.scale.set(1, 1, 1);
  }
  if (refs.headGroup) {
    refs.headGroup.rotation.set(0, 0, 0);
  }

  refs.eyeMeshes?.forEach((eye) => {
    const m = eye.material as THREE.MeshStandardMaterial;
    m.color.setHex(0xf43f5e);
    m.emissive.setHex(0xe11d48);
    m.emissiveIntensity = 2.5;
  });

  refs.flashMaterials?.forEach((mat, idx) => {
    if (idx < 2) {
      mat.emissive.setHex(0x881337);
      mat.emissiveIntensity = 0.52;
    }
  });
}
