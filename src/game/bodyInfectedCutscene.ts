import * as THREE from 'three';
import { HorrorAudioEngine } from './audio';
import {
  CorpseConvulsionState,
  createCorpseConvulsionState,
  stepCorpseBoneConvulsionSequence,
} from './corpseConvulsion';
import {
  createStudioComposer,
  createStudioEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeSceneResources,
  scheduleAfterDraw,
  StudioComposerBundle,
} from './cutsceneStudio';
import { CHARACTERS } from './data';
import { buildEnemyModel, EnemyModelRefs } from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { CharacterId, CorpseInfectionStage } from './types';

export const BODY_INFECTED_DURATION = 15.0;

export interface BodyInfectedOverlayState {
  elapsed: number;
  totalDuration: number;
  progressPct: number;
  stageNumber: 1 | 2 | 3 | 4;
  stageLabel: string;
  fadeOpacity: number;
  infectionFlash: number;
  titleCard: { heading: string; subheading: string } | null;
  activeDialogue: { speaker: string; text: string } | null;
  statement: string | null;
  secondaryStatement: string | null;
}

interface TelemetryCue {
  time: number;
  duration: number;
  speaker: string;
  text: string;
  sfx?: 'crack' | 'shriek' | 'horror' | 'pulse' | 'stinger';
}

const TELEMETRY_CUES: TelemetryCue[] = [
  {
    time: 0.6,
    duration: 2.3,
    speaker: 'BIOMETRIC TELEMETRY',
    text: 'CARDIAC ARREST CONFIRMED. SUBDERMAL METALLIC SPORES BREACHING SUIT SEALS.',
    sfx: 'pulse',
  },
  {
    time: 3.1,
    duration: 3.4,
    speaker: 'PATHOGEN SCAN · STAGE II',
    text: 'VASCULAR HIJACK IN PROGRESS — CORRUPTED LATTICE SPREADING THROUGH SPINE AND NECK.',
    sfx: 'horror',
  },
  {
    time: 6.9,
    duration: 3.6,
    speaker: 'NEUROMUSCULAR OVERRIDE',
    text: 'WARNING: MASSIVE MOTOR CORTEX SEIZURES DETECTED. HOST BODY NO LONGER HUMAN.',
    sfx: 'crack',
  },
  {
    time: 10.9,
    duration: 3.6,
    speaker: 'HOST DESIGNATION // THE FORMER',
    text: 'OCULAR IGNITION CONFIRMED. FALLEN OPERATIVE HAS REAWAKENED.',
    sfx: 'shriek',
  },
];

// Pre-allocated scratch helpers outside rAF loop
const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _tmpWorld = new THREE.Vector3();
const _sporeOrigin = new THREE.Vector3();

const BURST_PARTICLE_COUNT = 72;
const MIST_PARTICLE_COUNT = 56;

export class BodyInfectedCutsceneEngine {
  private container: HTMLElement;
  private audio: HorrorAudioEngine;
  private characterId: CharacterId;
  private onStateUpdate: (state: BodyInfectedOverlayState) => void;
  private onComplete: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;
  private composerBundle: StudioComposerBundle | null = null;
  private textures: ProceduralTextureSet;

  private corpseRefs: EnemyModelRefs;
  private convulsionState: CorpseConvulsionState;
  private rimLight!: THREE.PointLight;
  private sporeFlashLight!: THREE.PointLight;
  private flareLight!: THREE.PointLight;
  private eyeGlowLight!: THREE.PointLight;
  private eyeOrbL!: THREE.Mesh;
  private eyeOrbR!: THREE.Mesh;

  // Pre-allocated spore burst system
  private burstPoints!: THREE.Points;
  private burstPositions = new Float32Array(BURST_PARTICLE_COUNT * 3);
  private burstVelocities = new Float32Array(BURST_PARTICLE_COUNT * 3);
  private burstAges = new Float32Array(BURST_PARTICLE_COUNT);
  private burstLifetimes = new Float32Array(BURST_PARTICLE_COUNT);
  private burstCursor = 0;

  // Drifting volumetric mist
  private mistPoints!: THREE.Points;
  private mistPositions = new Float32Array(MIST_PARTICLE_COUNT * 3);
  private mistBase = new Float32Array(MIST_PARTICLE_COUNT * 3);

  private elapsed = 0;
  private lastTime = performance.now();
  private frameId = 0;
  private disposed = false;
  private completed = false;
  private contextLost = false;

  private shakeAmp = 0;
  private playedCues = new Set<number>();
  private firedBurstTimes = new Set<number>();
  private eyeIgniteSfxPlayed = false;

  constructor(
    container: HTMLElement,
    characterId: CharacterId,
    audio: HorrorAudioEngine,
    onStateUpdate: (state: BodyInfectedOverlayState) => void,
    onComplete: () => void
  ) {
    this.container = container;
    this.characterId = characterId;
    this.audio = audio;
    this.onStateUpdate = onStateUpdate;
    this.onComplete = onComplete;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createStudioRenderer(container, this.isSoftwareGl, 1.18);
    this.envTex = createStudioEnvironment(this.renderer, 0.08);
    this.textures = createProceduralTextures(this.renderer);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040307);
    this.scene.fog = new THREE.FogExp2(0x06040a, 0.068);
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.45;

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.08, 60);

    if (!this.isSoftwareGl) {
      this.composerBundle = createStudioComposer(
        this.renderer,
        this.scene,
        this.camera,
        w,
        h,
        0.48,
        0.52,
        0.72
      );
    }

    this.buildStageEnvironment();

    // Build articulated Former operative model tinted to the fallen operative's armor colors
    const charDef = CHARACTERS[this.characterId] ?? CHARACTERS.reaper;
    this.corpseRefs = buildEnemyModel('the_former', this.textures);
    if (this.corpseRefs.formerRig) {
      const rig = this.corpseRefs.formerRig;
      rig.armorMat.color.set(charDef.armorColor);
      rig.trimMat.color.set(charDef.trimColor);
      rig.visorMat.color.set(charDef.visorColor);
      rig.visorMat.emissive.set(charDef.visorColor);
      rig.healthySkinColor.setHex(0xd4a58d);
    }
    this.corpseRefs.group.position.set(0, 0, 0);
    this.corpseRefs.group.rotation.y = 0.25;
    this.scene.add(this.corpseRefs.group);

    this.attachEyeIgnitionFlares();
    this.convulsionState = createCorpseConvulsionState(0.05);

    this.initSporeBurstSystem();
    this.initMistSystem();

    try {
      this.audio.unlock();
      this.audio.setCutsceneDrone('lab');
    } catch {
      // ignore unlock errors before gesture
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);

    this.lastTime = performance.now();
    this.loop();
  }

  private buildStageEnvironment(): void {
    // 3-Point Studio Bio-Horror Lighting
    const hemi = new THREE.HemisphereLight(0x3b4d6b, 0x16060b, 0.62);
    const keyLight = new THREE.DirectionalLight(0xa5c8ff, 1.95);
    keyLight.position.set(3.2, 5.8, 2.8);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);

    this.rimLight = new THREE.PointLight(0xdc2626, 5.5, 11, 1.5);
    this.rimLight.position.set(-1.6, 2.1, -1.8);

    this.sporeFlashLight = new THREE.PointLight(0xf97316, 0, 7.5, 1.8);
    this.sporeFlashLight.position.set(0, 0.9, 0.3);

    this.flareLight = new THREE.PointLight(0xef4444, 3.8, 8.5, 1.6);
    this.flareLight.position.set(1.45, 0.22, 1.05);

    this.scene.add(hemi, keyLight, this.rimLight, this.sporeFlashLight, this.flareLight);

    // Rain-slicked quarantine sector floor
    const floorGeo = new THREE.PlaneGeometry(32, 32);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x13161d,
      map: this.textures.asphaltMap,
      normalMap: this.textures.asphaltNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: this.textures.asphaltRoughness,
      roughness: 0.34,
      metalness: 0.14,
      envMapIntensity: 0.72,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Ruined quarantine concrete barricade + broken warning flare
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      map: this.textures.concreteMap,
      normalMap: this.textures.concreteNormal,
      roughness: 0.88,
      metalness: 0.04,
    });
    const barricade = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.78, 0.42), concreteMat);
    barricade.position.set(-1.6, 0.39, -2.1);
    barricade.rotation.y = 0.26;
    barricade.castShadow = true;
    barricade.receiveShadow = true;

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x202733,
      map: this.textures.metalPlateMap,
      normalMap: this.textures.metalNormal,
      metalness: 0.78,
      roughness: 0.42,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.65), steelMat);
    crate.position.set(1.75, 0.28, -1.2);
    crate.rotation.y = -0.35;

    const flareTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10),
      new THREE.MeshStandardMaterial({
        color: 0x7f1d1d,
        emissive: 0xef4444,
        emissiveIntensity: 2.2,
        roughness: 0.35,
      })
    );
    flareTube.rotation.z = Math.PI / 2;
    flareTube.rotation.y = 0.4;
    flareTube.position.set(1.45, 0.035, 1.05);

    this.scene.add(barricade, crate, flareTube);

    // Twisted biomechanical veins encroaching along the ground perimeter
    const veinFloorMat = new THREE.MeshStandardMaterial({
      color: 0x1e070c,
      emissive: 0x991b1b,
      emissiveIntensity: 0.65,
      roughness: 0.38,
      metalness: 0.12,
    });
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.45;
      const rStart = 3.6;
      const rEnd = 0.75;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * rStart, 0.04, Math.sin(ang) * rStart),
        new THREE.Vector3(Math.cos(ang + 0.2) * 2.1, 0.09, Math.sin(ang + 0.2) * 2.1),
        new THREE.Vector3(Math.cos(ang - 0.1) * rEnd, 0.03, Math.sin(ang - 0.1) * rEnd),
      ]);
      const tendril = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.038, 6, false), veinFloorMat);
      this.scene.add(tendril);
    }
  }

  private attachEyeIgnitionFlares(): void {
    const headBone = this.corpseRefs.formerRig?.bones.head;
    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0xff4518,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const eyeGeo = new THREE.SphereGeometry(0.024, 10, 8);
    this.eyeOrbL = new THREE.Mesh(eyeGeo, eyeMat);
    this.eyeOrbR = new THREE.Mesh(eyeGeo, eyeMat);
    this.eyeOrbL.position.set(-0.045, 0.09, 0.115);
    this.eyeOrbR.position.set(0.045, 0.09, 0.115);

    this.eyeGlowLight = new THREE.PointLight(0xff2a14, 0, 3.2, 2.0);
    this.eyeGlowLight.position.set(0, 0.09, 0.22);

    if (headBone) {
      headBone.add(this.eyeOrbL, this.eyeOrbR, this.eyeGlowLight);
    } else {
      this.scene.add(this.eyeOrbL, this.eyeOrbR, this.eyeGlowLight);
    }
  }

  private initSporeBurstSystem(): void {
    for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
      this.burstAges[i] = 99;
      this.burstLifetimes[i] = 1;
      this.burstPositions[i * 3 + 1] = -50;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.fireSpriteMap,
      color: 0xf43f5e,
      size: 0.24,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.burstPoints = new THREE.Points(geo, mat);
    this.burstPoints.frustumCulled = false;
    this.scene.add(this.burstPoints);
  }

  private initMistSystem(): void {
    for (let i = 0; i < MIST_PARTICLE_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 0.6 + Math.random() * 5.2;
      const bx = Math.cos(a) * rad;
      const by = 0.15 + Math.random() * 1.45;
      const bz = Math.sin(a) * rad;
      this.mistBase[i * 3] = bx;
      this.mistBase[i * 3 + 1] = by;
      this.mistBase[i * 3 + 2] = bz;
      this.mistPositions[i * 3] = bx;
      this.mistPositions[i * 3 + 1] = by;
      this.mistPositions[i * 3 + 2] = bz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.mistPositions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.smokeSpriteMap,
      color: 0x3b1f2b,
      size: 1.55,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    this.mistPoints = new THREE.Points(geo, mat);
    this.mistPoints.frustumCulled = false;
    this.scene.add(this.mistPoints);
  }

  private emitSporeBurst(origin: THREE.Vector3, count: number, power: number): void {
    for (let n = 0; n < count; n++) {
      const idx = this.burstCursor;
      this.burstCursor = (this.burstCursor + 1) % BURST_PARTICLE_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 1.15;
      const radial = 0.55 + Math.random() * 1.6;

      this.burstPositions[idx * 3] = origin.x + (Math.random() - 0.5) * 0.16;
      this.burstPositions[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.12;
      this.burstPositions[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.16;

      this.burstVelocities[idx * 3] = Math.cos(theta) * radial * power;
      this.burstVelocities[idx * 3 + 1] = up * power;
      this.burstVelocities[idx * 3 + 2] = Math.sin(theta) * radial * power;

      this.burstAges[idx] = 0;
      this.burstLifetimes[idx] = 0.75 + Math.random() * 0.9;
    }
    this.sporeFlashLight.position.copy(origin).add(_tmpWorld.set(0, 0.25, 0));
    this.sporeFlashLight.intensity = Math.max(this.sporeFlashLight.intensity, 4.5 * power);
  }

  private updateParticles(dt: number, t: number): void {
    // Update active spore bursts
    let anyDirty = false;
    for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
      if (this.burstAges[i] < this.burstLifetimes[i]) {
        this.burstAges[i] += dt;
        const p3 = i * 3;
        this.burstPositions[p3] += this.burstVelocities[p3] * dt;
        this.burstPositions[p3 + 1] += this.burstVelocities[p3 + 1] * dt;
        this.burstPositions[p3 + 2] += this.burstVelocities[p3 + 2] * dt;

        // Buoyant drag + slight upward swirl
        this.burstVelocities[p3] *= 1 - 1.6 * dt;
        this.burstVelocities[p3 + 1] = (this.burstVelocities[p3 + 1] - 0.55 * dt) * (1 - 0.9 * dt);
        this.burstVelocities[p3 + 2] *= 1 - 1.6 * dt;

        if (this.burstAges[i] >= this.burstLifetimes[i]) {
          this.burstPositions[p3 + 1] = -50;
        }
        anyDirty = true;
      }
    }
    if (anyDirty) {
      (this.burstPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update drifting volumetric floor mist
    for (let i = 0; i < MIST_PARTICLE_COUNT; i++) {
      const p3 = i * 3;
      const bx = this.mistBase[p3];
      const by = this.mistBase[p3 + 1];
      const bz = this.mistBase[p3 + 2];
      this.mistPositions[p3] = bx + Math.sin(t * 0.35 + i * 0.7) * 0.45;
      this.mistPositions[p3 + 1] = by + Math.cos(t * 0.28 + i) * 0.14;
      this.mistPositions[p3 + 2] = bz + Math.cos(t * 0.32 + i * 0.5) * 0.45;
    }
    (this.mistPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private playCueSfx(sfx?: TelemetryCue['sfx']): void {
    if (!sfx) return;
    try {
      switch (sfx) {
        case 'pulse':
          this.audio.playHeliosSignalPulse();
          break;
        case 'horror':
          this.audio.playMonsterHorrorTexture('wet_flesh', 4, 0);
          break;
        case 'crack':
          this.audio.playArmorCrack(0.95, 1.5, 0);
          this.audio.playJawSnap(true, 2, 0);
          break;
        case 'shriek':
          this.audio.playHollowFrenzyShriek(2.5, 0);
          this.audio.playSilhouetteStinger();
          break;
        case 'stinger':
          this.audio.playSilhouetteStinger();
          break;
      }
    } catch {
      // gracefully ignore audio errors
    }
  }

  private updateTimeline(dt: number): void {
    const t = this.elapsed;
    const total = BODY_INFECTED_DURATION;

    // 4-Stage Transformation Progress Mapping
    let stageNumber: 1 | 2 | 3 | 4 = 1;
    let stageLabel = 'STAGE I // CONTAMINATION';
    let infectionStage: CorpseInfectionStage = 'still';
    let stageLocal = 0;
    let infectionProgress = 0.05;

    if (t < 2.8) {
      stageNumber = 1;
      stageLabel = 'STAGE I // VASCULAR CONTAMINATION';
      stageLocal = t / 2.8;
      infectionProgress = THREE.MathUtils.lerp(0.06, 0.25, stageLocal);
      infectionStage = stageLocal < 0.45 ? 'still' : 'twitching';
    } else if (t < 6.8) {
      stageNumber = 2;
      stageLabel = 'STAGE II // SPREADING VEINS & SPORE BURSTS';
      stageLocal = (t - 2.8) / 4.0;
      infectionProgress = THREE.MathUtils.lerp(0.25, 0.62, stageLocal);
      infectionStage = 'twitching';
    } else if (t < 11.0) {
      stageNumber = 3;
      stageLabel = 'STAGE III // VIOLENT BONE SEIZURES';
      stageLocal = (t - 6.8) / 4.2;
      infectionProgress = THREE.MathUtils.lerp(0.62, 0.91, stageLocal);
      infectionStage = 'infecting';
    } else {
      stageNumber = 4;
      stageLabel = 'STAGE IV // AWAKENING OF THE FORMER';
      stageLocal = Math.min(1, (t - 11.0) / 4.0);
      infectionProgress = THREE.MathUtils.lerp(0.91, 1.0, stageLocal);
      infectionStage = 'screaming_rise';
    }

    // Scripted Spore Eruptions synced with Stage II & III
    const burstMoments = [3.1, 4.4, 5.7, 7.5, 9.2];
    burstMoments.forEach((bt) => {
      if (t >= bt && !this.firedBurstTimes.has(bt)) {
        this.firedBurstTimes.add(bt);
        const spine = this.corpseRefs.formerRig?.bones.spineUpper;
        if (spine) {
          spine.getWorldPosition(_sporeOrigin);
        } else {
          _sporeOrigin.set(0, 0.35, 0);
        }
        this.emitSporeBurst(_sporeOrigin, 18, bt > 6.8 ? 1.45 : 1.05);
        try {
          this.audio.playArmorCrack(0.85, 1.5, 0);
          this.audio.playMonsterBreathAndRasp('the_former', 0.85, 2.0, 0);
        } catch {
          // ignore audio error
        }
      }
    });

    // Step authentic spring-driven bone convulsion & spreading vein/tumor visuals
    stepCorpseBoneConvulsionSequence(
      this.corpseRefs,
      this.convulsionState,
      infectionProgress,
      infectionStage,
      stageLocal,
      t,
      dt,
      true,
      {
        onBoneCrack: (_bone, severity) => {
          this.shakeAmp = Math.max(this.shakeAmp, severity * 0.045);
          try {
            this.audio.playArmorCrack(severity, 1.8, (Math.random() - 0.5) * 0.4);
          } catch {
            // ignore
          }
        },
        onSporeBurst: (worldPos, intensity) => {
          this.emitSporeBurst(worldPos, 14, intensity);
        },
        onSeizureTremor: (intensity) => {
          this.shakeAmp = Math.max(this.shakeAmp, intensity * 0.06);
        },
      }
    );

    // Stage IV: Glowing Infected Eyes Ignition & Bloom Surge
    const eyeIgnition =
      stageNumber === 4 ? THREE.MathUtils.smoothstep(stageLocal, 0.12, 0.65) : Math.max(0, (infectionProgress - 0.65) * 0.35);
    const eyePulse = 1 + Math.sin(t * 14) * 0.18;
    const eyeOpacity = Math.min(1, eyeIgnition * 1.15);
    (this.eyeOrbL.material as THREE.MeshBasicMaterial).opacity = eyeOpacity;
    this.eyeOrbL.scale.setScalar(0.85 + eyeIgnition * 0.65 * eyePulse);
    this.eyeOrbR.scale.setScalar(0.85 + eyeIgnition * 0.65 * eyePulse);
    this.eyeGlowLight.intensity = eyeIgnition * 5.8 * eyePulse;

    if (stageNumber === 4 && stageLocal > 0.25 && !this.eyeIgniteSfxPlayed) {
      this.eyeIgniteSfxPlayed = true;
      try {
        this.audio.playScreamerShriek(3.0, 0);
      } catch {
        // ignore
      }
    }

    // Dynamic lighting modulation
    this.sporeFlashLight.intensity = Math.max(0, this.sporeFlashLight.intensity - dt * 7.5);
    this.flareLight.intensity = 3.4 + Math.sin(t * 19) * 0.6 + Math.cos(t * 7) * 0.35;
    this.rimLight.intensity = 4.5 + infectionProgress * 5.5 + Math.sin(t * (4 + infectionProgress * 12)) * 1.2;

    this.updateParticles(dt, t);

    // Smooth Multi-Beat Cinematic Camera Choreography
    this.shakeAmp = THREE.MathUtils.damp(this.shakeAmp, 0, 8.5, dt);
    const sx = (Math.random() - 0.5) * this.shakeAmp;
    const sy = (Math.random() - 0.5) * this.shakeAmp;

    if (stageNumber === 1) {
      const a = THREE.MathUtils.smoothstep(stageLocal, 0, 1);
      _camPos.set(
        THREE.MathUtils.lerp(2.3, 1.35, a),
        THREE.MathUtils.lerp(0.68, 0.92, a),
        THREE.MathUtils.lerp(2.45, 1.55, a)
      );
      _lookAt.set(0.05, 0.28, 0.15);
      this.camera.fov = 44;
    } else if (stageNumber === 2) {
      const a = THREE.MathUtils.smoothstep(stageLocal, 0, 1);
      _camPos.set(
        THREE.MathUtils.lerp(1.35, -1.05, a),
        THREE.MathUtils.lerp(0.92, 1.32, a),
        THREE.MathUtils.lerp(1.55, 1.42, a)
      );
      _lookAt.set(0, THREE.MathUtils.lerp(0.28, 0.38, a), 0.1);
      this.camera.fov = THREE.MathUtils.lerp(44, 40, a);
    } else if (stageNumber === 3) {
      const a = THREE.MathUtils.smoothstep(stageLocal, 0, 1);
      _camPos.set(
        THREE.MathUtils.lerp(-1.05, 0.85, a),
        THREE.MathUtils.lerp(1.32, 1.12, a),
        THREE.MathUtils.lerp(1.42, 2.05, a)
      );
      _lookAt.set(0, THREE.MathUtils.lerp(0.38, 0.62, a), 0.05);
      this.camera.fov = THREE.MathUtils.lerp(40, 48, a);
    } else {
      const a = THREE.MathUtils.smoothstep(stageLocal, 0, 1);
      const head = this.corpseRefs.formerRig?.bones.head;
      if (head) {
        head.getWorldPosition(_tmpWorld);
      } else {
        _tmpWorld.set(0, 1.45, 0.1);
      }
      _camPos.set(
        THREE.MathUtils.lerp(0.85, 0.18, a),
        THREE.MathUtils.lerp(1.12, Math.max(1.25, _tmpWorld.y + 0.05), a),
        THREE.MathUtils.lerp(2.05, 1.12, a)
      );
      _lookAt.set(
        THREE.MathUtils.lerp(0, _tmpWorld.x, a),
        THREE.MathUtils.lerp(0.62, _tmpWorld.y, a),
        THREE.MathUtils.lerp(0.05, _tmpWorld.z, a)
      );
      this.camera.fov = THREE.MathUtils.lerp(48, 36, a);
    }

    this.camera.updateProjectionMatrix();
    this.camera.position.set(_camPos.x + sx, _camPos.y + sy, _camPos.z);
    this.camera.lookAt(_lookAt);
    if (stageNumber === 3) {
      this.camera.rotation.z += Math.sin(t * 2.5) * 0.045;
    }

    // Active telemetry cue & SFX dispatch
    let activeDialogue: { speaker: string; text: string } | null = null;
    TELEMETRY_CUES.forEach((cue, i) => {
      if (t >= cue.time && t < cue.time + cue.duration) {
        activeDialogue = { speaker: cue.speaker, text: cue.text };
        if (!this.playedCues.has(i)) {
          this.playedCues.add(i);
          this.playCueSfx(cue.sfx);
        }
      }
    });

    const fadeOpacity =
      t < 0.85 ? 1 - t / 0.85 : t > total - 0.95 ? (t - (total - 0.95)) / 0.95 : 0;

    const charDef = CHARACTERS[this.characterId] ?? CHARACTERS.reaper;
    const isStatement = t >= 11.4;

    this.onStateUpdate({
      elapsed: t,
      totalDuration: total,
      progressPct: Math.min(100, (t / total) * 100),
      stageNumber,
      stageLabel,
      fadeOpacity: THREE.MathUtils.clamp(fadeOpacity, 0, 1),
      infectionFlash: Math.min(0.65, this.sporeFlashLight.intensity * 0.08 + eyeIgnition * 0.25),
      titleCard:
        t < 2.6
          ? {
              heading: 'BODY INFECTED',
              subheading: `${charDef.callsign} // BIOLOGICAL CONTAINMENT LOST`,
            }
          : null,
      activeDialogue,
      statement: isStatement ? 'THE FLESH IS ONLY A VESSEL.' : null,
      secondaryStatement: isStatement ? 'NEW HOST REGISTERED: THE FORMER' : null,
    });
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.elapsed += dt;
    this.updateTimeline(dt);

    if (this.elapsed >= BODY_INFECTED_DURATION && !this.completed) {
      this.completed = true;
      this.audio.setCutsceneDrone('normal');
      this.onComplete();
      return;
    }

    if (!this.contextLost) {
      if (!this.isSoftwareGl && this.composerBundle) {
        this.composerBundle.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    if (this.isSoftwareGl) {
      scheduleAfterDraw(
        this.renderer,
        () => this.disposed,
        (id) => {
          this.frameId = id;
        },
        this.loop,
        55
      );
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private onResize = (): void => {
    if (this.disposed || !this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composerBundle) {
      this.composerBundle.composer.setSize(w, h);
      this.composerBundle.bloomPass.resolution.set(w, h);
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
  };

  public skip(): void {
    if (this.completed) return;
    this.completed = true;
    this.audio.setCutsceneDrone('normal');
    this.onComplete();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    disposeSceneResources(this.scene);
    this.textures.dispose();
    this.envTex.dispose();
    this.composerBundle?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
