import * as THREE from 'three';
import { FirstPersonRigRefs, FullBodyCharacterRig } from './models';

// Zero-GC scratch colors for smooth visor/cuff bio-pulse blending
const _baseColor = new THREE.Color();
const _healEmerald = new THREE.Color(0x10b981);

export interface PlayerActionAnimState {
  idleSeconds: number;
  inspectTimer: number;
  inspectDuration: number;
  switchTimer: number;
  switchDuration: number;
  pendingSlot: 0 | 1 | null;
  switchSwapped: boolean;
  healTimer: number;
  healDuration: number;
  reloadTimer: number;
  reloadDuration: number;
  meleeTimer: number;
  meleeDuration: number;
  abilityTimer: number;
  abilityDuration: number;
  interactTimer: number;
  interactDuration: number;
  landDip: number;
  landVel: number;
  strafeTilt: number;
  walkPhase: number;
}

export interface FullBodyPoseState {
  crouchBlend: number;
  crawlBlend: number;
  airBlend: number;
  sprintBlend: number;
  landCompression: number;
  landVel: number;
}

export function createPlayerActionAnimState(): PlayerActionAnimState {
  return {
    idleSeconds: 0,
    inspectTimer: 0,
    inspectDuration: 2.8,
    switchTimer: 0,
    switchDuration: 0.44,
    pendingSlot: null,
    switchSwapped: false,
    healTimer: 0,
    healDuration: 0.88,
    reloadTimer: 0,
    reloadDuration: 1.6,
    meleeTimer: 0,
    meleeDuration: 0.42,
    abilityTimer: 0,
    abilityDuration: 0.52,
    interactTimer: 0,
    interactDuration: 0.36,
    landDip: 0,
    landVel: 0,
    strafeTilt: 0,
    walkPhase: 0,
  };
}

export function createFullBodyPoseState(): FullBodyPoseState {
  return {
    crouchBlend: 0,
    crawlBlend: 0,
    airBlend: 0,
    sprintBlend: 0,
    landCompression: 0,
    landVel: 0,
  };
}

export function triggerLandingSpring(
  anim: PlayerActionAnimState,
  bodyPose: FullBodyPoseState,
  impactSpeed: number
): void {
  const normalized = THREE.MathUtils.clamp((impactSpeed - 3.5) / 11.0, 0.25, 1.0);
  anim.landVel = Math.max(anim.landVel, normalized * 1.45);
  bodyPose.landVel = Math.max(bodyPose.landVel, normalized * 1.65);
}

function smoothWindow(p: number, start: number, end: number): number {
  if (p <= start || p >= end) return 0;
  const mid = (start + end) * 0.5;
  if (p < mid) {
    const t = (p - start) / Math.max(0.0001, mid - start);
    return t * t * (3 - 2 * t);
  }
  const t = (end - p) / Math.max(0.0001, end - mid);
  return t * t * (3 - 2 * t);
}

export function updateFirstPersonRigKinematics(
  rig: FirstPersonRigRefs,
  anim: PlayerActionAnimState,
  params: {
    dt: number;
    elapsed: number;
    horizSpeed: number;
    strafeRightSpeed: number;
    verticalVel: number;
    grounded: boolean;
    isSprinting: boolean;
    isCrouching: boolean;
    isCrawling: boolean;
    isAds: boolean;
    isReloading: boolean;
    recoilOffset: number;
    knockdownTimer: number;
    lowHpRatio: number;
    reducedMotion: boolean;
    isPhantomCloaked: boolean;
  }
): void {
  const {
    dt,
    elapsed,
    horizSpeed,
    strafeRightSpeed,
    verticalVel,
    grounded,
    isSprinting,
    isCrouching,
    isCrawling,
    isAds,
    isReloading,
    recoilOffset,
    knockdownTimer,
    lowHpRatio,
    reducedMotion,
    isPhantomCloaked,
  } = params;

  const piv = rig.weaponPivot;

  // Second-order landing spring update
  const springForce = -115 * anim.landDip - 15 * anim.landVel;
  anim.landVel += springForce * dt;
  anim.landDip = THREE.MathUtils.clamp(anim.landDip + anim.landVel * dt, -0.04, 0.14);

  // Smooth lateral strafe tilt
  const targetStrafe = reducedMotion ? 0 : THREE.MathUtils.clamp(-strafeRightSpeed * 0.011, -0.07, 0.07);
  anim.strafeTilt = THREE.MathUtils.damp(anim.strafeTilt, targetStrafe, 11, dt);

  // 1. Living Idle Breathing & Micro Weight Shift
  const injuredMult = lowHpRatio < 0.42 ? 1.85 : 1.0;
  const breathRate = 2.05 * injuredMult;
  const breathY = Math.sin(elapsed * breathRate) * (0.0042 * injuredMult);
  const idleDriftX = Math.cos(elapsed * 0.88) * 0.0032;
  const idleDriftRoll = Math.sin(elapsed * 0.65) * 0.011;

  // 2. Tactical Weighty Stride Figure-8 & Injured Limp
  const speedNorm = THREE.MathUtils.clamp(horizSpeed / 6.2, 0, 1.35);
  const motionScale = reducedMotion ? 0.22 : 1.0;
  const groundedWeight = grounded ? 1.0 : 0.12;
  const adsDamp = isAds ? 0.24 : 1.0;
  const p = anim.walkPhase;

  const swayX = Math.cos(p) * 0.021 * speedNorm * groundedWeight * adsDamp * motionScale;
  const swayY = Math.abs(Math.sin(p)) * 0.024 * speedNorm * groundedWeight * adsDamp * motionScale;
  // Asymmetric limp drop on alternate strides when wounded
  const limpDrop =
    lowHpRatio < 0.42 && grounded && horizSpeed > 0.6
      ? Math.max(0, Math.sin(p)) * 0.022 * motionScale
      : 0;
  const strideRoll = Math.sin(p) * 0.032 * speedNorm * groundedWeight * adsDamp * motionScale;
  const strideYaw = Math.cos(p) * 0.022 * speedNorm * groundedWeight * adsDamp * motionScale;

  // Crawl alternating arm push
  const crawlMoveWeight = isCrawling ? THREE.MathUtils.clamp(horizSpeed / 2.2, 0, 1) : 0;
  const crawlSlideZ = Math.sin(p * 1.15) * 0.026 * crawlMoveWeight;
  const crawlRoll = isCrawling ? 0.34 + Math.cos(p * 1.15) * 0.07 * crawlMoveWeight : 0;

  // 3. Base ADS / Hip / Crouch / Sprint Positions
  let targetX = isAds && !isReloading ? 0.0 : 0.2;
  let targetY = isAds && !isReloading ? -0.155 : -0.22;
  let targetZ = isAds && !isReloading ? -0.24 : -0.28;
  let targetRotX = recoilOffset * 1.45;
  let targetRotY = 0;
  let targetRotZ = anim.strafeTilt + idleDriftRoll + strideRoll + crawlRoll;

  if (isCrouching && !isCrawling && !isAds) {
    targetX -= 0.015;
    targetY -= 0.018;
    targetZ += 0.012;
    targetRotZ += 0.06;
  }
  if (isCrawling) {
    targetY -= 0.042;
    targetZ += crawlSlideZ;
  }

  // Tactical Sprint Cant (tucks rifle cleanly across chest while pumping with stride)
  if (isSprinting && !isAds && !isReloading && horizSpeed > 1.8) {
    const sprintPump = Math.sin(p * 2) * 0.018 * motionScale;
    targetX -= 0.055;
    targetY -= 0.035 - sprintPump;
    targetZ += 0.025;
    targetRotX -= 0.14 + Math.cos(p) * 0.045 * motionScale;
    targetRotY += 0.42 + Math.sin(p) * 0.06 * motionScale;
    targetRotZ += 0.22;
  }

  // Airborne lift & landing spring dip
  const airPitch = !grounded ? THREE.MathUtils.clamp(-verticalVel * 0.016, -0.1, 0.12) : 0;
  targetY -= anim.landDip * 0.72;
  targetRotX += airPitch - anim.landDip * 1.45;

  // 4. Two-Phase Holster -> Swap -> Draw Weapon Switch
  let switchSpeed = 16;
  if (anim.switchTimer > 0) {
    const sp = 1 - anim.switchTimer / anim.switchDuration;
    if (sp < 0.45) {
      // Phase 1: Holster downward smoothly
      const h = sp / 0.45;
      const easeH = h * h;
      targetY -= easeH * 0.34;
      targetRotX -= easeH * 0.85;
      targetRotZ -= easeH * 0.28;
    } else {
      // Phase 2: Draw upward with crisp mechanical settle overshoot
      const d = (sp - 0.45) / 0.55;
      const invD = 1 - d;
      const overshoot = Math.sin(d * Math.PI) * 0.04;
      targetY -= invD * invD * 0.32 - overshoot * 0.25;
      targetRotX += invD * 0.45 - overshoot;
      targetRotY -= invD * 0.24;
      targetRotZ += invD * 0.18;
    }
    switchSpeed = 26;
  }

  // 5. Multi-Stage Tactical Reload (Cant -> Drop Mag -> Slap Fresh Mag -> Rack Bolt)
  let magOffsetY = -0.1;
  let magOffsetZ = 0;
  let magRotX = 0;
  let leftArmPosX = 0;
  let leftArmPosY = 0;
  let leftArmPosZ = -0.12;
  let leftArmRotX = 0;
  let leftArmRotY = 0;
  let leftArmRotZ = 0;
  let rightArmPosX = 0;
  let rightArmPosY = 0;
  let rightArmRotX = 0;
  let rightArmRotZ = 0;
  let wpnLocalRotY = 0;
  let wpnLocalRotZ = 0;
  let wpnLocalPosZ = -0.24;

  if (isReloading && anim.reloadDuration > 0.01) {
    const rp = 1 - anim.reloadTimer / anim.reloadDuration;
    const cantWeight = smoothWindow(rp, 0.0, 0.96);
    targetY -= cantWeight * 0.095;
    targetX -= cantWeight * 0.03;
    targetRotX += cantWeight * 0.18;
    targetRotY += cantWeight * 0.28;
    targetRotZ -= cantWeight * 0.36;

    // Magazine drop (0.18..0.52) -> mag insert slap (0.52..0.76)
    if (rp >= 0.16 && rp < 0.55) {
      const dropT = Math.min(1, (rp - 0.16) / 0.22);
      magOffsetY = -0.1 - dropT * 0.24;
      magOffsetZ = -dropT * 0.05;
      magRotX = dropT * 0.35;
      leftArmPosY = -dropT * 0.16;
      leftArmPosZ = -0.05 + dropT * 0.04;
      leftArmRotX = -dropT * 0.45;
    } else if (rp >= 0.55 && rp < 0.82) {
      const insT = (rp - 0.55) / 0.27;
      const slapBump = insT > 0.72 ? Math.sin(((insT - 0.72) / 0.28) * Math.PI) * 0.025 : 0;
      magOffsetY = -0.34 + insT * 0.24;
      magOffsetZ = -0.05 * (1 - insT);
      magRotX = 0.35 * (1 - insT);
      targetY += slapBump;
      targetRotX += slapBump * 1.8;
      leftArmPosY = -0.16 * (1 - insT);
      leftArmRotX = -0.45 * (1 - insT);
    } else if (rp >= 0.82) {
      // Bolt rack settle
      const rack = smoothWindow(rp, 0.82, 0.98);
      wpnLocalPosZ = -0.24 + rack * 0.035;
      targetRotX -= rack * 0.08;
      leftArmPosZ = -0.12 - rack * 0.06;
    }
  }

  // 6. Healing Syringe Injection & Bio-Emerald Pulse
  let emeraldBlend = 0;
  if (anim.healTimer > 0) {
    const hp = 1 - anim.healTimer / anim.healDuration;
    const hideGun = smoothWindow(hp, 0.0, 0.96);
    // Tuck primary weapon down & right cleanly out of center line
    targetX += hideGun * 0.12;
    targetY -= hideGun * 0.24;
    targetRotX -= hideGun * 0.52;
    targetRotZ -= hideGun * 0.32;
    rightArmPosY -= hideGun * 0.08;

    // Reveal bio-med injector & swing left arm up toward chest/collar
    const raise = smoothWindow(hp, 0.04, 0.88);
    const plunge = smoothWindow(hp, 0.34, 0.62);
    rig.syringeGroup.visible = hp > 0.05 && hp < 0.88;
    rig.syringePlunger.position.y = 0.072 - plunge * 0.034;

    leftArmPosX = raise * 0.16 - plunge * 0.04;
    leftArmPosY = raise * 0.15 - plunge * 0.07;
    leftArmPosZ = -0.1 + raise * 0.09 - plunge * 0.05;
    leftArmRotX = raise * 0.45 + plunge * 0.36;
    leftArmRotY = -raise * 0.48;
    leftArmRotZ = -raise * 0.52;

    emeraldBlend = smoothWindow(hp, 0.3, 0.85);
    rig.syringeGlowMat.emissiveIntensity = 1.8 + emeraldBlend * 3.8;
  } else {
    rig.syringeGroup.visible = false;
  }

  // 7. Multi-Stage Melee Bash (Windup -> Cross-Body Slash -> Follow-Through)
  if (anim.meleeTimer > 0) {
    const mp = 1 - anim.meleeTimer / anim.meleeDuration;
    if (mp < 0.26) {
      const w = mp / 0.26;
      targetX += w * 0.09;
      targetZ += w * 0.08;
      targetRotY -= w * 0.28;
      targetRotZ -= w * 0.22;
    } else if (mp < 0.58) {
      const s = (mp - 0.26) / 0.32;
      const snap = Math.sin(s * Math.PI * 0.5);
      targetX -= snap * 0.18;
      targetY -= snap * 0.05;
      targetZ -= snap * 0.34;
      targetRotX -= snap * 0.24;
      targetRotY += snap * 0.88;
      targetRotZ += snap * 0.48;
    } else {
      const r = 1 - (mp - 0.58) / 0.42;
      targetX -= r * 0.12;
      targetZ -= r * 0.18;
      targetRotY += r * 0.55;
      targetRotZ += r * 0.28;
    }
    switchSpeed = 24;
  }

  // 8. Tactical Weapon Inspection (Auto-Idle or Manual [Y])
  if (anim.inspectTimer > 0 && anim.healTimer <= 0 && anim.meleeTimer <= 0 && !isReloading) {
    const ip = 1 - anim.inspectTimer / anim.inspectDuration;
    const raise = smoothWindow(ip, 0.0, 1.0);
    const tiltLeft = smoothWindow(ip, 0.12, 0.56);
    const tiltRight = smoothWindow(ip, 0.5, 0.9);
    targetX -= raise * 0.075;
    targetY += raise * 0.045;
    targetZ -= raise * 0.03;
    targetRotX += raise * 0.16 + tiltRight * 0.1;
    targetRotY += raise * 0.72 - tiltRight * 0.35;
    targetRotZ -= tiltLeft * 0.44 - tiltRight * 0.26;
    wpnLocalRotY += tiltLeft * 0.18 - tiltRight * 0.14;
    wpnLocalRotZ -= tiltLeft * 0.22;
    leftArmPosX -= raise * 0.06;
    leftArmPosY -= raise * 0.05;
    leftArmPosZ -= raise * 0.06;
    leftArmRotZ += raise * 0.22;
  }

  // 9. Interact Reach, Ability & Knockdown
  const interactReach =
    anim.interactTimer > 0 ? Math.sin((anim.interactTimer / anim.interactDuration) * Math.PI) : 0;
  const abilityLift =
    anim.abilityTimer > 0 ? Math.sin((anim.abilityTimer / anim.abilityDuration) * Math.PI) : 0;
  const kdDip = knockdownTimer > 0 ? Math.sin((knockdownTimer / 0.72) * Math.PI) * 0.26 : 0;

  if (anim.interactTimer > 0) {
    leftArmPosZ -= interactReach * 0.18;
    leftArmPosY += interactReach * 0.06;
    leftArmRotX += interactReach * 0.35;
  }

  targetZ += recoilOffset - interactReach * 0.11;
  targetY -= kdDip;
  targetRotX += abilityLift * 0.28 - interactReach * 0.2 - kdDip * 1.2;

  // Apply smooth exponential damping (zero snap!)
  const posRate = Math.max(12, switchSpeed);
  piv.position.x = THREE.MathUtils.damp(piv.position.x, targetX + idleDriftX + swayX, posRate, dt);
  piv.position.y = THREE.MathUtils.damp(
    piv.position.y,
    targetY + breathY - swayY - limpDrop,
    posRate,
    dt
  );
  piv.position.z = THREE.MathUtils.damp(piv.position.z, targetZ, posRate, dt);

  piv.rotation.x = THREE.MathUtils.damp(piv.rotation.x, targetRotX, posRate, dt);
  piv.rotation.y = THREE.MathUtils.damp(piv.rotation.y, targetRotY + strideYaw, posRate, dt);
  piv.rotation.z = THREE.MathUtils.damp(piv.rotation.z, targetRotZ, posRate, dt);

  rig.weaponGroup.position.z = THREE.MathUtils.damp(rig.weaponGroup.position.z, wpnLocalPosZ, 18, dt);
  rig.weaponGroup.rotation.y = THREE.MathUtils.damp(rig.weaponGroup.rotation.y, wpnLocalRotY, 12, dt);
  rig.weaponGroup.rotation.z = THREE.MathUtils.damp(rig.weaponGroup.rotation.z, wpnLocalRotZ, 12, dt);

  rig.magazine.position.y = THREE.MathUtils.damp(rig.magazine.position.y, magOffsetY, 20, dt);
  rig.magazine.position.z = THREE.MathUtils.damp(rig.magazine.position.z, magOffsetZ, 20, dt);
  rig.magazine.rotation.x = THREE.MathUtils.damp(rig.magazine.rotation.x, magRotX, 20, dt);

  rig.leftArm.position.x = THREE.MathUtils.damp(rig.leftArm.position.x, leftArmPosX, 16, dt);
  rig.leftArm.position.y = THREE.MathUtils.damp(rig.leftArm.position.y, leftArmPosY, 16, dt);
  rig.leftArm.position.z = THREE.MathUtils.damp(rig.leftArm.position.z, leftArmPosZ, 16, dt);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, leftArmRotX, 16, dt);
  rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, leftArmRotY, 16, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, leftArmRotZ, 16, dt);

  rig.rightArm.position.x = THREE.MathUtils.damp(rig.rightArm.position.x, rightArmPosX, 16, dt);
  rig.rightArm.position.y = THREE.MathUtils.damp(rig.rightArm.position.y, rightArmPosY, 16, dt);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rightArmRotX, 16, dt);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rightArmRotZ, 16, dt);

  // Accent / wrist screen bio-emerald pulse during healing + Phantom shimmer
  if (rig.accentMat) {
    if (emeraldBlend > 0.02) {
      _baseColor.setHex(rig.baseAccentHex).lerp(_healEmerald, emeraldBlend);
      rig.accentMat.emissive.copy(_baseColor);
      rig.accentMat.emissiveIntensity = THREE.MathUtils.lerp(
        rig.baseAccentIntensity,
        2.9,
        emeraldBlend
      );
    } else if (isPhantomCloaked) {
      rig.accentMat.emissive.setHex(rig.baseAccentHex);
      rig.accentMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 16) * 0.6;
    } else {
      rig.accentMat.emissive.setHex(rig.baseAccentHex);
      rig.accentMat.emissiveIntensity = rig.baseAccentIntensity;
    }
  }
}

export function updateFullBodyKinematics(
  group: THREE.Group,
  pose: FullBodyPoseState,
  params: {
    dt: number;
    elapsed: number;
    pos: THREE.Vector3;
    yaw: number;
    pitch: number;
    walkPhase: number;
    horizSpeed: number;
    strafeRightSpeed?: number;
    grounded?: boolean;
    isSprinting?: boolean;
    isCrouching: boolean;
    isCrawling: boolean;
    stealthActive?: boolean;
    actions?: PlayerActionAnimState;
    isReloading?: boolean;
  }
): void {
  const rig = group.userData.rig as FullBodyCharacterRig | undefined;
  if (!rig) return;

  const {
    dt,
    elapsed,
    pos,
    yaw,
    pitch,
    walkPhase,
    horizSpeed,
    strafeRightSpeed = 0,
    grounded = true,
    isSprinting = false,
    isCrouching,
    isCrawling,
    stealthActive = false,
    actions,
    isReloading = false,
  } = params;

  // Smooth stance & landing spring updates
  pose.crouchBlend = THREE.MathUtils.damp(pose.crouchBlend, isCrouching && !isCrawling ? 1 : 0, 12, dt);
  pose.crawlBlend = THREE.MathUtils.damp(pose.crawlBlend, isCrawling ? 1 : 0, 10, dt);
  pose.airBlend = THREE.MathUtils.damp(pose.airBlend, grounded ? 0 : 1, 12, dt);
  pose.sprintBlend = THREE.MathUtils.damp(pose.sprintBlend, isSprinting && horizSpeed > 2.0 ? 1 : 0, 10, dt);

  const springF = -110 * pose.landCompression - 14 * pose.landVel;
  pose.landVel += springF * dt;
  pose.landCompression = THREE.MathUtils.clamp(pose.landCompression + pose.landVel * dt, -0.05, 0.24);

  // Root transform with smooth crawl pitch & height offset
  group.position.set(pos.x, pos.y + pose.crawlBlend * 0.24, pos.z);
  group.rotation.y = yaw + Math.PI;
  group.rotation.x = -1.26 * pose.crawlBlend;

  // Tactical Stride & Idle Weight Shift
  const strideAmp = Math.min(0.72, horizSpeed * 0.13) * (1 - pose.crawlBlend) * (1 - pose.airBlend * 0.65);
  const swing = Math.sin(walkPhase) * strideAmp;
  const doubleFreq = Math.abs(Math.sin(walkPhase));

  const crouchHip = -0.38 * pose.crouchBlend;
  const squatDrop = pose.crouchBlend * 0.14 + pose.landCompression * 0.35;

  // Crawl alternating limbs
  const crawlMove = pose.crawlBlend * THREE.MathUtils.clamp(horizSpeed / 2.2, 0, 1);
  const crawlSwing = Math.sin(walkPhase * 1.15) * 0.42 * crawlMove;

  // Airborne leg tuck
  const airLegL = -0.34 * pose.airBlend;
  const airLegR = 0.24 * pose.airBlend;

  // Leg articulation (slightly lifts forward leg more than rear trail leg for weight)
  rig.leftLegGroup.rotation.x =
    swing * (swing > 0 ? 1.08 : 0.88) + crouchHip + airLegL + crawlSwing;
  rig.rightLegGroup.rotation.x =
    -swing * (-swing > 0 ? 1.08 : 0.88) + crouchHip + airLegR - crawlSwing;
  rig.leftLegGroup.rotation.z = THREE.MathUtils.damp(
    rig.leftLegGroup.rotation.z,
    -0.06 * pose.crawlBlend - 0.03 * pose.crouchBlend,
    12,
    dt
  );
  rig.rightLegGroup.rotation.z = THREE.MathUtils.damp(
    rig.rightLegGroup.rotation.z,
    0.06 * pose.crawlBlend + 0.03 * pose.crouchBlend,
    12,
    dt
  );

  // Torso bob, breathing, forward lean & counter-rotating torso twist
  const idleBreath = Math.sin(elapsed * 2.1) * 0.011;
  const strafeLean = THREE.MathUtils.clamp(-strafeRightSpeed * 0.018, -0.09, 0.09);

  let torsoRotY = -swing * 0.26 + Math.sin(elapsed * 0.72) * 0.035 * (1 - Math.min(1, horizSpeed));
  let torsoRotX =
    0.05 + 0.16 * pose.crouchBlend + 0.11 * pose.sprintBlend + doubleFreq * strideAmp * 0.045;
  let torsoRotZ = strafeLean + Math.cos(walkPhase) * strideAmp * 0.05;

  let leftArmRotX = -0.18 - swing * 0.42 - pose.crawlBlend * (0.45 + crawlSwing * 0.8);
  let leftArmRotZ = 0.05 + pose.crawlBlend * 0.22;
  let rightArmRotX = -0.18 + swing * 0.34 - pose.crawlBlend * (0.45 - crawlSwing * 0.8);
  let rightArmRotZ = -0.04 - pose.crawlBlend * 0.22;

  let weaponPosY = 0.21;
  let weaponPosZ = 0.33;
  let weaponRotX = 0.12;
  let weaponRotY = 1.28;
  let weaponRotZ = 0;

  let headPitch = THREE.MathUtils.clamp(-pitch * 0.65, -0.55, 0.55);
  let headYaw = -torsoRotY * 0.75 + (horizSpeed < 0.25 ? Math.sin(elapsed * 0.68) * 0.09 : 0);
  let visorEmerald = 0;

  // Third-person multi-stage action layers
  if (actions) {
    // Heal syringe cross-chest reach + visor emerald pulse
    if (actions.healTimer > 0) {
      const hp = 1 - actions.healTimer / actions.healDuration;
      const healCurve = smoothWindow(hp, 0.0, 0.95);
      const plunge = smoothWindow(hp, 0.32, 0.64);
      rightArmRotX += healCurve * 0.38;
      weaponPosY -= healCurve * 0.14;
      weaponRotX -= healCurve * 0.55;
      leftArmRotX = THREE.MathUtils.lerp(leftArmRotX, -1.08 - plunge * 0.2, healCurve);
      leftArmRotZ = THREE.MathUtils.lerp(leftArmRotZ, -0.58, healCurve);
      headPitch += healCurve * 0.16;
      visorEmerald = smoothWindow(hp, 0.28, 0.86);
    }

    // Weapon switch holster/draw dip
    if (actions.switchTimer > 0) {
      const sp = 1 - actions.switchTimer / actions.switchDuration;
      const dip = sp < 0.45 ? sp / 0.45 : 1 - (sp - 0.45) / 0.55;
      weaponPosY -= dip * 0.22;
      weaponRotX -= dip * 0.68;
      rightArmRotX += dip * 0.42;
    }

    // Reload left-arm mag sweep
    if (isReloading && actions.reloadDuration > 0.01) {
      const rp = 1 - actions.reloadTimer / actions.reloadDuration;
      const w = smoothWindow(rp, 0.0, 0.95);
      weaponRotZ += w * 0.36;
      weaponPosY -= w * 0.05;
      leftArmRotX = THREE.MathUtils.lerp(leftArmRotX, -0.68 + Math.sin(rp * Math.PI * 2) * 0.2, w);
      leftArmRotZ = THREE.MathUtils.lerp(leftArmRotZ, -0.34, w);
      headPitch += w * 0.14;
    }

    // Melee shoulder bash
    if (actions.meleeTimer > 0) {
      const mp = 1 - actions.meleeTimer / actions.meleeDuration;
      const strike = smoothWindow(mp, 0.15, 0.72);
      torsoRotY += strike * 0.58;
      torsoRotX += strike * 0.18;
      rightArmRotX -= strike * 0.75;
      leftArmRotX += strike * 0.38;
      weaponPosZ += strike * 0.22;
      weaponRotY -= strike * 0.75;
    }

    // Idle weapon inspection
    if (actions.inspectTimer > 0 && actions.healTimer <= 0 && !isReloading) {
      const ip = 1 - actions.inspectTimer / actions.inspectDuration;
      const w = smoothWindow(ip, 0.0, 1.0);
      weaponRotY -= w * 0.45;
      weaponRotZ += w * 0.38;
      weaponPosY += w * 0.04;
      headPitch += w * 0.22;
      headYaw += w * 0.12;
    }
  }

  rig.torsoGroup.position.y = THREE.MathUtils.damp(
    rig.torsoGroup.position.y,
    0.72 - squatDrop + doubleFreq * strideAmp * 0.065 + idleBreath,
    14,
    dt
  );
  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, torsoRotX, 12, dt);
  rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rig.torsoGroup.rotation.y, torsoRotY, 12, dt);
  rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, torsoRotZ, 12, dt);

  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, headPitch, 14, dt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headYaw, 12, dt);

  rig.leftArmGroup.rotation.x = THREE.MathUtils.damp(rig.leftArmGroup.rotation.x, leftArmRotX, 14, dt);
  rig.leftArmGroup.rotation.z = THREE.MathUtils.damp(rig.leftArmGroup.rotation.z, leftArmRotZ, 14, dt);
  rig.rightArmGroup.rotation.x = THREE.MathUtils.damp(rig.rightArmGroup.rotation.x, rightArmRotX, 14, dt);
  rig.rightArmGroup.rotation.z = THREE.MathUtils.damp(rig.rightArmGroup.rotation.z, rightArmRotZ, 14, dt);

  rig.weaponGroup.position.y = THREE.MathUtils.damp(rig.weaponGroup.position.y, weaponPosY, 16, dt);
  rig.weaponGroup.position.z = THREE.MathUtils.damp(rig.weaponGroup.position.z, weaponPosZ, 16, dt);
  rig.weaponGroup.rotation.x = THREE.MathUtils.damp(rig.weaponGroup.rotation.x, weaponRotX, 16, dt);
  rig.weaponGroup.rotation.y = THREE.MathUtils.damp(rig.weaponGroup.rotation.y, weaponRotY, 16, dt);
  rig.weaponGroup.rotation.z = THREE.MathUtils.damp(rig.weaponGroup.rotation.z, weaponRotZ, 16, dt);

  // Visor emerald bio-pulse during healing
  if (visorEmerald > 0.02) {
    _baseColor.setHex(rig.baseVisorHex).lerp(_healEmerald, visorEmerald);
    rig.visorMat.emissive.copy(_baseColor);
    rig.visorMat.emissiveIntensity = 2.1 + visorEmerald * 2.4;
  } else {
    rig.visorMat.emissive.setHex(rig.baseVisorHex);
    rig.visorMat.emissiveIntensity = 2.1;
  }

  for (const sm of rig.stealthMaterials) {
    sm.transparent = stealthActive;
    sm.opacity = stealthActive ? 0.35 : 1.0;
  }
}
