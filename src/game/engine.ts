import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { queryClosestFungusForAudio, updateAlienFungusSystem } from './alienFungus';
import { HorrorAudioEngine } from './audio';
import {
  createTentaclePhysicsState,
  createTitanforgedNeckState,
  TentaclePhysicsState,
  TitanforgedNeckState,
  triggerNeckDamageReaction,
  updateMonsterTentacles,
  updateTitanforgedNeckAnimation,
} from './animation';
import {
  CHARACTERS,
  LORE_ENTRIES,
  MISSIONS,
  PUZZLES,
  WEAPONS,
  getMissionById,
  getUpgradedWeaponStats,
  loadCampaignState,
  normalizeCharacterId,
  saveCampaignState,
} from './data';
import { buildPatientZeroLevelWorld } from './levels/patientZeroLevels';
import {
  getChapterInfectionMetrics,
  getPatientZeroChapterNumber,
  isPatientZeroMissionId,
} from './patientZeroData';
import {
  applyPostConversionAllyAppearance,
  attachNpcMutationRig,
  getNpcRoleLabel,
  isNpcTransformableHumanType,
  NpcMutationRig,
  NpcTransformationPhase,
  NpcTransformLifecycleRecord,
  NpcTransformSource,
  stepNpcMutationAnimation,
} from './npcTransformation';
import { pickOperativeQuip, QuipCategory, STORY_NPC_LINES } from './characterDialogue';
import { VolumetricFireSystem } from './fireSystem';
import { DynamicVolumetricFog } from './volumetricFog';
import {
  createGeneratorChallenge,
  GeneratorChallengeState,
} from './generatorMath';
import {
  AutomatedTurretRefs,
  buildAutomatedTurret,
  buildEnemyModel,
  buildFirstPersonRig,
  buildFormerAndCorpseModel,
  buildFullBodyCharacter,
  buildHealingBeacon,
  buildStoryCharacterModel,
  buildSupportDrone,
  EnemyModelRefs,
  FirstPersonRigRefs,
  FullBodyCharacterRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ArmourBreakBanner,
  ArmourPieceId,
  BodyCondition,
  CampaignState,
  ChapterStats,
  CharacterId,
  CheckpointSave,
  CorpseInfectionStage,
  EnemyAIState,
  EnemyType,
  EndingId,
  FormerCorpseRecord,
  FormerHudAlert,
  GameSettings,
  HudSnapshot,
  InventoryItem,
  MinimapBlip,
  MissionDef,
  RadiationZone,
  TouchAction,
  WeaponId,
  WeaponRuntimeState,
} from './types';
import {
  ALL_ARMOUR_PIECE_IDS,
  ArmourFragmentBody,
  ArmourSystemState,
  applyArmourImpact,
  bolsterIntactArmour,
  buildArmourHudSnapshot,
  createArmourSystemState,
  disposeArmourFragments,
  getTotalArmourDurability,
  isBodyArmourLost,
  repairAllArmourPieces,
  serializeArmourState,
  spawnArmourFragments,
  updateArmourFragments,
  updateFullBodyArmourRig,
} from './armourSystem';
import {
  ArmourBreakNetEvent,
  PlayerNetSnapshot,
  PlayerNetSyncController,
} from './playerNetSync';
import {
  computeStageFromElapsed,
  createWeaponLoadoutSnapshot,
  getActiveMissionCorpses,
  getLocalPlayerIdentity,
  LocalPlayerIdentity,
  markCorpseDefeated,
  markCorpseResurrected,
  MAX_ACTIVE_FORMERS_PER_MISSION,
  recordPlayerDeathCorpse,
  updateCorpseRecordProgress,
} from './formerSystem';
import {
  createFullBodyPoseState,
  createPlayerActionAnimState,
  FullBodyPoseState,
  PlayerActionAnimState,
  triggerLandingSpring,
  updateFirstPersonRigKinematics,
  updateFullBodyKinematics,
} from './playerAnimations';
import {
  addEducationalWorldObjects,
  buildMissionOneWorld,
  buildTitanforgedArenaWorld,
  BuiltWorld,
  InteractableObject,
  RampZone,
} from './worldBuilder';
import { buildLevel2World, buildLevel3World, buildLevel4World } from './levels/levelsAct1';
import {
  buildLevel5World,
  buildLevel6World,
  buildLevel7World,
  buildLevel8World,
} from './levels/levelsAct2';
import {
  buildLevel9World,
  buildLevel10World,
  buildLevel11World,
  buildLevel12World,
} from './levels/levelsAct3';
import {
  createMonsterAIRuntime,
  determineDesiredAIState,
  evaluateMonsterVision,
  computeSteeredDirection,
  MONSTER_PROFILES,
  MonsterAIRuntime,
  selectNextAttackKind,
  SoundEventBus,
} from './monsterAI';
import {
  createMonsterAnimState,
  MonsterAnimationState,
  triggerMonsterAttack,
  triggerMonsterStagger,
  updateMonsterAnimations,
} from './monsterAnimations';
import {
  CorpseConvulsionState,
  createCorpseConvulsionState,
  stepCorpseBoneConvulsionSequence,
} from './corpseConvulsion';
import {
  countSoundOcclusions,
  NavGrid,
  sampleFloorHeight,
} from './navigation';
import {
  MonsterNetSnapshot,
  MonsterNetSyncController,
  reconcileRemoteMonsterPose,
} from './monsterNetSync';
import { SurfaceKind } from './types';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

const _upVec = new THREE.Vector3(0, 1, 0);

const LEVEL_RADIATION_ZONES: Record<string, RadiationZone[]> = {
  mission_01: [
    { id: 'rad_m1_crater', label: 'METEOR IMPACT CRATER', position: { x: -14.2, y: 0, z: 18.0 }, radius: 16, peakMsv: 86, kind: 'meteor' },
    { id: 'rad_m1_relay', label: 'RUPTURED HELIOS RELAY', position: { x: -4.2, y: 0, z: -66.0 }, radius: 14, peakMsv: 54, kind: 'anomaly' },
  ],
  mission_02: [
    { id: 'rad_m2_garden', label: 'MUTATED SPORE BASIN', position: { x: 10, y: 0, z: -12 }, radius: 15, peakMsv: 62, kind: 'spores' },
    { id: 'rad_m2_sub', label: 'OVERLOADED SUBSTATION', position: { x: -16, y: 0, z: -24 }, radius: 14, peakMsv: 68, kind: 'reactor' },
  ],
  mission_03: [
    { id: 'rad_m3_cryo', label: 'CRYO CONTAINMENT BREACH', position: { x: -12, y: 0, z: -16 }, radius: 15, peakMsv: 74, kind: 'spores' },
    { id: 'rad_m3_ore', label: 'RARE-EARTH ISOTOPE VAULT', position: { x: 14, y: 0, z: -22 }, radius: 15, peakMsv: 88, kind: 'anomaly' },
  ],
  mission_04: [
    { id: 'rad_m4_pit', label: 'EXCAVATION FALLOUT PIT', position: { x: -14, y: 0, z: -24 }, radius: 16, peakMsv: 64, kind: 'crucible' },
    { id: 'rad_m4_comms', label: 'UNSHIELDED MICROWAVE TOWER', position: { x: 14, y: 0, z: -70 }, radius: 18, peakMsv: 72, kind: 'anomaly' },
  ],
  mission_05: [
    { id: 'rad_m5_crucible', label: 'MOLTEN SMELTER CRUCIBLE', position: { x: 4, y: 0, z: -24 }, radius: 19, peakMsv: 112, kind: 'crucible' },
    { id: 'rad_m5_sump', label: 'DEEP SUMP SLUDGE CHANNEL', position: { x: -10, y: 0, z: -18 }, radius: 14, peakMsv: 74, kind: 'anomaly' },
  ],
  mission_06: [
    { id: 'rad_m6_vault', label: 'AETHER SPECIMEN REACTOR', position: { x: -10, y: 0, z: -14 }, radius: 16, peakMsv: 96, kind: 'reactor' },
    { id: 'rad_m6_sentinel', label: 'SENTINEL CORE CHAMBER', position: { x: 0, y: 0, z: -42 }, radius: 20, peakMsv: 110, kind: 'reactor' },
  ],
  mission_07: [
    { id: 'rad_m7_basin', label: 'IRRADIATED FLOOD BASIN', position: { x: -8, y: 0, z: -38 }, radius: 20, peakMsv: 94, kind: 'spores' },
    { id: 'rad_m7_pump', label: 'AUXILIARY REACTOR PUMP', position: { x: -9, y: 0, z: 8 }, radius: 14, peakMsv: 64, kind: 'reactor' },
  ],
  mission_08: [
    { id: 'rad_m8_groundzero', label: 'GROUND ZERO CRATER CORE', position: { x: 0, y: 0, z: -24 }, radius: 26, peakMsv: 138, kind: 'meteor' },
    { id: 'rad_m8_fissure', label: 'METEOR BRECCIA FISSURE', position: { x: -10, y: 0, z: -14 }, radius: 16, peakMsv: 112, kind: 'meteor' },
  ],
  mission_09: [
    { id: 'rad_m9_booster', label: 'ORBITAL BOOSTER THRUSTER', position: { x: 10, y: 0, z: -22 }, radius: 18, peakMsv: 104, kind: 'reactor' },
    { id: 'rad_m9_titan', label: 'TITANFUSION ARENA CORE', position: { x: 0, y: 0, z: -40 }, radius: 24, peakMsv: 128, kind: 'reactor' },
  ],
  mission_10: [
    { id: 'rad_m10_dish', label: 'PHASED-ARRAY EMITTER', position: { x: -10, y: 0, z: -16 }, radius: 18, peakMsv: 96, kind: 'anomaly' },
    { id: 'rad_m10_spire', label: 'HELIOS CAPACITOR CORE', position: { x: 0, y: 0, z: -36 }, radius: 20, peakMsv: 122, kind: 'reactor' },
  ],
  mission_11: [
    { id: 'rad_m11_reactor', label: 'AETHER FUSION REACTOR', position: { x: 4, y: 0, z: -24 }, radius: 20, peakMsv: 148, kind: 'reactor' },
    { id: 'rad_m11_breach', label: 'SOLAR COSMIC BREACH', position: { x: -8, y: 0, z: -16 }, radius: 16, peakMsv: 92, kind: 'anomaly' },
  ],
  mission_12: [
    { id: 'rad_m12_meteor', label: 'PRIMORDIAL METEORITE', position: { x: -8, y: 0, z: -14 }, radius: 20, peakMsv: 152, kind: 'meteor' },
    { id: 'rad_m12_core', label: 'CHAMBER ZERO SPIRE', position: { x: 0, y: 0, z: -28 }, radius: 24, peakMsv: 164, kind: 'anomaly' },
  ],
  mission_crucible: [
    { id: 'rad_crucible', label: 'CRUCIBLE SMELTER CORE', position: { x: 0, y: 0, z: -20 }, radius: 22, peakMsv: 126, kind: 'crucible' },
  ],
};

const CinematicHorrorShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFogDarkness: { value: 0.45 },
    uFogTint: { value: new THREE.Color(0x07090e) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFogDarkness;
    uniform vec3 uFogTint;
    varying vec2 vUv;
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 caOffset = centered * (r2 * 0.0042);
      float r = texture2D(tDiffuse, vUv + caOffset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - caOffset).b;
      vec3 col = vec3(r, g, b);
      float darkAmt = clamp(uFogDarkness, 0.0, 1.0);
      float vig = smoothstep(0.92, 0.24, r2);
      col *= mix(mix(0.68, 0.46, darkAmt), 1.0, vig);
      float hazeVeil = darkAmt * (0.04 + 0.14 * (1.0 - vig));
      col = mix(col, uFogTint * 1.15, hazeVeil);
      float grain = (hash12(vUv * 512.0 + fract(uTime * 17.3)) - 0.5) * 0.022;
      col += grain;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

interface EnemyEntity {
  id: string;
  type: EnemyType;
  refs: EnemyModelRefs;
  state: EnemyAIState;
  position: THREE.Vector3;
  patrolTarget: THREE.Vector3;
  homePosition: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  speed: number;
  detectRange: number;
  attackRange: number;
  damage: number;
  attackCooldown: number;
  stunTimer: number;
  searchTimer: number;
  lastKnownPlayerPos: THREE.Vector3;
  active: boolean;
  ambushTag?: string;
  isBoss: boolean;
  bossPhase: number;
  armArmorBroken: boolean;
  hollowExposed: boolean;
  dwellerEmerged: boolean;
  rangedCooldown: number;
  hitFlashTimer: number;
  stompCooldown: number;
  legDamaged: boolean;
  shriekCooldown: number;
  broodReleased: boolean;
  flankSign: number;
  huskCollapsed: boolean;
  prevYaw: number;
  burnDamageCooldown: number;
  hurtTwitchTimer: number;
  vocalTimer: number;
  regenCooldown: number;
  leapVel: THREE.Vector3;
  leapAirTimer: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  slopePitch: number;
  onStairs: boolean;
  onEscalator: boolean;
  escalatorSpeed: number;
  currentRamp: RampZone | null;
  breathCooldown: number;
  horrorTextureCooldown: number;
  neckState?: TitanforgedNeckState;
  tentacleState: TentaclePhysicsState;
  ai: MonsterAIRuntime;
  anim: MonsterAnimationState;
  corpseId?: string;
  ownerPlayerId?: string;
  ownerCallsign?: string;
  formerCharId?: CharacterId;
  primaryWeaponId?: WeaponId;
  secondaryWeaponId?: WeaponId;
  activeWeaponSlot?: 0 | 1;
  weaponMagAmmo?: number;
  weaponReserveAmmo?: number;
  secondaryMagAmmo?: number;
  secondaryReserveAmmo?: number;
  formerReloadTimer?: number;
  formerBurstCount?: number;
  hesitationState?: 'none' | 'hesitating' | 'overwhelmed';
  hesitationTimer?: number;
  hesitationDuration?: number;
  hesitationCooldown?: number;
  formerAlertStage?: number;
  formerMuzzleTimer?: number;
  formerWeaponRecoil?: number;
  limpSide?: -1 | 1;
  faction?: 'hostile_monster' | 'human_target' | 'infected_ally';
  infectionProgress?: number;
  pzTransformState?: NpcTransformationPhase;
  pzMutationRig?: NpcMutationRig;
}

interface ActiveCorpseEntity {
  record: FormerCorpseRecord;
  refs: EnemyModelRefs;
  position: THREE.Vector3;
  yaw: number;
  elapsed: number;
  stage: CorpseInfectionStage;
  gaspTimer: number;
  chokeTimer: number;
  screamFired: boolean;
  convulsion: CorpseConvulsionState;
}

interface RemotePlayerEntity {
  playerId: string;
  callsign: string;
  characterId: CharacterId;
  group: THREE.Group;
  armourState: ArmourSystemState;
  position: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  pose: FullBodyPoseState;
  lastTimestamp: number;
}

interface ShockwaveEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  center: THREE.Vector3;
  age: number;
  maxAge: number;
  maxRadius: number;
  kind: 'stomp' | 'crusher' | 'gravity';
  damage: number;
  hitChecked: boolean;
}

interface Projectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  damage: number;
  life: number;
  fromPlayer: boolean;
}

interface ImpactParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife?: number;
  isBlood?: boolean;
}

interface BloodPoolDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  age: number;
  maxScale: number;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLoreCollected: (loreId: string) => void;
  onCampaignSync?: (campaign: CampaignState) => void;
  onPauseRequested: () => void;
  onPlayerDied: () => void;
  onOpenEducation?: (entryId: string) => void;
  onOpenAdminMenu?: () => void;
  onMissionComplete: (
    finaleTitle: string,
    summary: string,
    stats?: ChapterStats,
    endingChoice?: EndingId
  ) => void;
}

export const SAVE_STORAGE_KEY = 'twhr_checkpoint_v1';

const BOSS_TYPES: Set<EnemyType> = new Set([
  'titanforged',
  'hollow_dweller',
  'forgemaster',
  'drowned_machine',
  'guardian',
  'helios_unit',
  'titan',
  'origin',
  'human_commander',
]);

const BOSS_DISPLAY_NAMES: Partial<Record<EnemyType, { name: string; subtitle: string }>> = {
  forgemaster: { name: 'THE FORGEMASTER', subtitle: 'SMELTER CRUCIBLE OVERLORD' },
  sentinel: { name: 'THE SENTINEL', subtitle: 'AEGIS-IX CORRUPTED COMBAT MECH' },
  harvester: { name: 'THE HARVESTER', subtitle: 'BIOMECHANICAL RECLAMATION CONSTRUCT' },
  drowned_machine: { name: 'THE DROWNED MACHINE', subtitle: 'SUBMERGED HYDRO-ELECTRIC CONSTRUCT' },
  guardian: { name: 'THE GUARDIAN', subtitle: 'APEX BIO-MECHANICAL ROOT WARDEN' },
  titan: { name: 'THE TITAN', subtitle: 'HEAVY ORBITAL CONSTRUCTION WALKER' },
  helios_unit: { name: 'HELIOS DEFENCE UNIT', subtitle: 'CORRUPTED MAINFRAME WARDEN' },
  origin: { name: 'THE ORIGIN', subtitle: 'FIRST SUBTERRANEAN CORE' },
  titanforged: { name: 'THE TITANFORGED', subtitle: 'BIOMECHANICAL SIEGE CONSTRUCT' },
  hollow_dweller: { name: 'THE HOLLOW DWELLER', subtitle: 'DETACHED PARASITIC CORE' },
  human_commander: { name: 'PURGE COMMANDER', subtitle: 'HEAVILY ARMORED GARRISON LEADER' },
};

export class FirstPersonGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: HorrorAudioEngine;
  private settings: GameSettings;
  private campaign: CampaignState;
  private missionDef: MissionDef;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private horrorPass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;
  private contextLost = false;
  private frameId = 0;
  private disposed = false;

  private world!: BuiltWorld;
  private missionId: string;
  private characterId: CharacterId;

  // Player Physics & Camera
  private playerPos = new THREE.Vector3(0, 0.25, 39.2);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private currentEyeHeight = 1.68;
  private grounded = true;
  private stepDist = 0;
  private landDip = 0;
  private hurtRoll = 0;
  private inZeroG = false;
  private inWater = false;

  // Player Survival & Stats
  private health = 100;
  private maxHealth = 100;
  private armor = 75;
  private maxArmor = 75;
  private stamina = 100;
  private medkits = 1;
  private salvageEarnedInLevel = 0;
  private keycards: string[] = [];
  private collectedLoreIds: string[] = [];
  private levelDocsFound = 0;
  private levelSecretsFound = 0;
  private inventory: InventoryItem[] = [];
  private enemiesDefeated = 0;
  private elapsedSeconds = 0;

  // Flashlight (Gun-Mounted SpotLight + Soft Surrounding Spill Light)
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private flashlightSpill!: THREE.PointLight;
  private flashlightAttachedToCam = false;
  private flashlightOn = true;
  private flashlightBattery = 100;

  // First-person Weapon Rig
  private fpRigs: [FirstPersonRigRefs, FirstPersonRigRefs] | null = null;
  private weaponStates: [WeaponRuntimeState, WeaponRuntimeState];
  private activeSlot: 0 | 1 = 0;
  private fireTimer = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.6;
  private recoilOffset = 0;
  private muzzleFlashTimer = 0;
  private switchAnimTimer = 0;
  private meleeAnimTimer = 0;
  private healAnimTimer = 0;
  private abilityAnimTimer = 0;
  private interactAnimTimer = 0;
  private deathAnimTimer = 0;
  private animState: PlayerActionAnimState = createPlayerActionAnimState();
  private localBodyPose: FullBodyPoseState = createFullBodyPoseState();

  // Stances, Vaulting, Knockdown, Wear & Directional Damage
  private isCrawling = false;
  private vaultTimer = 0;
  private vaultStartPos = new THREE.Vector3();
  private vaultEndPos = new THREE.Vector3();
  private knockdownTimer = 0;
  private playerWear = 0;
  private hurtDirectionDeg: number | null = null;
  private hurtDirTimer = 0;

  // Special Ability
  private abilityActive = false;
  private abilityActiveRemaining = 0;
  private abilityCooldownRemaining = 0;
  private droneMesh: THREE.Group | null = null;
  private droneZapTimer = 0;
  private pulseRingMesh: THREE.Mesh | null = null;
  private pulseRingLife = 0;
  private turretRefs: AutomatedTurretRefs | null = null;
  private turretPos = new THREE.Vector3();
  private turretRemaining = 0;
  private turretFireCooldown = 0;
  private turretFlashTimer = 0;
  private healingBeaconMesh: THREE.Group | null = null;
  private healingBeaconPos = new THREE.Vector3();
  private healingBeaconTimer = 0;

  // Companion NPCs, Story Transmissions & Operative Personality Quips
  private storyNpcGroups: THREE.Group[] = [];
  private npcLineIndices: Record<string, number> = {};
  private operativeQuip: { speaker: string; text: string; accentColor: string } | null = null;
  private operativeQuipTimer = 0;
  private quipCooldowns: Partial<Record<QuipCategory, number>> = {};
  private lastGlobalQuipAt = -10;
  private killStreakCount = 0;
  private killStreakTimer = 0;
  private drZeroSentMilestones = new Set<number>();

  // Input State
  private keys: Record<string, boolean> = {};
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private pointerLocked = false;
  private dragLookActive = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private ambientCreakTimer = 9.0;
  private fungusAudioTimer = 4.2;
  private readonly tmpFungusForward = new THREE.Vector3();
  private readonly tmpFungusRight = new THREE.Vector3();
  private paused = false;
  private isDead = false;
  private missionEnded = false;
  private touchMoveVec = { x: 0, y: 0 };

  // Mission Progression & Modals
  private missionStage = 0;
  private solvedPuzzles = new Set<string>();
  private activatedInteractables = new Set<string>();
  private drivesCollected = 0;
  private pumpsDrained = 0;
  private activePuzzleId: string | null = null;
  private activePuzzleTarget: InteractableObject | null = null;
  private generatorChallenges = new Map<string, GeneratorChallengeState>();
  private usedGeneratorSignatures = new Set<string>();
  private workbenchOpen = false;
  private endingChoiceOpen = false;

  private powerRestored = false;
  private gateUnlocked = false;
  private gateOpenAnim = 0;
  private apcOpenAnim = 0;
  private terminalAccessed = false;
  private finaleTimer = -1;
  private objectiveTitle = '';
  private objectiveDetail = '';
  private subObjectiveProgress: string | null = null;
  private objectiveTarget: { x: number; z: number } | null = null;
  private radioBanner: { speaker: string; text: string } | null = null;
  private radioBannerTimer = 0;
  private missionBanner: { title: string; objective: string; timer: number } | null = null;
  private chapterIntro: {
    number: number;
    title: string;
    region: string;
    subtitle: string;
    timer: number;
  } | null = null;
  private secretToast: { title: string; salvage: number; timer: number } | null = null;
  private introWakeupTimer = 0;
  private introDoorSpeed = 2.4;
  private hitMarkerTimer = 0;
  private hitMarkerCrit = false;
  private damageFlash = 0;
  private shakeIntensity = 0;
  private checkpointSavedTimer = 0;
  private knockbackVel = new THREE.Vector3();
  private bossWarningText: string | null = null;
  private bossWarningTimer = 0;
  private currentShadowSize = 512;
  private heartbeatPhase = 0;
  private heartbeatBpm = 68;
  private heartbeatIntensity = 0;
  private heartbeatPulse = 0;
  private heartbeatHealthStress = 0;
  private heartbeatThreatStress = 0;
  private lastHeartbeatAt = 0;
  private nearestThreatDistance: number | null = null;
  private proximityThreatDetected = false;
  private proximityThreatIntensity = 0;
  private proximityThreatCount = 0;
  private proximityAlertTimer = 0;
  private bodyCondition: BodyCondition = { head: 100, torso: 100, arms: 100, legs: 100 };
  private touchCrouch = false;
  private touchSprint = false;
  private radiationZones: RadiationZone[] = [];
  private radiationLevel = 0;
  private radiationMsv = 0.08;
  private radiationCpm = 18;
  private radiationSourceLabel: string | null = null;
  private lastGeigerClickAt = 0;
  private geigerClickTimer = 0.35;
  private geigerMuted = false;
  private radiationBurnTimer = 0;

  // Entities
  private enemies: EnemyEntity[] = [];
  private formerCorpses: ActiveCorpseEntity[] = [];
  private localPlayerIdentity!: LocalPlayerIdentity;
  private formerAlert: FormerHudAlert | null = null;
  private formerPersistTimer = 0;
  private formerLimpingStepFlag = false;
  private projectiles: Projectile[] = [];
  private particles: ImpactParticle[] = [];
  private bloodPools: BloodPoolDecal[] = [];
  private tracers: TracerBeam[] = [];
  private shockwaves: ShockwaveEffect[] = [];
  private sharedParticleGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private sharedBloodGeo = new THREE.SphereGeometry(0.052, 6, 5);
  private bloodPoolGeo = new THREE.PlaneGeometry(1, 1);
  private sharedProjectileGeo = new THREE.SphereGeometry(0.18, 8, 8);
  private fireSystem!: VolumetricFireSystem;
  private volumetricFog!: DynamicVolumetricFog;
  private worldHemiLights: THREE.HemisphereLight[] = [];
  private worldDirLights: THREE.DirectionalLight[] = [];
  private worldPointLights: THREE.PointLight[] = [];
  private worldDirBaseIntensities: number[] = [];
  private worldHemiBaseIntensities: number[] = [];
  private gridRoomLights: {
    light: THREE.PointLight;
    baseIntensity: number;
    baseColor: THREE.Color;
    phase: number;
    speed: number;
  }[] = [];
  private infectedGlowLights: THREE.PointLight[] = [];
  private readonly tmpCrimsonColor = new THREE.Color(0xdc2626);
  private readonly tmpEmberColor = new THREE.Color(0xea580c);
  private readonly tmpBrownoutColor = new THREE.Color(0xff9c52);
  private powerDipTimer = 0;
  private powerDipStrength = 0;
  private lastBrownoutSfxTime = -10;
  private hadFullPower = false;
  private baseFogDensity = 0.018;
  private baseFogColor = new THREE.Color(0x07090e);
  private currentLightLevel = 0.45;
  private currentDarknessFactor = 0.55;
  private readonly tmpLightPos = new THREE.Vector3();
  private readonly tmpFlashDir = new THREE.Vector3();
  private readonly tmpFogColor = new THREE.Color();
  private readonly tmpDarkFogTarget = new THREE.Color(0x04060b);
  private colossusNeckState = createTitanforgedNeckState();
  private distantNeckState = createTitanforgedNeckState();
  private colossusTentacles: TentaclePhysicsState | null = null;
  private distantTentacles: TentaclePhysicsState | null = null;
  private fireHazardCooldown = 0;
  private waterShockCooldown = 0;
  private navGrid: NavGrid | null = null;
  private soundBus = new SoundEventBus();
  private horrorAmbientTimer = 7.5;
  private lastHudPush = 0;
  private lastTime = performance.now();
  private forgeHitsCount = 0;

  // Educational Reader, Co-op Freeze & Objective Beacons
  private isCoopSession = false;
  private monsterNetSync = new MonsterNetSyncController();
  private playerNetSync = new PlayerNetSyncController();
  private remotePlayers = new Map<string, RemotePlayerEntity>();
  private educationOpenId: string | null = null;
  private educationFrozen = false;

  // Patient Zero (First Infected) Gameplay State
  private isPatientZeroMode = false;
  private pzMutationStage: 'HUMAN' | 'EARLY_MUTATION' | 'CARRIER' | 'APEX_HIVE' = 'CARRIER';
  private pzExposed = true;
  private pzInfectedCount = 0;
  private pzInfectedQuota = 0;
  private pzAlliedHordeCount = 0;
  private pzSporeCharges = 1;
  private pzSporeMaxCharges = 1;
  private pzSporeRechargeTimer = 0;
  private pzSporeRechargeTotal = 8.5;
  private pzPredatorSenseTimer = 0;
  private pzPounceCooldown = 0;
  private pzStealthState: 'HIDDEN' | 'CAUTIOUS' | 'SPOTTED' | 'HUNTED' = 'HIDDEN';
  private pzStealthVisibility = 0;
  private pzAmbushReady = false;
  private pzBossEliminated = false;
  private pzNpcTransformations = new Map<string, NpcTransformLifecycleRecord>();

  // Destructible 7-Piece Armour System & 3rd-Person Body Rig
  private armourState!: ArmourSystemState;
  private armourFragments: ArmourFragmentBody[] = [];
  private armourBanner: ArmourBreakBanner | null = null;
  private bodyArmourLost = false;
  private thirdPersonView = false;
  private playerBodyRig: THREE.Group | null = null;
  private bodyWalkPhase = 0;

  private beaconPool: {
    group: THREE.Group;
    beam: THREE.Mesh;
    ring: THREE.Mesh;
    marker: THREE.Mesh;
    beamMat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
    markerMat: THREE.MeshBasicMaterial;
  }[] = [];
  private beaconGeoBeam: THREE.CylinderGeometry | null = null;
  private beaconGeoRing: THREE.RingGeometry | null = null;
  private beaconGeoMarker: THREE.OctahedronGeometry | null = null;

  constructor(
    container: HTMLElement,
    characterId: CharacterId,
    missionId: string,
    settings: GameSettings,
    audio: HorrorAudioEngine,
    callbacks: EngineCallbacks,
    restoreSave?: CheckpointSave | null,
    introMode: 'none' | 'cutscene_end' | 'cutscene_skip' = 'none',
    campaignState?: CampaignState
  ) {
    const normCharId = normalizeCharacterId(characterId);
    this.container = container;
    this.characterId = normCharId;
    this.godModeActive = normCharId === 'god';
    this.localPlayerIdentity = getLocalPlayerIdentity(normCharId);
    this.missionId = missionId;
    this.settings = { ...settings };
    this.audio = audio;
    this.callbacks = callbacks;
    this.campaign = campaignState ? { ...campaignState } : loadCampaignState();
    this.missionDef = getMissionById(missionId) ?? MISSIONS[0];
    this.isPatientZeroMode = isPatientZeroMissionId(missionId) || normCharId === 'patient_zero';
    if (this.isPatientZeroMode) {
      const ch = getPatientZeroChapterNumber(this.missionId);
      const metrics = getChapterInfectionMetrics(ch);
      this.pzInfectedQuota = this.missionDef.infectedQuota ?? (6 + Math.floor(ch * 0.75));
      this.pzMutationStage = metrics.mutationStage;
      this.pzExposed = missionId !== 'pz_01';
      const sporeLvl = this.campaign.pzMutations?.sporeLevel ?? 0;
      this.pzSporeMaxCharges = 1 + Math.floor((sporeLvl + 1) / 2);
      this.pzSporeCharges = this.pzSporeMaxCharges;
      this.pzSporeRechargeTotal = Math.max(4.5, 9.0 - sporeLvl * 1.4);
    }

    const charDef = CHARACTERS[normCharId];
    this.maxHealth = charDef.stats.health;
    this.health = charDef.stats.health;
    this.maxArmor = charDef.stats.armor;
    this.armourState = createArmourSystemState(
      this.maxArmor,
      restoreSave && restoreSave.missionId === missionId ? restoreSave.armourState : undefined
    );
    this.armor = getTotalArmourDurability(this.armourState);
    this.bodyArmourLost = isBodyArmourLost(this.armourState);
    this.medkits = Math.max(1, this.campaign.medkits);
    this.collectedLoreIds = [...this.campaign.collectedLoreIds];

    const primId = charDef.primaryWeapon;
    const secId: WeaponId = this.campaign.equippedSecondary || 'pistol';
    const primDef = getUpgradedWeaponStats(primId, this.campaign.weaponUpgrades[primId]);
    const secDef = getUpgradedWeaponStats(secId, this.campaign.weaponUpgrades[secId]);

    const savedPrim = this.campaign.weaponAmmo[primId];
    const savedSec = this.campaign.weaponAmmo[secId];
    this.weaponStates = [
      {
        id: primId,
        ammoInMag: savedPrim ? Math.min(primDef.magSize, Math.max(1, savedPrim.mag)) : primDef.magSize,
        reserveAmmo: savedPrim
          ? Math.min(primDef.reserveMax, Math.max(primDef.magSize, savedPrim.reserve))
          : Math.floor(primDef.reserveMax * 0.8),
      },
      {
        id: secId,
        ammoInMag: savedSec ? Math.min(secDef.magSize, Math.max(1, savedSec.mag)) : secDef.magSize,
        reserveAmmo: savedSec
          ? Math.min(secDef.reserveMax, Math.max(secDef.magSize, savedSec.reserve))
          : Math.floor(secDef.reserveMax * 0.75),
      },
    ];

    this.syncInventoryList();

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.09).texture;
    this.scene.environmentIntensity = 0.18;
    pmrem.dispose();

    const aspect = w / h;
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, aspect, 0.08, 240);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.44, 0.9);
      this.composer.addPass(this.bloomPass);
      this.horrorPass = new ShaderPass(CinematicHorrorShader);
      this.composer.addPass(this.horrorPass);
      this.composer.addPass(new OutputPass());
    }

    this.textures = createProceduralTextures(this.renderer);

    // Setup Gun-Mounted Flashlight + Soft Surrounding Spill Light
    this.flashlight = new THREE.SpotLight(0xfff6e8, 9.2, 62, Math.PI / 4.2, 0.58, 1.35);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.normalBias = 0.02;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlight.target = this.flashlightTarget;

    this.flashlightSpill = new THREE.PointLight(0xffdcb8, 2.4, 13.5, 1.65);
    this.flashlightSpill.position.set(0.08, -0.08, -0.35);
    this.camera.add(this.flashlightSpill);

    // Build first-person weapon rigs attached to camera
    const primRig = buildFirstPersonRig(this.characterId, primId, this.textures);
    const secRig = buildFirstPersonRig(this.characterId, secId, this.textures);
    secRig.root.visible = false;
    this.camera.add(primRig.root);
    this.camera.add(secRig.root);
    this.fpRigs = [primRig, secRig];
    this.attachFlashlightToActiveRig(false);

    // Full-body operative rig for 3rd-person view & armour destruction animations
    this.playerBodyRig = buildFullBodyCharacter(this.characterId, this.textures);
    this.playerBodyRig.visible = false;
    this.scene.add(this.playerBodyRig);

    // Pooled dynamic rim lights for nearest living infected monsters
    for (let i = 0; i < 3; i++) {
      const glow = new THREE.PointLight(0xdc2626, 0, 11.5, 1.65);
      glow.name = '__infectedGlow';
      this.scene.add(glow);
      this.infectedGlowLights.push(glow);
    }

    // Build Mission World for all 12 campaign chapters + bonus Crucible arena
    this.buildSelectedWorld(introMode, restoreSave);
    this.navGrid = new NavGrid(this.world.colliders, this.world.destructibleBarricades, this.world.ramps);

    // Initialize Volumetric Fire, Smoke, Wind & Rain System
    const enableRain =
      missionId === 'mission_01' ||
      missionId === 'mission_04' ||
      missionId === 'mission_09' ||
      missionId === 'mission_crucible';
    this.fireSystem = new VolumetricFireSystem(
      this.scene,
      this.textures,
      this.world.fireEmitters,
      this.world.sparkEmitters,
      enableRain
    );
    if (this.world.horizonColossusRefs) {
      this.colossusTentacles = createTentaclePhysicsState(this.world.horizonColossusRefs);
    }
    if (this.world.distantTitan) {
      this.distantTentacles = createTentaclePhysicsState(this.world.distantTitan);
    }

    // Spawn Enemies
    this.spawnEnemies();

    // Initialize Dynamic Light-Reactive Volumetric Fog
    this.initDynamicVolumetricFog();

    // Apply initial Graphics Quality preset
    this.applyGraphicsQuality();

    // Restore Checkpoint if requested
    if (restoreSave && restoreSave.missionId === missionId) {
      this.applyCheckpoint(restoreSave);
      this.navGrid?.rebuild(this.world.colliders, this.world.destructibleBarricades, this.world.ramps);
    }

    // Restore persistent fallen player corpses / risen Formers in this mission
    this.restorePersistedFormerCorpses();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z
    );
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.pushHud(true);
    if (!restoreSave) {
      window.setTimeout(() => {
        if (!this.disposed && !this.isDead && !this.missionEnded) {
          this.triggerQuip('deploy', 20);
        }
      }, introMode === 'cutscene_end' ? 3200 : 1800);
    }
    this.lastTime = performance.now();
    this.loop();
  }

  private buildSelectedWorld(
    introMode: 'none' | 'cutscene_end' | 'cutscene_skip',
    restoreSave?: CheckpointSave | null
  ): void {
    this.pzNpcTransformations.clear();
    if (isPatientZeroMissionId(this.missionId)) {
      this.world = buildPatientZeroLevelWorld(this.missionId, this.scene, this.textures);
      if (this.world.spawnPosition) {
        this.playerPos.copy(this.world.spawnPosition);
      }
      this.playerYaw = this.world.spawnYaw ?? 0;
      if (this.missionId === 'pz_01') {
        this.pzExposed = false;
        this.pzMutationStage = 'HUMAN';
        this.missionStage = 0;
        this.objectiveTitle = 'INSPECT METEOR SAMPLE POD';
        this.objectiveDetail =
          'You are technician Daniel Vance. Walk to the glowing Meteor Canister in Bay A (0, -8) and press [E].';
        this.objectiveTarget = { x: 0, z: -8 };
        this.showRadio(
          'SECTOR ZERO OVERSEER',
          'Daniel, Bay A pressure is spiking red. Check the meteoric containment tube right ahead.'
        );
      } else {
        this.pzExposed = true;
        this.missionStage = 1;
        this.objectiveTitle = `INFECT HOSTS (0 / ${this.pzInfectedQuota})`;
        this.objectiveDetail =
          'Hold [C] to Stealth Stalk, [LMB] Claw Strike / Ambush Latch, [Q] Spore Burst, [RMB] Predator Sense + Pounce.';
        this.objectiveTarget = { x: 0, z: -28 };
        this.subObjectiveProgress = `INFECTED: 0 / ${this.pzInfectedQuota}`;
        this.showRadio(
          'HIVE RESONANCE',
          `${this.missionDef.title} — Turn living humans into your infected pack.`
        );
      }
      addEducationalWorldObjects(this.missionId, this.scene, this.world);
      this.radiationZones = [...(this.world.radiationZones ?? [])];
      this.initObjectiveBeacons();
      this.chapterIntro = {
        number: this.missionDef.number,
        title: this.missionDef.title,
        region: this.missionDef.region,
        subtitle: `PATIENT ZERO // TARGETS: ${this.missionDef.primaryMonster}`,
        timer: 4.5,
      };
      return;
    }

    switch (this.missionId) {
      case 'mission_crucible': {
        this.world = buildTitanforgedArenaWorld(this.scene, this.textures);
        this.playerPos.set(0, 0.05, 24);
        this.playerYaw = 0;
        this.missionStage = 10;
        this.objectiveTitle = 'ELIMINATE THE TITANFORGED';
        this.objectiveDetail =
          'Target the segmented Blood Worm Head and shatter chest armor to expose The Hollow.';
        this.objectiveTarget = { x: 0, z: -20 };
        this.showRadio('TACTICAL UPLINK', 'Seismic anomaly confirmed. Heavy biomechanical siege platform ahead.');
        this.audio.setBossMusic(true);
        break;
      }
      case 'mission_02': {
        this.world = buildLevel2World(this.scene, this.textures);
        this.setupLevelStart(
          'RESTORE ESTATE POWER & ACCESS',
          'Restore Breaker B-2 (-20, -6), retrieve the Estate Master Key (20, -8), calibrate the substation relay (-20, -24), and unlock the villa gate.',
          { x: -20, z: -6 },
          'Spore concentration rising through the overgrown gardens. Watch the villa balconies for THE CRAWLER.'
        );
        break;
      }
      case 'mission_03': {
        this.world = buildLevel3World(this.scene, this.textures);
        this.setupLevelStart(
          'RECOVER THREE RESEARCH DRIVES',
          'Locate all 3 encrypted research drives inside The Dead Mall concourse before unlocking the central security vault.',
          { x: -20, z: -12 },
          'Stay silent when THE WATCHER sweeps the retail concourse. Drives remaining: 3.'
        );
        this.subObjectiveProgress = 'DRIVES: 0 / 3';
        break;
      }
      case 'mission_04': {
        this.world = buildLevel4World(this.scene, this.textures);
        this.setupLevelStart(
          'SECURE TRANSPORT & COMMS TOWER',
          'Secure the military transport (-20, -68) and calibrate the emergency comms tower (18, -74) across the construction zone.',
          { x: -20, z: -68 },
          'Tower crane and scaffolding active. Avoid THE HUNTER along the lower deck.'
        );
        this.subObjectiveProgress = 'OBJECTIVES: 0 / 2';
        break;
      }
      case 'mission_05': {
        this.world = buildLevel5World(this.scene, this.textures);
        this.setupLevelStart(
          'BALANCE SUBTERRANEAN CRUCIBLE',
          'Solve the metro pressure lock (0, -25) to enter the Smelter Arena and defeat THE FORGEMASTER. Use Purge Valves (-20/+20, -64) to melt its armor!',
          { x: 0, z: -25 },
          'Underground metro and foundry lines have gone feral. Thermal surge detected beyond the platform.'
        );
        break;
      }
      case 'mission_06': {
        this.world = buildLevel6World(this.scene, this.textures);
        this.setupLevelStart(
          'BYPASS FORGOTTEN LABORATORY SECURITY',
          'Solve the research security override (14, -26) to breach the hangar and neutralize THE SENTINEL combat mech.',
          { x: 14, z: -26 },
          'Classified research telemetry ahead. Cryo containment breach confirmed.'
        );
        break;
      }
      case 'mission_07': {
        this.world = buildLevel7World(this.scene, this.textures);
        this.setupLevelStart(
          'POWER & DRAIN THE IRON GRAVEYARD',
          'Solve the sump flow equation (-12, 8), then activate all 3 Drain Pumps to drain the tank graveyard and weaken THE DROWNED MACHINE.',
          { x: -12, z: 8 },
          'Coolant water carries lethal charge until sump pumps clear the flooded proving grounds.'
        );
        this.subObjectiveProgress = 'BAYS DRAINED: 0 / 3';
        break;
      }
      case 'mission_08': {
        this.world = buildLevel8World(this.scene, this.textures);
        this.setupLevelStart(
          'NEUTRALIZE METEOR CRATER RESONANCE',
          'Solve the neural damper (0, -23) to enter Ground Zero crater and slay THE GUARDIAN.',
          { x: 0, z: -23 },
          'Massive impact crater detected. Metallic root networks pulse with 4.18 Hz signals.'
        );
        break;
      }
      case 'mission_09': {
        this.world = buildLevel9World(this.scene, this.textures);
        this.setupLevelStart(
          'ELIMINATE THE TITANFORGED',
          'Solve the orbital ignition bus (12, -25) to reach the Ares-IX launch apron and destroy THE TITAN.',
          { x: 12, z: -25 },
          'Ares-IX booster remains on the pad. Heavy biomechanical siege platform active on apron.'
        );
        break;
      }
      case 'mission_10': {
        this.world = buildLevel10World(this.scene, this.textures);
        this.setupLevelStart(
          'SEVER THE FINAL SIGNAL',
          'Sever the 18-meter dish azimuth lock (0, -25) and destroy the HELIOS DEFENCE UNIT inside the satellite bunker.',
          { x: 0, z: -25 },
          'HELIOS main array dish carrier lock is at 99%. Storm conditions critical—shut down its internal guardian.'
        );
        break;
      }
      case 'mission_11': {
        this.world = buildLevel11World(this.scene, this.textures);
        this.setupLevelStart(
          'RESTART AETHER STATION REACTOR',
          'Restart the orbital reactor (0, -25), navigate the zero-gravity ring, and retrieve the deep-space interferometry tape.',
          { x: 0, z: -25 },
          'Hull breach in Ring B. Gravity stabilizers offline—watch for THE VOID WALKER.'
        );
        break;
      }
      case 'mission_12': {
        this.world = buildLevel12World(this.scene, this.textures);
        this.setupLevelStart(
          'UNLOCK CHAMBER ZERO SANCTUM',
          'Align the Spire Key (0, -19), defeat THE ORIGIN, and access the Master HELIOS Control Spire.',
          { x: 0, z: -19 },
          'Four kilometers beneath Earth. The signal ends—or begins—right here.'
        );
        break;
      }
      case 'mission_01':
      default: {
        this.world = buildMissionOneWorld(this.scene, this.textures);
        this.playerPos.set(0, 0.25, 38.0);
        this.playerYaw = 0;
        this.objectiveTitle = 'ESCAPE THE TRANSPORT';
        this.objectiveDetail = 'Open the APC emergency breach hatch (E) and step into New Eden.';
        this.objectiveTarget = { x: 0, z: 34 };

        if ((introMode === 'cutscene_end' || introMode === 'cutscene_skip') && !restoreSave) {
          const hatch = this.world.interactables.find((i) => i.id === 'apc_hatch');
          if (hatch) hatch.consumed = true;
          if (this.world.apcColliderIndex !== undefined) {
            this.world.colliders[this.world.apcColliderIndex].maxY = -10;
          }
          this.missionStage = 1;
          this.objectiveTitle = 'MISSION 01: THE QUARANTINE ZONE';
          this.objectiveDetail =
            'Restore generator power (-16, -22), take the Checkpoint Keycard (12.8, -14), and reach the HELIOS terminal.';
          this.objectiveTarget = { x: 0, z: -26 };
          this.missionBanner = {
            title: 'MISSION 01: THE QUARANTINE ZONE',
            objective: 'OBJECTIVE: Find an entrance to the underground research facility.',
            timer: introMode === 'cutscene_end' ? 8.5 : 6.5,
          };

          if (introMode === 'cutscene_end') {
            this.currentEyeHeight = 0.92;
            this.playerPitch = -0.04;
            this.introWakeupTimer = 1.4;
            this.apcOpenAnim = 0.01;
            this.introDoorSpeed = 0.28;
            this.audio.playDoorHydraulicOpen();
          } else {
            this.apcOpenAnim = 0.25;
            this.introDoorSpeed = 1.6;
          }
        } else {
          this.showRadio('EMERGENCY CHANNEL // BROKEN', 'All remaining units... New Eden has fallen... stay away from infected machinery.');
          this.audio.playRadioStatic();
        }
        break;
      }
    }

    addEducationalWorldObjects(this.missionId, this.scene, this.world);
    this.spawnStoryNpcsAndHarvesters();
    this.radiationZones = [
      ...(this.world.radiationZones ?? []),
      ...(LEVEL_RADIATION_ZONES[this.missionId] ?? []),
    ];
    this.initObjectiveBeacons();

    if (this.missionId !== 'mission_01') {
      this.chapterIntro = {
        number: this.missionDef.number,
        title: this.missionDef.title,
        region: this.missionDef.region,
        subtitle: `PRIMARY THREAT: ${this.missionDef.primaryMonster}`,
        timer: 4.5,
      };
    } else if (introMode === 'none') {
      this.chapterIntro = {
        number: 1,
        title: this.missionDef.title,
        region: this.missionDef.region,
        subtitle: 'PRIMARY THREAT: THE SCRAPPER',
        timer: 4.0,
      };
    }
  }

  private spawnStoryNpcsAndHarvesters(): void {
    const addStoryNpc = (
      npcId: 'raven_09' | 'vex',
      label: string,
      x: number,
      z: number,
      yaw = 0
    ) => {
      const y = this.groundHeightAt(x, z, 0, 1.0);
      const pos = new THREE.Vector3(x, y, z);
      // Avoid clipping inside solid colliders
      const clear = this.resolveHorizontalCollision(pos.x, pos.z, pos.y, 0.7, 1.8);
      pos.x = clear.x;
      pos.z = clear.z;
      const model = buildStoryCharacterModel(npcId, this.textures);
      model.position.copy(pos);
      model.rotation.y = yaw;
      this.scene.add(model);
      this.storyNpcGroups.push(model);
      this.world.interactables.push({
        id: `npc_${npcId}_${this.missionId}`,
        kind: 'npc_ally',
        npcId,
        label,
        mesh: model,
        position: pos.clone().add(new THREE.Vector3(0, 1.3, 0)),
        radius: 3.1,
        consumed: false,
      });
    };

    if (this.missionId === 'mission_01') {
      addStoryNpc('raven_09', 'TALK TO RAVEN-09 // HACKING UNIT', -5.2, -24.2, 0.45);
    } else if (this.missionId === 'mission_02') {
      addStoryNpc('vex', 'SPEAK WITH VEX // OVERWATCH SCOUT', 7.8, 7.5, -0.7);
    } else if (this.missionId === 'mission_04') {
      addStoryNpc('raven_09', 'TALK TO RAVEN-09 // RECON DRONE', 4.5, -14.0, -0.4);
      this.world.enemySpawns.push({
        id: 'harvester_m4_yard',
        type: 'harvester',
        position: new THREE.Vector3(-12, 0, -52),
        patrolTarget: new THREE.Vector3(8, 0, -52),
        initiallyActive: true,
      });
    } else if (this.missionId === 'mission_05') {
      addStoryNpc('vex', 'SPEAK WITH VEX // SNIPER SUPPORT', -6.2, -16.0, 0.5);
      this.world.enemySpawns.push({
        id: 'harvester_m5_smelter',
        type: 'harvester',
        position: new THREE.Vector3(9, 0, -46),
        patrolTarget: new THREE.Vector3(-9, 0, -46),
        initiallyActive: true,
      });
    } else if (this.missionId === 'mission_08') {
      addStoryNpc('vex', 'SPEAK WITH VEX // CRATER RECON', 6.5, -11.5, -0.6);
    } else if (this.missionId === 'mission_10') {
      addStoryNpc('raven_09', 'TALK TO RAVEN-09 // TELEMETRY NODE', 5.2, -16.0, -0.5);
    } else if (this.missionId === 'mission_crucible') {
      this.world.enemySpawns.push({
        id: 'harvester_crucible_escort',
        type: 'harvester',
        position: new THREE.Vector3(12, 0, -14),
        patrolTarget: new THREE.Vector3(-12, 0, -14),
        initiallyActive: true,
      });
    }
  }

  private setupLevelStart(
    objTitle: string,
    objDetail: string,
    target: { x: number; z: number } | null,
    radioMsg: string
  ): void {
    if (this.world.spawnPosition) {
      this.playerPos.copy(this.world.spawnPosition);
    } else {
      this.playerPos.set(0, 0.05, 18);
    }
    this.playerYaw = this.world.spawnYaw ?? 0;
    this.missionStage = 0;
    this.objectiveTitle = objTitle;
    this.objectiveDetail = objDetail;
    this.objectiveTarget = target;
    this.showRadio(`UNIT 09 // CH.${String(this.missionDef.number).padStart(2, '0')}`, radioMsg);
    this.audio.playRadioStatic();
  }

  private applyCheckpoint(save: CheckpointSave): void {
    this.playerPos.set(save.playerPos.x, save.playerPos.y, save.playerPos.z);
    this.playerYaw = save.playerYaw;
    this.health = Math.max(25, save.health);
    this.armourState = createArmourSystemState(this.maxArmor, save.armourState);
    this.armor = save.armourState ? getTotalArmourDurability(this.armourState) : save.armor;
    this.bodyArmourLost = isBodyArmourLost(this.armourState);
    this.medkits = Math.max(save.medkits, this.medkits);
    this.flashlightBattery = save.flashlightBattery;
    this.powerRestored = save.powerRestored;
    this.gateUnlocked = save.gateUnlocked;
    this.terminalAccessed = save.terminalAccessed;
    this.keycards = [...save.keycards];
    this.collectedLoreIds = Array.from(new Set([...this.collectedLoreIds, ...save.collectedLoreIds]));
    this.missionStage = save.missionStage;

    save.solvedPuzzleIds?.forEach((pid) => this.solvedPuzzles.add(pid));
    save.activatedInteractables?.forEach((iid) => {
      this.activatedInteractables.add(iid);
      const item = this.world.interactables.find((it) => it.id === iid);
      if (item) {
        item.consumed = true;
        if (item.doorId) this.openDynamicDoor(item.doorId);
        if (item.waterSectionId) {
          const ws = this.world.waterSections?.find((w) => w.state.id === item.waterSectionId);
          if (ws) {
            ws.state.targetY = ws.state.drainedY;
            ws.state.currentY = ws.state.drainedY;
            ws.mesh.position.y = ws.state.drainedY;
          }
          this.pumpsDrained += 1;
        }
      }
    });

    if (this.missionId === 'mission_01') {
      if (this.missionStage >= 1 && this.world.apcColliderIndex !== undefined) {
        this.world.colliders[this.world.apcColliderIndex].maxY = -10;
        if (this.world.apcDoorLeft) this.world.apcDoorLeft.rotation.y = 1.52;
        if (this.world.apcDoorRight) this.world.apcDoorRight.rotation.y = -1.52;
        this.apcOpenAnim = 1;
      }
      if (this.gateUnlocked && this.world.gateColliderIndex !== undefined) {
        this.world.colliders[this.world.gateColliderIndex].maxY = -10;
        this.gateOpenAnim = 1;
      }
    }
    this.syncInventoryList();
  }

  private saveCheckpoint(checkpointId: string): void {
    const save: CheckpointSave = {
      missionId: this.missionId,
      characterId: this.characterId,
      checkpointId,
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      playerYaw: this.playerYaw,
      health: this.health,
      armor: Math.round(this.armor),
      armourState: serializeArmourState(this.armourState),
      medkits: this.medkits,
      flashlightBattery: this.flashlightBattery,
      powerRestored: this.powerRestored,
      gateUnlocked: this.gateUnlocked,
      terminalAccessed: this.terminalAccessed,
      keycards: [...this.keycards],
      collectedLoreIds: [...this.collectedLoreIds],
      solvedPuzzleIds: Array.from(this.solvedPuzzles),
      activatedInteractables: Array.from(this.activatedInteractables),
      missionStage: this.missionStage,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
      this.checkpointSavedTimer = 3.0;
    } catch {
      // ignore storage quota
    }
    this.syncCampaignToStorage();
  }

  private syncCampaignToStorage(): void {
    this.campaign.medkits = this.medkits;
    this.campaign.collectedLoreIds = Array.from(
      new Set([...this.campaign.collectedLoreIds, ...this.collectedLoreIds])
    );
    this.weaponStates.forEach((ws) => {
      this.campaign.weaponAmmo[ws.id] = { mag: ws.ammoInMag, reserve: ws.reserveAmmo };
    });
    saveCampaignState(this.campaign);
    this.callbacks.onCampaignSync?.({ ...this.campaign });
  }

  private spawnEnemies(): void {
    const diffMult =
      this.settings.difficulty === 'nightmare'
        ? 1.35
        : this.settings.difficulty === 'survivor'
          ? 0.78
          : 1.0;
    const threatScale = 0.85 + 0.15 * (this.missionDef.levelThreatMult ?? 1.0);

    const baseStats: Record<
      EnemyType,
      { hp: number; speed: number; detect: number; range: number; dmg: number }
    > = {
      crawler: { hp: 70, speed: 6.1, detect: 21, range: 2.0, dmg: 12 },
      stalker: { hp: 115, speed: 4.9, detect: 24, range: 2.4, dmg: 18 },
      brute_enemy: { hp: 230, speed: 3.1, detect: 18, range: 2.8, dmg: 25 },
      sentinel: { hp: 240, speed: 3.5, detect: 32, range: 22.0, dmg: 16 },
      screamer: { hp: 85, speed: 4.2, detect: 28, range: 13.0, dmg: 10 },
      carrier: { hp: 260, speed: 2.4, detect: 20, range: 2.9, dmg: 20 },
      harvester: { hp: 380, speed: 4.3, detect: 28, range: 3.1, dmg: 26 },
      titan: { hp: 920, speed: 2.8, detect: 38, range: 5.0, dmg: 32 },
      titanforged: { hp: 1400, speed: 3.3, detect: 60, range: 28.0, dmg: 22 },
      hollow_dweller: { hp: 480, speed: 6.4, detect: 65, range: 2.9, dmg: 24 },
      scrapper: { hp: 155, speed: 4.2, detect: 24, range: 2.6, dmg: 20 },
      watcher: { hp: 195, speed: 3.7, detect: 30, range: 2.9, dmg: 24 },
      hunter: { hp: 230, speed: 5.8, detect: 30, range: 2.7, dmg: 22 },
      forgemaster: { hp: 1150, speed: 2.7, detect: 42, range: 4.6, dmg: 28 },
      drowned_machine: { hp: 1050, speed: 3.0, detect: 42, range: 18.0, dmg: 22 },
      broodmind: { hp: 260, speed: 2.1, detect: 28, range: 14.0, dmg: 15 },
      guardian: { hp: 1280, speed: 3.1, detect: 44, range: 4.8, dmg: 29 },
      helios_unit: { hp: 1180, speed: 3.4, detect: 46, range: 24.0, dmg: 20 },
      void_walker: { hp: 215, speed: 4.8, detect: 32, range: 16.0, dmg: 19 },
      origin: { hp: 1650, speed: 3.2, detect: 52, range: 26.0, dmg: 25 },
      the_former: { hp: 295, speed: 4.4, detect: 32, range: 22.0, dmg: 18 },
      human_civilian: { hp: 55, speed: 4.5, detect: 16, range: 1.8, dmg: 4 },
      human_scientist: { hp: 65, speed: 4.3, detect: 18, range: 1.8, dmg: 6 },
      human_guard: { hp: 105, speed: 4.2, detect: 24, range: 18.0, dmg: 10 },
      human_heavy: { hp: 190, speed: 3.4, detect: 24, range: 17.0, dmg: 14 },
      human_commander: { hp: 460, speed: 4.0, detect: 28, range: 20.0, dmg: 17 },
    };

    this.world.enemySpawns.forEach((sp, idx) => {
      const refs = buildEnemyModel(sp.type, this.textures);
      const spawnSample = sampleFloorHeight(this.world.ramps, sp.position.x, sp.position.z, sp.position.y, 0.85);
      const groundedSpawnPos = new THREE.Vector3(sp.position.x, spawnSample.y, sp.position.z);
      refs.group.position.copy(groundedSpawnPos);
      refs.group.visible = sp.initiallyActive;
      this.scene.add(refs.group);

      const st = baseStats[sp.type];
      const profile = MONSTER_PROFILES[sp.type];
      const isBoss = Boolean(sp.isBoss || BOSS_TYPES.has(sp.type));
      const mult = isBoss ? diffMult : diffMult * threatScale;
      const bossHpBoost = sp.type === 'sentinel' && isBoss ? 3.2 : 1.0;

      this.enemies.push({
        id: sp.id,
        type: sp.type,
        refs,
        state: 'PATROL',
        position: groundedSpawnPos.clone(),
        patrolTarget: sp.patrolTarget.clone(),
        homePosition: groundedSpawnPos.clone(),
        yaw: 0,
        health: Math.round(st.hp * mult * bossHpBoost),
        maxHealth: Math.round(st.hp * mult * bossHpBoost),
        speed: st.speed,
        detectRange: Math.max(st.detect, profile.visionRange),
        attackRange: st.range,
        damage: Math.round(st.dmg * diffMult * (isBoss ? 1.0 : 0.9 + 0.1 * threatScale)),
        attackCooldown: 0,
        stunTimer: 0,
        searchTimer: 0,
        lastKnownPlayerPos: groundedSpawnPos.clone(),
        active: sp.initiallyActive,
        ambushTag: sp.ambushTag,
        isBoss,
        bossPhase: 1,
        armArmorBroken: false,
        hollowExposed: false,
        dwellerEmerged: false,
        rangedCooldown: 1.5,
        hitFlashTimer: 0,
        stompCooldown: 0.7,
        legDamaged: false,
        shriekCooldown: 1.0,
        broodReleased: false,
        flankSign: idx % 2 === 0 ? 1 : -1,
        huskCollapsed: false,
        prevYaw: 0,
        burnDamageCooldown: 0,
        hurtTwitchTimer: 0,
        vocalTimer: 0,
        regenCooldown: 7.0,
        leapVel: new THREE.Vector3(),
        leapAirTimer: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        grounded: true,
        slopePitch: 0,
        onStairs: spawnSample.onStairs,
        onEscalator: spawnSample.onEscalator,
        escalatorSpeed: spawnSample.escalatorSpeed,
        currentRamp: spawnSample.ramp,
        breathCooldown: 2.2 + Math.random() * 4.5,
        horrorTextureCooldown: 3.5 + Math.random() * 5.0,
        neckState:
          sp.type === 'titanforged' ||
          sp.type === 'titan' ||
          sp.type === 'forgemaster' ||
          sp.type === 'guardian' ||
          sp.type === 'origin'
            ? createTitanforgedNeckState()
            : undefined,
        tentacleState: createTentaclePhysicsState(refs),
        ai: createMonsterAIRuntime(groundedSpawnPos, isBoss),
        anim: createMonsterAnimState(),
        faction: sp.type.startsWith('human_') ? 'human_target' : 'hostile_monster',
        infectionProgress: 0,
      });
    });
  }

  private spawnRuntimeEnemy(type: EnemyType, pos: THREE.Vector3, healthOverride?: number): EnemyEntity {
    const diffMult =
      this.settings.difficulty === 'nightmare' ? 1.35 : this.settings.difficulty === 'survivor' ? 0.78 : 1.0;
    const radius = this.getEnemyCollisionRadius(type);
    const groundY = this.groundHeightAt(pos.x, pos.z, pos.y, 0.85);
    const resolved = this.resolveHorizontalCollision(pos.x, pos.z, groundY, radius);
    const spawnPos = new THREE.Vector3(resolved.x, groundY, resolved.z);

    const refs = buildEnemyModel(type, this.textures);
    refs.group.position.copy(spawnPos);
    if (type === 'crawler') refs.group.scale.setScalar(0.82);
    this.scene.add(refs.group);

    const isDweller = type === 'hollow_dweller';
    const hp = healthOverride ?? Math.round((isDweller ? 480 : 52) * diffMult);
    const ent: EnemyEntity = {
      id: `${type}_dyn_${Math.random().toString(36).slice(2, 7)}`,
      type,
      refs,
      state: 'CHASE',
      position: spawnPos.clone(),
      patrolTarget: this.playerPos.clone(),
      homePosition: spawnPos.clone(),
      yaw: 0,
      health: hp,
      maxHealth: hp,
      speed: isDweller ? 7.2 : 6.8,
      detectRange: isDweller ? 65 : 28,
      attackRange: isDweller ? 3.2 : 2.0,
      damage: Math.round((isDweller ? 24 : 10) * diffMult),
      attackCooldown: 0.4,
      stunTimer: 0,
      searchTimer: 0,
      lastKnownPlayerPos: this.playerPos.clone(),
      active: true,
      isBoss: isDweller,
      bossPhase: isDweller ? 4 : 1,
      armArmorBroken: false,
      hollowExposed: true,
      dwellerEmerged: true,
      rangedCooldown: 1.5,
      hitFlashTimer: 0,
      stompCooldown: 0.8,
      legDamaged: false,
      shriekCooldown: 2,
      broodReleased: true,
      flankSign: Math.random() > 0.5 ? 1 : -1,
      huskCollapsed: false,
      prevYaw: 0,
      burnDamageCooldown: 0,
      hurtTwitchTimer: 0,
      vocalTimer: 0,
      regenCooldown: 9.0,
      leapVel: new THREE.Vector3(),
      leapAirTimer: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      slopePitch: 0,
      onStairs: false,
      onEscalator: false,
      escalatorSpeed: 0,
      currentRamp: null,
      breathCooldown: 2.0 + Math.random() * 3.5,
      horrorTextureCooldown: 3.0 + Math.random() * 4.5,
      neckState:
        type === 'titanforged' ||
        type === 'titan' ||
        type === 'forgemaster' ||
        type === 'guardian' ||
        type === 'origin'
          ? createTitanforgedNeckState()
          : undefined,
      tentacleState: createTentaclePhysicsState(refs),
      ai: createMonsterAIRuntime(spawnPos, isDweller),
      anim: createMonsterAnimState(),
    };
    this.enemies.push(ent);
    return ent;
  }

  private restorePersistedFormerCorpses(): void {
    const records = getActiveMissionCorpses(this.missionId);
    for (const rec of records) {
      if (rec.stage === 'resurrected') {
        this.spawnFormerFromCorpse(rec, false);
      } else if (rec.stage !== 'defeated') {
        this.spawnPersistentCorpseEntity(rec);
      }
    }
  }

  private spawnPersistentCorpseEntity(record: FormerCorpseRecord): void {
    if (this.formerCorpses.some((c) => c.record.corpseId === record.corpseId)) return;
    while (this.formerCorpses.length >= MAX_ACTIVE_FORMERS_PER_MISSION) {
      const oldest = this.formerCorpses.shift();
      if (oldest) {
        this.scene.remove(oldest.refs.group);
        this.disposeObject3D(oldest.refs.group);
      }
    }
    const groundY = this.groundHeightAt(record.position.x, record.position.z, record.position.y, 0.9);
    const pos = new THREE.Vector3(record.position.x, groundY, record.position.z);
    const refs = buildFormerAndCorpseModel(
      record.characterId,
      record.loadout.primaryId,
      record.loadout.secondaryId,
      record.suitWear,
      this.textures,
      record.limpSide,
      { destroyedChest: record.destroyedChest, destroyedBack: record.destroyedBack }
    );
    refs.group.position.copy(pos);
    refs.group.rotation.y = record.yaw;
    this.scene.add(refs.group);

    this.formerCorpses.push({
      record,
      refs,
      position: pos,
      yaw: record.yaw,
      elapsed: record.stageElapsed,
      stage: record.stage,
      gaspTimer: 1.1 + Math.random() * 1.1,
      chokeTimer: 1.0 + Math.random() * 0.9,
      screamFired: record.stage === 'screaming_rise',
      convulsion: createCorpseConvulsionState(record.infectionProgress),
    });
  }

  private spawnFormerFromCorpse(record: FormerCorpseRecord, showAlert: boolean): EnemyEntity | null {
    const existing = this.enemies.find((e) => e.corpseId === record.corpseId);
    if (existing) return existing;

    const diffMult =
      this.settings.difficulty === 'nightmare' ? 1.35 : this.settings.difficulty === 'survivor' ? 0.78 : 1.0;
    const threatScale = 0.85 + 0.15 * (this.missionDef.levelThreatMult ?? 1.0);
    const groundY = this.groundHeightAt(record.position.x, record.position.z, record.position.y, 0.9);
    const resolved = this.resolveHorizontalCollision(record.position.x, record.position.z, groundY, 0.52);
    const spawnPos = new THREE.Vector3(resolved.x, groundY, resolved.z);

    const refs = buildFormerAndCorpseModel(
      record.characterId,
      record.loadout.primaryId,
      record.loadout.secondaryId,
      record.suitWear,
      this.textures,
      record.limpSide,
      { destroyedChest: record.destroyedChest, destroyedBack: record.destroyedBack }
    );
    refs.group.position.copy(spawnPos);
    refs.group.rotation.y = record.yaw;
    this.scene.add(refs.group);

    const charStats = CHARACTERS[record.characterId]?.stats;
    const charArmorFactor = charStats ? (charStats.health + charStats.armor * 0.45) / 145 : 1.0;
    const hp = Math.round(295 * charArmorFactor * diffMult * threatScale);

    const primMag = record.loadout.primaryAmmoInMag;
    const primRes = record.loadout.primaryReserveAmmo;
    const secMag = record.loadout.secondaryAmmoInMag;
    const secRes = record.loadout.secondaryReserveAmmo;
    const startSlot: 0 | 1 =
      record.loadout.activeSlot === 1 || (primMag <= 0 && primRes <= 0 && (secMag > 0 || secRes > 0))
        ? 1
        : 0;

    if (refs.formerRig) {
      refs.formerRig.activeWeaponSlot = startSlot;
      refs.formerRig.primaryWeaponGroup.visible = startSlot === 0;
      refs.formerRig.secondaryWeaponGroup.visible = startSlot === 1;
    }

    const ent: EnemyEntity = {
      id: `the_former_${record.corpseId}`,
      type: 'the_former',
      refs,
      state: showAlert ? 'CHASE' : 'PATROL',
      position: spawnPos.clone(),
      patrolTarget: spawnPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10)),
      homePosition: spawnPos.clone(),
      yaw: record.yaw,
      health: hp,
      maxHealth: hp,
      speed: 4.4,
      detectRange: 34,
      attackRange: 22.0,
      damage: Math.round(18 * diffMult),
      attackCooldown: 0.65,
      stunTimer: 0,
      searchTimer: 0,
      lastKnownPlayerPos: this.playerPos.clone(),
      active: true,
      isBoss: false,
      bossPhase: 1,
      armArmorBroken: false,
      hollowExposed: true,
      dwellerEmerged: true,
      rangedCooldown: 1.1,
      hitFlashTimer: 0,
      stompCooldown: 0,
      legDamaged: false,
      shriekCooldown: 0,
      broodReleased: true,
      flankSign: record.limpSide,
      huskCollapsed: false,
      prevYaw: record.yaw,
      burnDamageCooldown: 0,
      hurtTwitchTimer: 0,
      vocalTimer: 0.8,
      regenCooldown: 0,
      leapVel: new THREE.Vector3(),
      leapAirTimer: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      slopePitch: 0,
      onStairs: false,
      onEscalator: false,
      escalatorSpeed: 0,
      currentRamp: null,
      breathCooldown: 2.2,
      horrorTextureCooldown: 3.5,
      tentacleState: createTentaclePhysicsState(refs),
      ai: createMonsterAIRuntime(spawnPos, false),
      anim: createMonsterAnimState(),
      corpseId: record.corpseId,
      ownerPlayerId: record.ownerPlayerId,
      ownerCallsign: record.ownerCallsign,
      formerCharId: record.characterId,
      primaryWeaponId: record.loadout.primaryId,
      secondaryWeaponId: record.loadout.secondaryId,
      activeWeaponSlot: startSlot,
      weaponMagAmmo: primMag,
      weaponReserveAmmo: primRes,
      secondaryMagAmmo: secMag,
      secondaryReserveAmmo: secRes,
      formerReloadTimer: 0,
      formerBurstCount: 0,
      hesitationState: 'none',
      hesitationTimer: 0,
      hesitationDuration: 2.45,
      hesitationCooldown: 0,
      formerAlertStage: 0,
      formerMuzzleTimer: 0,
      formerWeaponRecoil: 0,
      limpSide: record.limpSide,
    };

    this.enemies.push(ent);

    if (showAlert) {
      const isOwner = record.ownerPlayerId === this.localPlayerIdentity.playerId;
      this.triggerFormerAlert({
        id: `rise_${record.corpseId}`,
        tag: 'INFECTION COMPLETE',
        identityLine: `FORMER IDENTITY: ${record.ownerCallsign}`,
        subtitle: 'CORPSE RESURRECTION CONFIRMED',
        classification: 'HOSTILE ENTITY DETECTED',
        threatLevel: 'CRITICAL',
        isOriginalOwner: isOwner,
        stageKind: 'transformation',
        timer: 4.5,
        maxTimer: 4.5,
      });
      this.showRadio(
        'BIOLOGICAL TELEMETRY',
        `INFECTION COMPLETE — FORMER IDENTITY ${record.ownerCallsign} HAS RISEN!`
      );
    }

    return ent;
  }

  private triggerFormerAlert(alert: FormerHudAlert): void {
    this.formerAlert = alert;
    this.pushHud(true);
  }

  private isPositionIlluminatedByFlashlight(pos: THREE.Vector3): boolean {
    if (!this.flashlightOn || this.flashlightBattery <= 0) return false;
    _vec3A.copy(pos).add(new THREE.Vector3(0, 0.9, 0)).sub(this.camera.position);
    const dist = _vec3A.length();
    if (dist > 26 || dist < 0.25) return dist <= 2.5;
    _vec3A.divideScalar(dist);
    this.camera.getWorldDirection(_dir);
    return _dir.dot(_vec3A) > 0.72;
  }

  private updateFormerCorpses(dt: number): void {
    if (this.formerCorpses.length === 0) return;

    const simDt = Math.min(dt, 0.05);
    this.formerPersistTimer += simDt;
    const shouldPersist = this.formerPersistTimer >= 1.0;
    if (shouldPersist) this.formerPersistTimer = 0;

    for (let i = this.formerCorpses.length - 1; i >= 0; i--) {
      const corpse = this.formerCorpses[i];
      corpse.elapsed += simDt;
      const computed = computeStageFromElapsed(corpse.elapsed);
      corpse.stage = computed.stage;

      const dist = corpse.position.distanceTo(this.camera.position);
      _vec3C.copy(corpse.position).sub(this.camera.position);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      const pan = THREE.MathUtils.clamp((_vec3C.x * rightX + _vec3C.z * rightZ) / (dist || 1), -1, 1);
      const vDelta = corpse.position.y - this.playerPos.y;
      const occluded =
        dist < 42
          ? countSoundOcclusions(
              corpse.position.x,
              corpse.position.z,
              this.camera.position.x,
              this.camera.position.z,
              this.world.colliders,
              corpse.position.y,
              this.camera.position.y
            )
          : 3;

      if (computed.stage === 'twitching') {
        corpse.gaspTimer -= simDt;
        if (corpse.gaspTimer <= 0) {
          corpse.gaspTimer = 1.65 + Math.random() * 1.4;
          this.audio.playFormerPreInfectionVocal('gasp', dist, pan, occluded, vDelta);
        }
      } else if (computed.stage === 'infecting') {
        corpse.chokeTimer -= simDt;
        if (corpse.chokeTimer <= 0) {
          corpse.chokeTimer = 1.45 + Math.random() * 1.2;
          this.audio.playFormerPreInfectionVocal('choke', dist, pan, occluded, vDelta);
        }
      } else if (computed.stage === 'screaming_rise' && !corpse.screamFired) {
        corpse.screamFired = true;
        this.audio.playFormerPreInfectionVocal('transformation_scream', dist, pan, occluded, vDelta);
      }

      const illuminated = this.isPositionIlluminatedByFlashlight(corpse.position);
      if (corpse.refs.formerRig) {
        stepCorpseBoneConvulsionSequence(
          corpse.refs,
          corpse.convulsion,
          computed.infectionProgress,
          computed.stage,
          computed.stageLocalProgress,
          this.elapsedSeconds,
          simDt,
          illuminated,
          {
            onBoneCrack: (_boneId, severity, worldPos) => {
              const dCrack = worldPos.distanceTo(this.camera.position);
              this.audio.playFormerBoneCrack(severity, dCrack, pan, occluded, vDelta);
            },
            onSporeBurst: (worldPos, intensity) => {
              this.spawnSporeBurstParticles(worldPos, intensity);
            },
            onSeizureTremor: (intensity) => {
              if (!this.isDead && dist < 12.0) {
                const atten = 1 - dist / 12.0;
                this.shakeIntensity = Math.max(this.shakeIntensity, intensity * atten * 0.028);
              }
            },
          }
        );
      }

      if (computed.stage === 'resurrected') {
        markCorpseResurrected(corpse.record.corpseId);
        this.scene.remove(corpse.refs.group);
        this.disposeObject3D(corpse.refs.group);
        this.formerCorpses.splice(i, 1);
        corpse.record.stage = 'resurrected';
        corpse.record.infectionProgress = 1;
        this.spawnFormerFromCorpse(corpse.record, !this.isDead);
      } else if (shouldPersist) {
        updateCorpseRecordProgress(
          corpse.record.corpseId,
          computed.stage,
          corpse.elapsed,
          computed.infectionProgress
        );
      }
    }
  }

  private fireFormerWeaponShot(
    enemy: EnemyEntity,
    target: THREE.Vector3,
    distToCam: number,
    pan: number,
    occludedWalls: number,
    verticalDelta: number
  ): void {
    const activeSlot = enemy.activeWeaponSlot ?? 0;
    const weaponId =
      (activeSlot === 1 ? enemy.secondaryWeaponId : enemy.primaryWeaponId) ?? 'assault_rifle';
    const wepDef = WEAPONS[weaponId] ?? WEAPONS.assault_rifle;

    const start = enemy.position.clone().add(new THREE.Vector3(0, 1.38, 0));
    const aimTarget = target.clone().add(new THREE.Vector3(0, 1.18, 0));
    const dir = aimTarget.sub(start).normalize();
    // Slight corrupted tremor inaccuracy
    dir.x += (Math.random() - 0.5) * 0.055;
    dir.y += (Math.random() - 0.5) * 0.035;
    dir.z += (Math.random() - 0.5) * 0.055;
    dir.normalize();

    const isEnergy = weaponId === 'energy_rifle' || weaponId === 'plasma_lance';
    const shotColor = isEnergy ? 0xf97316 : 0xef4444;
    const pellets = weaponId === 'shotgun' ? 4 : 1;
    const perShotDmg = Math.max(
      7,
      Math.round((wepDef.damage * 0.34) / pellets)
    );

    for (let p = 0; p < pellets; p++) {
      const pDir = dir.clone();
      if (pellets > 1) {
        pDir.x += (Math.random() - 0.5) * 0.12;
        pDir.y += (Math.random() - 0.5) * 0.08;
        pDir.z += (Math.random() - 0.5) * 0.12;
        pDir.normalize();
      }
      const mesh = new THREE.Mesh(
        this.sharedProjectileGeo,
        new THREE.MeshBasicMaterial({ color: shotColor })
      );
      mesh.scale.setScalar(weaponId === 'sniper_rifle' ? 1.15 : 0.72);
      mesh.position.copy(start);
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        velocity: pDir.multiplyScalar(36),
        damage: perShotDmg,
        life: 2.2,
        fromPlayer: false,
      });
    }

    enemy.formerMuzzleTimer = 0.09;
    enemy.formerWeaponRecoil = 1.0;
    this.audio.playFormerCorruptedGunshot(weaponId, distToCam, pan, occludedWalls, verticalDelta);
  }

  private setBossWarning(text: string, duration = 1.65): void {
    this.bossWarningText = text;
    this.bossWarningTimer = Math.max(this.bossWarningTimer, duration);
  }

  private spawnBossShockwave(
    center: THREE.Vector3,
    kind: 'stomp' | 'crusher' | 'gravity',
    maxRadius: number,
    maxAge: number,
    damage: number
  ): void {
    const color = kind === 'gravity' ? 0xc026d3 : kind === 'crusher' ? 0xf97316 : 0xf59e0b;
    const geo = new THREE.RingGeometry(0.65, 1.35, 36);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center.x, this.groundHeightAt(center.x, center.z) + 0.14, center.z);
    this.scene.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      center: center.clone(),
      age: 0,
      maxAge,
      maxRadius,
      kind,
      damage,
      hitChecked: false,
    });
  }

  private applyGraphicsQuality(): void {
    const q = this.settings.graphicsQuality ?? 'high';
    const dpr = window.devicePixelRatio || 1;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    let pixelCap = 1.5;
    let shadows = !this.isSoftwareGl;
    let shadowSize = 1024;
    let bloomEnabled = true;
    let bloomStrength = 0.24;
    let bloomRadius = 0.44;
    let horrorEnabled = true;
    let exposure = 0.78;
    let fxScale = 1.0;

    if (q === 'low') {
      pixelCap = 1.0;
      shadows = false;
      shadowSize = 512;
      bloomEnabled = false;
      horrorEnabled = false;
      exposure = 0.76;
      fxScale = 0.4;
    } else if (q === 'medium') {
      pixelCap = 1.25;
      shadows = !this.isSoftwareGl;
      shadowSize = 512;
      bloomEnabled = false;
      horrorEnabled = true;
      exposure = 0.78;
      fxScale = 0.72;
    } else if (q === 'high') {
      pixelCap = 1.5;
      shadows = !this.isSoftwareGl;
      shadowSize = 1024;
      bloomEnabled = true;
      bloomStrength = 0.24;
      bloomRadius = 0.44;
      horrorEnabled = true;
      exposure = 0.78;
      fxScale = 1.0;
    } else if (q === 'ultra') {
      pixelCap = 2.0;
      shadows = !this.isSoftwareGl;
      shadowSize = 2048;
      bloomEnabled = true;
      bloomStrength = 0.28;
      bloomRadius = 0.48;
      horrorEnabled = true;
      exposure = 0.8;
      fxScale = 1.2;
    } else {
      // cinematic
      pixelCap = 2.0;
      shadows = !this.isSoftwareGl;
      shadowSize = 2048;
      bloomEnabled = true;
      bloomStrength = 0.34;
      bloomRadius = 0.52;
      horrorEnabled = true;
      exposure = 0.82;
      fxScale = 1.35;
    }

    const brightnessScale = THREE.MathUtils.clamp(this.settings.brightness ?? 1.0, 0.4, 1.8);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(dpr, pixelCap));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.toneMappingExposure = exposure * brightnessScale;
    this.scene.environmentIntensity = 0.18 * brightnessScale;

    this.flashlight.castShadow = shadows;
    if (shadows && this.currentShadowSize !== shadowSize) {
      this.currentShadowSize = shadowSize;
      this.flashlight.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.flashlight.shadow.map) {
        this.flashlight.shadow.map.dispose();
        this.flashlight.shadow.map = null;
      }
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isSoftwareGl && bloomEnabled;
      this.bloomPass.strength = bloomStrength;
      this.bloomPass.radius = bloomRadius;
    }
    if (this.horrorPass) {
      this.horrorPass.enabled = !this.isSoftwareGl && horrorEnabled;
    }
    this.composer?.setSize(w, h);
    this.fireSystem?.setQualityScale(fxScale);
    this.volumetricFog?.setQualityPreset(q, this.isSoftwareGl);
  }

  private attachFlashlightToActiveRig(forceCamFallback = false): void {
    if (!this.flashlight || !this.flashlightTarget) return;
    const rig = this.fpRigs?.[this.activeSlot];
    if (!rig || forceCamFallback) {
      if (this.flashlight.parent !== this.camera) {
        this.camera.add(this.flashlight);
        this.camera.add(this.flashlightTarget);
      }
      this.flashlight.position.set(0.14, -0.1, -0.2);
      this.flashlightTarget.position.set(0, -0.05, -12);
      this.flashlightAttachedToCam = true;
      return;
    }
    if (this.flashlight.parent !== rig.weaponPivot) {
      rig.weaponPivot.add(this.flashlight);
      rig.weaponPivot.add(this.flashlightTarget);
    }
    this.flashlight.position.copy(rig.flashlightMountPos);
    this.flashlightTarget.position.set(
      rig.flashlightMountPos.x,
      rig.flashlightMountPos.y - 0.04,
      rig.flashlightMountPos.z - 12
    );
    this.flashlightAttachedToCam = false;
  }

  private initDynamicVolumetricFog(): void {
    this.worldHemiLights = [];
    this.worldDirLights = [];
    this.worldPointLights = [];
    this.worldDirBaseIntensities = [];
    this.worldHemiBaseIntensities = [];
    this.gridRoomLights = [];

    const flickerLightSet = new Set(this.world.flickerLights.map((fl) => fl.light));
    const infectedGlowSet = new Set(this.infectedGlowLights);

    this.scene.traverse((obj) => {
      if (obj === this.flashlight || obj === this.flashlightSpill) return;
      if (obj instanceof THREE.PointLight && infectedGlowSet.has(obj)) return;
      // Skip lights attached to the player camera (gun flashlight / spill / weapon muzzle flashes)
      let p: THREE.Object3D | null = obj.parent;
      while (p) {
        if (p === this.camera) return;
        p = p.parent;
      }
      if (obj instanceof THREE.HemisphereLight) {
        this.worldHemiLights.push(obj);
        this.worldHemiBaseIntensities.push(obj.intensity);
      } else if (obj instanceof THREE.DirectionalLight) {
        this.worldDirLights.push(obj);
        this.worldDirBaseIntensities.push(obj.intensity);
      } else if (obj instanceof THREE.PointLight) {
        this.worldPointLights.push(obj);

        // Identify grid-powered room/facility lights vs fire/lava/existing broken flicker lights
        if (!flickerLightSet.has(obj)) {
          obj.getWorldPosition(this.tmpLightPos);
          let nearFire = false;
          for (let f = 0; f < this.world.fireEmitters.length; f++) {
            if (this.world.fireEmitters[f].position.distanceToSquared(this.tmpLightPos) < 6.25) {
              nearFire = true;
              break;
            }
          }
          const isFireOrange =
            obj.color.r > 0.85 && obj.color.g < 0.48 && obj.color.b < 0.2;
          if (!nearFire && !isFireOrange && obj.intensity > 0.12) {
            this.gridRoomLights.push({
              light: obj,
              baseIntensity: obj.intensity,
              baseColor: obj.color.clone(),
              phase: this.gridRoomLights.length * 1.37 + (this.tmpLightPos.x + this.tmpLightPos.z) * 0.19,
              speed: 7.5 + (this.gridRoomLights.length % 5) * 2.1,
            });
          }
        }
      }
    });

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.baseFogDensity = this.scene.fog.density;
      this.baseFogColor.copy(this.scene.fog.color);
    } else {
      this.baseFogDensity = 0.018;
      this.baseFogColor.setHex(0x07090e);
      this.scene.fog = new THREE.FogExp2(this.baseFogColor.getHex(), this.baseFogDensity);
    }

    this.volumetricFog = new DynamicVolumetricFog(
      this.scene,
      this.playerPos,
      (x, z) => this.groundHeightAt(x, z)
    );
    this.currentLightLevel = this.sampleLocalLightLevel();
    this.currentDarknessFactor = THREE.MathUtils.clamp(1.0 - this.currentLightLevel, 0.0, 1.0);
  }

  private getGeneratorChargeNormalized(): number {
    if (this.powerRestored || this.solvedPuzzles.size > 0 || this.missionId === 'mission_crucible') {
      return 1.0;
    }
    const hasPuzzle = this.world.interactables.some((i) => i.kind === 'puzzle');
    if (!hasPuzzle) return 1.0;

    let bestCharge = 0;
    this.generatorChallenges.forEach((ch) => {
      const mathFrac = ch.completed ? 1.0 : Math.min(1.0, ch.currentIndex / 10);
      const circuitFrac = Math.min(1.0, (ch.stabilizationPct ?? 0) / 100);
      const combined = THREE.MathUtils.clamp(mathFrac * 0.55 + circuitFrac * 0.44, 0.0, 0.99);
      if (combined > bestCharge) bestCharge = combined;
    });
    return bestCharge;
  }

  public triggerPowerBrownoutDip(severity = 1.0): void {
    this.powerDipTimer = 0.85;
    this.powerDipStrength = THREE.MathUtils.clamp(severity, 0.2, 1.2);
  }

  private updateFluctuatingPower(dt: number): void {
    const charge = this.getGeneratorChargeNormalized();
    if (this.powerDipTimer > 0) {
      this.powerDipTimer = Math.max(0, this.powerDipTimer - dt);
    }
    const dipExtra =
      this.powerDipTimer > 0 ? this.powerDipStrength * (this.powerDipTimer / 0.85) * 0.65 : 0;

    if (charge >= 1.0 && dipExtra <= 0.01) {
      if (!this.hadFullPower) {
        this.hadFullPower = true;
        if (this.elapsedSeconds > 1.0) {
          this.audio.playClick(true);
        }
      }
      for (let i = 0; i < this.gridRoomLights.length; i++) {
        const entry = this.gridRoomLights[i];
        entry.light.intensity = THREE.MathUtils.damp(entry.light.intensity, entry.baseIntensity, 6, dt);
        entry.light.color.lerp(entry.baseColor, Math.min(1, dt * 6));
      }
      for (let i = 0; i < this.worldDirLights.length; i++) {
        this.worldDirLights[i].intensity = THREE.MathUtils.damp(
          this.worldDirLights[i].intensity,
          this.worldDirBaseIntensities[i] ?? this.worldDirLights[i].intensity,
          6,
          dt
        );
      }
      for (let i = 0; i < this.worldHemiLights.length; i++) {
        this.worldHemiLights[i].intensity = THREE.MathUtils.damp(
          this.worldHemiLights[i].intensity,
          this.worldHemiBaseIntensities[i] ?? this.worldHemiLights[i].intensity,
          6,
          dt
        );
      }
      return;
    }

    this.hadFullPower = false;
    const instability = THREE.MathUtils.clamp(1.0 - charge * 0.65, 0.25, 1.0);
    const reduced = Boolean(this.settings.reducedMotion);

    // Facility-wide brownout wave periodically sags power across rooms
    const sagWave =
      Math.sin(this.elapsedSeconds * (reduced ? 0.55 : 0.92)) +
      0.55 * Math.sin(this.elapsedSeconds * (reduced ? 1.1 : 2.25) + 1.3);
    const globalSag = sagWave < -0.68 ? THREE.MathUtils.clamp((-0.68 - sagWave) * 0.95, 0, 0.65) : 0;

    if (
      !reduced &&
      globalSag > 0.36 &&
      !this.paused &&
      this.elapsedSeconds - this.lastBrownoutSfxTime > 6.8
    ) {
      this.lastBrownoutSfxTime = this.elapsedSeconds;
      this.audio.playLabFlicker();
    }

    for (let i = 0; i < this.gridRoomLights.length; i++) {
      const entry = this.gridRoomLights[i];
      if (entry.light.position.distanceToSquared(this.playerPos) > 4225) continue;

      const wave = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * (1.2 + charge * 0.6) + entry.phase);
      let sputter = 0;
      if (!reduced) {
        const hi = Math.sin(this.elapsedSeconds * entry.speed + entry.phase * 2.3);
        const hi2 = Math.sin(this.elapsedSeconds * (entry.speed * 2.13) + entry.phase);
        if (hi > 0.72 && hi2 > 0.15) {
          sputter = 0.52 * instability;
        }
      }

      const slowDim = (1.0 - wave) * 0.28 * instability;
      const sagAmount = THREE.MathUtils.clamp(
        slowDim + globalSag * instability * (reduced ? 0.45 : 0.95) + sputter + dipExtra,
        0,
        0.78
      );
      const targetIntensity = entry.baseIntensity * (1.0 - sagAmount);
      entry.light.intensity = THREE.MathUtils.damp(
        entry.light.intensity,
        targetIntensity,
        reduced ? 4 : 18,
        dt
      );
      entry.light.color.copy(entry.baseColor).lerp(this.tmpBrownoutColor, sagAmount * 0.42);
    }

    const skyMult = THREE.MathUtils.clamp(
      1.0 - (globalSag * 0.28 * instability + dipExtra * 0.28),
      0.66,
      1.0
    );
    for (let i = 0; i < this.worldDirLights.length; i++) {
      const base = this.worldDirBaseIntensities[i];
      if (base !== undefined) {
        this.worldDirLights[i].intensity = THREE.MathUtils.damp(
          this.worldDirLights[i].intensity,
          base * skyMult,
          6,
          dt
        );
      }
    }
    for (let i = 0; i < this.worldHemiLights.length; i++) {
      const base = this.worldHemiBaseIntensities[i];
      if (base !== undefined) {
        this.worldHemiLights[i].intensity = THREE.MathUtils.damp(
          this.worldHemiLights[i].intensity,
          base * skyMult,
          6,
          dt
        );
      }
    }
  }

  private sampleLocalLightLevel(): number {
    const brightnessScale = THREE.MathUtils.clamp(this.settings.brightness ?? 1.0, 0.5, 1.5);
    _vec3A.set(this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z);

    // Check if player is under a ceiling/roof collider (enclosed interior / dark bunker)
    const roofHit = this.raycastWorldColliders(_vec3A, _upVec, 14);
    const skyOpenFactor = roofHit ? 0.42 : 1.0;

    let hemiSum = 0;
    for (let i = 0; i < this.worldHemiLights.length; i++) {
      hemiSum += this.worldHemiLights[i].intensity;
    }

    let dirSum = 0;
    for (let i = 0; i < this.worldDirLights.length; i++) {
      const dl = this.worldDirLights[i];
      if (dl.intensity <= 0.01) continue;
      if (dl.castShadow) {
        _dir.copy(dl.position);
        const occluded = _dir.lengthSq() > 0.001 ? (_dir.normalize(), this.raycastWorldColliders(_vec3A, _dir, 42)) : null;
        dirSum += dl.intensity * (occluded ? 0.22 : 1.0);
      } else {
        dirSum += dl.intensity * skyOpenFactor;
      }
    }

    const skyContrib =
      (hemiSum * 0.42 * skyOpenFactor +
        dirSum * 0.32 +
        this.scene.environmentIntensity * 0.55) *
      brightnessScale;

    let pointContrib = 0;
    for (let i = 0; i < this.worldPointLights.length; i++) {
      const pt = this.worldPointLights[i];
      if (pt.intensity <= 0.01) continue;
      pt.getWorldPosition(this.tmpLightPos);
      const dx = this.tmpLightPos.x - _vec3A.x;
      const dy = this.tmpLightPos.y - _vec3A.y;
      const dz = this.tmpLightPos.z - _vec3A.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      const range = pt.distance > 0 ? pt.distance : 22;
      if (distSq >= range * range) continue;
      const falloff = 1.0 - Math.sqrt(distSq) / range;
      pointContrib += (pt.intensity / 6.0) * falloff * falloff;
    }

    const flashlightPower =
      this.flashlightOn && this.flashlightBattery > 0
        ? THREE.MathUtils.clamp(this.flashlight.intensity / 9.2, 0.0, 1.0)
        : 0;
    const flashlightContrib = flashlightPower * 0.3;

    return THREE.MathUtils.clamp(skyContrib + Math.min(0.68, pointContrib) + flashlightContrib, 0.0, 1.0);
  }

  private updateDynamicVolumetricFog(dt: number): void {
    if (!this.volumetricFog) return;

    const rawLight = this.sampleLocalLightLevel();
    this.currentLightLevel = THREE.MathUtils.damp(this.currentLightLevel, rawLight, 2.5, dt);
    this.currentDarknessFactor = THREE.MathUtils.clamp(1.0 - this.currentLightLevel, 0.0, 1.0);

    // Intensify scene depth fog as light level drops
    if (this.scene.fog instanceof THREE.FogExp2) {
      const darkCurve = Math.pow(this.currentDarknessFactor, 1.15);
      this.scene.fog.density = this.baseFogDensity * (0.85 + darkCurve * 1.75);
      this.tmpFogColor
        .copy(this.baseFogColor)
        .lerp(this.tmpDarkFogTarget, this.currentDarknessFactor * 0.45);
      this.scene.fog.color.copy(this.tmpFogColor);
    } else {
      this.tmpFogColor.copy(this.baseFogColor);
    }

    this.flashlight.getWorldPosition(_vec3A);
    this.flashlightTarget.getWorldPosition(_vec3B);
    this.tmpFlashDir.copy(_vec3B).sub(_vec3A);
    if (this.tmpFlashDir.lengthSq() > 0.0001) {
      this.tmpFlashDir.normalize();
    } else {
      this.camera.getWorldDirection(this.tmpFlashDir);
    }
    const flashlightPower =
      this.flashlightOn && this.flashlightBattery > 0
        ? THREE.MathUtils.clamp(this.flashlight.intensity / 9.2, 0.0, 1.0)
        : 0;

    this.volumetricFog.update(
      dt,
      this.elapsedSeconds,
      this.playerPos,
      this.currentDarknessFactor,
      this.tmpFogColor,
      _vec3A,
      this.tmpFlashDir,
      flashlightPower
    );

    if (this.horrorPass?.uniforms?.uFogDarkness) {
      this.horrorPass.uniforms.uFogDarkness.value = this.currentDarknessFactor;
    }
    if (this.horrorPass?.uniforms?.uFogTint) {
      this.horrorPass.uniforms.uFogTint.value.copy(this.tmpFogColor);
    }
  }

  private showRadio(speaker: string, text: string): void {
    this.radioBanner = { speaker, text };
    this.radioBannerTimer = 6.0;
  }

  private triggerQuip(category: QuipCategory, cooldown = 14): void {
    if (this.isDead || this.missionEnded) return;
    if (this.elapsedSeconds - this.lastGlobalQuipAt < 4.8 && category !== 'ability_use') return;
    const nextReady = this.quipCooldowns[category] ?? -10;
    if (this.elapsedSeconds < nextReady) return;
    this.quipCooldowns[category] = this.elapsedSeconds + cooldown;
    this.lastGlobalQuipAt = this.elapsedSeconds;

    const quip = pickOperativeQuip(this.characterId, category);
    this.operativeQuip = {
      speaker: quip.speaker,
      text: quip.text,
      accentColor: quip.accentColor,
    };
    this.operativeQuipTimer = 4.6;
    this.audio.playVoiceCadence(quip.pitchHz, quip.timbre, 4);
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.audio.applySettings(this.settings);
    this.applyGraphicsQuality();
  }

  public setPaused(val: boolean): void {
    this.paused = val;
    if (val && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public setCoopSession(val: boolean, sessionId = 'coop_local', role: 'host' | 'client' = 'host'): void {
    this.isCoopSession = val;
    if (val) {
      this.monsterNetSync.configure(sessionId, role);
      this.playerNetSync.configure(sessionId, this.localPlayerIdentity.playerId);
      this.playerNetSync.broadcastState(this.exportPlayerNetSnapshot(), true);
    } else {
      this.monsterNetSync.dispose();
      this.playerNetSync.dispose();
      for (const rp of this.remotePlayers.values()) {
        this.scene.remove(rp.group);
        this.disposeObject3D(rp.group);
      }
      this.remotePlayers.clear();
    }
    if (this.educationOpenId) {
      this.educationFrozen = !val;
      this.pushHud(true);
    }
  }

  public toggleThirdPersonView(): void {
    this.thirdPersonView = !this.thirdPersonView;
    if (this.playerBodyRig) {
      this.playerBodyRig.visible = this.thirdPersonView;
    }
    if (this.fpRigs) {
      this.fpRigs[0].root.visible = !this.thirdPersonView && this.activeSlot === 0;
      this.fpRigs[1].root.visible = !this.thirdPersonView && this.activeSlot === 1;
    }
    this.attachFlashlightToActiveRig(this.thirdPersonView);
    this.audio.playClick(this.thirdPersonView);
    this.pushHud(true);
  }

  public repairBodyArmour(): boolean {
    if (this.campaign.salvageCores < 1) return false;
    let needsRepair = false;
    for (const id of ALL_ARMOUR_PIECE_IDS) {
      const p = this.armourState.pieces[id];
      if (p.stage !== 'intact' || p.durability < p.maxDurability - 0.5) {
        needsRepair = true;
        break;
      }
    }
    if (!needsRepair) return false;

    this.campaign.salvageCores -= 1;
    this.armor = repairAllArmourPieces(this.armourState);
    this.bodyArmourLost = false;
    this.armourBanner = null;
    this.audio.playPuzzleSolve();
    this.syncCampaignToStorage();
    this.pushHud(true);
    return true;
  }

  public noclipActive = false;
  public godModeActive = false;

  public toggleNoclip(): boolean {
    this.noclipActive = !this.noclipActive;
    this.audio.playClick(this.noclipActive);
    this.showRadio('ADMIN // NOCLIP', this.noclipActive ? 'Noclip Flight Enabled (Free 3D movement).' : 'Noclip Flight Disabled.');
    this.pushHud(true);
    return this.noclipActive;
  }

  public toggleGodMode(): boolean {
    this.godModeActive = !this.godModeActive;
    this.audio.playClick(this.godModeActive);
    this.showRadio('ADMIN // GOD MODE', this.godModeActive ? 'God Mode Enabled (Invulnerability Active).' : 'God Mode Disabled.');
    if (this.godModeActive) {
      this.health = this.maxHealth;
      this.armor = this.maxArmor;
    }
    this.pushHud(true);
    return this.godModeActive;
  }

  public openAdminMenu(): void {
    this.setPaused(true);
    this.callbacks.onOpenAdminMenu?.();
  }

  public spawnEnemy(type: EnemyType): void {
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const spawnPos = new THREE.Vector3(
      this.playerPos.x + fwdX * 4.5,
      this.playerPos.y,
      this.playerPos.z + fwdZ * 4.5
    );
    this.spawnRuntimeEnemy(type, spawnPos);
    this.audio.playPuzzleSolve();
    this.showRadio('ADMIN SPAWN', `Spawned hostile entity: ${type.toUpperCase()}`);
  }

  public spawnWeapon(wId: WeaponId): void {
    if (!this.campaign.unlockedWeapons.includes(wId)) {
      this.campaign.unlockedWeapons.push(wId);
    }
    this.campaign.equippedSecondary = wId;
    this.audio.playPuzzleSolve();
    this.showRadio('ADMIN WEAPON', `Equipped weapon: ${WEAPONS[wId]?.name || wId}`);
    this.pushHud(true);
  }

  public spawnItem(kind: 'medkit' | 'salvage' | 'battery', count: number): void {
    if (kind === 'medkit') this.medkits += count;
    else if (kind === 'salvage') {
      this.campaign.salvageCores += count;
    } else if (kind === 'battery') {
      this.flashlightBattery = Math.min(100, this.flashlightBattery + count * 25);
    }
    this.audio.playPuzzleSolve();
    this.showRadio('ADMIN SUPPLIES', `Added +${count} ${kind.toUpperCase()}`);
    this.pushHud(true);
  }

  public instantCompleteObjective(): void {
    this.audio.playPuzzleSolve();
    this.showRadio('ADMIN FINISHER', 'Objective / Mission stage instantly completed.');
    if (this.activePuzzleId) {
      this.solvePuzzle(this.activePuzzleId, true);
    }
    this.completeCurrentMissionInCampaign();
    this.callbacks.onMissionComplete(
      this.missionDef.title,
      'Mission successfully bypassed via Admin Finisher protocol.',
      {
        missionId: this.missionDef.id,
        missionNumber: this.missionDef.number,
        missionTitle: this.missionDef.title,
        enemiesDefeated: this.isPatientZeroMode ? Math.max(this.pzInfectedCount, this.pzInfectedQuota) : 42,
        elapsedSeconds: Math.round(this.elapsedSeconds),
        salvageEarned: 25,
        docsFound: this.missionDef.docCount,
        docsTotal: this.missionDef.docCount,
        secretsFound: this.missionDef.secretCount,
        secretsTotal: this.missionDef.secretCount,
      }
    );
  }

  public teleportTo(x: number, y: number, z: number): void {
    const groundY = this.groundHeightAt(x, z, this.playerPos.y) + 0.2;
    this.playerPos.set(x, groundY, z);
    this.playerVel.set(0, 0, 0);
    this.audio.playPuzzleSolve();
    this.showRadio('ADMIN TELEPORT', `Teleported to coordinates (${x}, ${Math.round(groundY)}, ${z})`);
    this.pushHud(true);
  }

  public exportPlayerNetSnapshot(): PlayerNetSnapshot {
    const armour = {} as PlayerNetSnapshot['armour'];
    for (const id of ALL_ARMOUR_PIECE_IDS) {
      const p = this.armourState.pieces[id];
      armour[id] = {
        durability: Math.round(p.durability),
        maxDurability: p.maxDurability,
        stage: p.stage,
      };
    }
    return {
      playerId: this.localPlayerIdentity.playerId,
      callsign: this.localPlayerIdentity.callsign,
      characterId: this.characterId,
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.playerYaw,
      pitch: this.playerPitch,
      isCrouching:
        !this.isCrawling &&
        Boolean(this.keys['ControlLeft'] || this.keys['ControlRight'] || this.keys['KeyC'] || this.touchCrouch),
      isCrawling: this.isCrawling,
      isSprinting:
        Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint) &&
        !this.isCrawling &&
        this.stamina > 5,
      isDead: this.isDead,
      activeWeaponId: this.weaponStates[this.activeSlot].id,
      armour,
      timestamp: performance.now(),
    };
  }

  public applyRemotePlayerSnapshots(snapshots: PlayerNetSnapshot[]): void {
    for (const snap of snapshots) {
      this.playerNetSync.ingestSnapshot(snap);
    }
  }

  public applyRemoteArmourBreakEvent(event: ArmourBreakNetEvent): void {
    this.playerNetSync.ingestBreakEvent(event);
  }

  public exportMonsterSnapshots(): MonsterNetSnapshot[] {
    const now = performance.now();
    return this.enemies.map((e) => ({
      id: e.id,
      type: e.type,
      x: e.position.x,
      y: e.position.y,
      z: e.position.z,
      vx: e.vx,
      vy: e.vy,
      vz: e.vz,
      yaw: e.yaw,
      state: e.state,
      animState: e.anim.animState,
      attackKind: e.anim.attackKind,
      health: e.health,
      maxHealth: e.maxHealth,
      grounded: e.grounded,
      onStairs: e.onStairs,
      onEscalator: e.onEscalator,
      slopePitch: e.slopePitch,
      dead: e.state === 'DEAD',
      active: e.active,
      timestamp: now,
      formerMeta:
        e.type === 'the_former' && e.corpseId
          ? {
              corpseId: e.corpseId,
              ownerPlayerId: e.ownerPlayerId ?? 'unknown',
              ownerCallsign: e.ownerCallsign ?? 'OPERATIVE',
              characterId: e.formerCharId ?? 'reaper',
              primaryWeaponId: e.primaryWeaponId ?? 'assault_rifle',
              secondaryWeaponId: e.secondaryWeaponId ?? 'pistol',
              activeWeaponSlot: e.activeWeaponSlot ?? 0,
              hesitating: e.hesitationState === 'hesitating',
              limpSide: e.limpSide ?? 1,
            }
          : undefined,
    }));
  }

  public applyRemoteMonsterSnapshots(snapshots: MonsterNetSnapshot[]): void {
    this.monsterNetSync.ingestSnapshots(snapshots, performance.now());
  }

  public setEducationModalOpen(entryId: string | null): void {
    this.educationOpenId = entryId;
    this.educationFrozen = Boolean(entryId) && !this.isCoopSession;
    this.keys = {};
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.dragLookActive = false;
    if (entryId) {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      this.requestPointerLock();
    }
    this.pushHud(true);
  }

  public requestPointerLock(): void {
    if (this.paused || this.isDead || this.missionEnded || this.educationOpenId) return;
    this.audio.unlock();
    try {
      const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // pointer lock may not be available in some headless/touch environments
    }
  }

  // Public API for Puzzle, Workbench & Ending Modals
  public getGeneratorChallenge(puzzleId: string): GeneratorChallengeState {
    const existing = this.generatorChallenges.get(puzzleId);
    if (existing) return existing;
    const created = createGeneratorChallenge(puzzleId, this.usedGeneratorSignatures);
    this.generatorChallenges.set(puzzleId, created);
    return created;
  }

  public updateGeneratorChallenge(puzzleId: string, state: GeneratorChallengeState): void {
    this.generatorChallenges.set(puzzleId, state);
  }

  public solvePuzzle(puzzleId: string, solved: boolean): void {
    const target = this.activePuzzleTarget;
    this.activePuzzleId = null;
    this.activePuzzleTarget = null;
    this.keys = {};
    this.paused = false;

    if (solved && !this.solvedPuzzles.has(puzzleId)) {
      this.solvedPuzzles.add(puzzleId);
      this.generatorChallenges.delete(puzzleId);
      this.audio.playPuzzleSolve();
      if (target) {
        this.activatedInteractables.add(target.id);
        this.applyPuzzleSolvedEffect(puzzleId, target);
      }
    }
    this.requestPointerLock();
    this.pushHud(true);
  }

  public refreshCampaignState(nextCampaign: CampaignState): void {
    this.campaign = { ...nextCampaign };
    this.medkits = Math.max(this.medkits, this.campaign.medkits);

    const primId = this.weaponStates[0].id;
    const newSecId: WeaponId = this.campaign.equippedSecondary || 'pistol';
    const primDef = getUpgradedWeaponStats(primId, this.campaign.weaponUpgrades[primId]);
    const secDef = getUpgradedWeaponStats(newSecId, this.campaign.weaponUpgrades[newSecId]);

    this.weaponStates[0].ammoInMag = Math.min(primDef.magSize, this.weaponStates[0].ammoInMag);
    this.weaponStates[0].reserveAmmo = Math.max(
      this.weaponStates[0].reserveAmmo,
      this.campaign.weaponAmmo[primId]?.reserve ?? this.weaponStates[0].reserveAmmo
    );

    if (this.weaponStates[1].id !== newSecId) {
      this.weaponStates[1] = {
        id: newSecId,
        ammoInMag: secDef.magSize,
        reserveAmmo: Math.floor(secDef.reserveMax * 0.8),
      };
      if (this.fpRigs) {
        if (this.flashlight.parent === this.fpRigs[1].weaponPivot) {
          this.camera.add(this.flashlight);
          this.camera.add(this.flashlightTarget);
        }
        this.camera.remove(this.fpRigs[1].root);
        this.disposeObject3D(this.fpRigs[1].root);
        const newRig = buildFirstPersonRig(this.characterId, newSecId, this.textures);
        newRig.root.visible = this.activeSlot === 1;
        this.camera.add(newRig.root);
        this.fpRigs[1] = newRig;
        this.attachFlashlightToActiveRig(false);
      }
    } else {
      this.weaponStates[1].reserveAmmo = Math.max(
        this.weaponStates[1].reserveAmmo,
        this.campaign.weaponAmmo[newSecId]?.reserve ?? this.weaponStates[1].reserveAmmo
      );
    }
    this.syncInventoryList();
    this.pushHud(true);
  }

  public closeWorkbench(updatedCampaign?: CampaignState): void {
    if (updatedCampaign) {
      this.refreshCampaignState(updatedCampaign);
    }
    this.workbenchOpen = false;
    this.paused = false;
    this.requestPointerLock();
    this.pushHud(true);
  }

  public selectEnding(endingId: EndingId): void {
    this.endingChoiceOpen = false;
    this.missionEnded = true;
    this.audio.setBossMusic(false);
    this.audio.playEndingStinger();

    if (!this.campaign.endingsReached.includes(endingId)) {
      this.campaign.endingsReached.push(endingId);
    }
    if (endingId === 'secret') {
      this.campaign.secretEndingUnlocked = true;
    }
    this.completeCurrentMissionInCampaign();

    const titles: Record<string, string> = {
      regular: 'OPTION 1 // THE REGULAR ENDING: THE LAST SIGNAL',
      secret: 'OPTION 2 // THE SECRET ENDING: THE THING BEYOND THE STARS',
      A: 'ENDING A // NETWORK SEVERED',
      B: 'ENDING B // SIGNAL REDIRECTED',
      C: 'ENDING C // THE SIGNAL ANSWERED',
    };
    const summaries: Record<string, string> = {
      regular: 'The signal has been silenced. The invasion has been stopped. But Earth will never be the same. Campaign Complete. [POST-CREDITS: Abandoned research facility recording — "We believed the signal was the source... We were wrong. End of transmission."]',
      secret: 'You stopped the invasion, but you brought something worse to our attention. THEY were never the end. The next threat has arrived. <SECRET ENDING UNLOCKED: THE ONE WHO SAW THE TRUTH>',
      A: 'You shattered the Master HELIOS Spire. Every dish fell silent—yet beneath the crust, the metallic roots continue to spread in the dark.',
      B: 'You inverted the 4.18 Hz carrier frequency away from Earth, sending the alien hive dormant while buying humanity another century to rebuild.',
      C: 'You opened the deep-space channel at full amplitude. Something vast beyond the Moon acknowledged the call—and humanity stepped toward a new synthesis.',
    };

    const stats = this.buildChapterStats();
    this.callbacks.onMissionComplete(
      titles[endingId] || 'MISSION COMPLETE',
      summaries[endingId] || 'Campaign completed.',
      stats,
      endingId
    );
  }

  private applyPuzzleSolvedEffect(puzzleId: string, target: InteractableObject): void {
    this.triggerQuip('generator_repair', 12);
    this.soundBus.emit(
      target.position.x,
      target.position.y,
      target.position.z,
      38,
      'generator_on',
      this.elapsedSeconds
    );

    if (puzzleId === 'puz_01_gen') {
      target.consumed = true;
      this.powerRestored = true;
      if (this.world.powerCableMesh) {
        const mat = this.world.powerCableMesh.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(0x22c55e);
        mat.emissiveIntensity = 1.6;
      }
      this.showRadio('GRID RESTORED', 'Generator online at 100% power! Auxiliary power routed to Checkpoint Kestrel Gate.');
      this.audio.playAlarmBeep();
      this.objectiveTitle = 'UNLOCK CHECKPOINT GATE';
      this.objectiveDetail = 'Return to the Checkpoint Override Panel (6.4, -27) with the keycard to open the blast gate.';
      this.objectiveTarget = { x: 6.4, z: -26.8 };
      return;
    }

    target.consumed = true;
    this.powerRestored = true;

    if (puzzleId === 'puz_02_elec') {
      this.showRadio('RELAY CALIBRATED', 'Electrical relay synchronized! Unlock the north blast door (0, -61) once ventilation & maintenance key are ready.');
      this.objectiveTarget = { x: -4.5, z: -60.5 };
      return;
    }

    if (puzzleId === 'puz_04_comms') {
      this.showRadio('COMMS TOWER ONLINE', 'Emergency jamming cleared! Highway 9 evacuation gate is clear.');
      this.checkLevel4Progression();
      return;
    }

    if (puzzleId === 'puz_07_pump') {
      this.showRadio('PUMP BUS POWERED', 'Sump impeller grid energized! Activate all 3 Sector Drain Pumps.');
      this.objectiveTitle = 'DRAIN THREE FLOODED BAYS';
      this.objectiveDetail = 'Flip Pump Stations Alpha (-18, -6), Beta (-18, -40), and Gamma (18, -40).';
      this.objectiveTarget = { x: -18, z: -6 };
      return;
    }

    if (target.doorId) {
      this.openDynamicDoor(target.doorId);
    }

    if (puzzleId === 'puz_03_lab') {
      this.missionStage = 2;
      this.objectiveTitle = 'ESCAPE PROJECT GENESIS';
      this.objectiveDetail = 'Central Laboratory unlocked! Proceed north to the dead city lift (0, -90).';
      this.objectiveTarget = { x: 0, z: -90 };
      this.showRadio('LAB SEAL OPENED', 'Central Laboratory blast door unlocked.');
    } else if (puzzleId === 'puz_05_furnace') {
      this.missionStage = 1;
      this.objectiveTitle = 'DEFEAT THE FORGEMASTER';
      this.objectiveDetail = 'Enter the Crucible Arena! Pull West/East Purge Valves (-20/+20, -64) to melt boss armor!';
      this.objectiveTarget = { x: 0, z: -64 };
      this.audio.setBossMusic(true);
      this.showRadio('SMELTER BREACHED', 'Crucible Blast Door open. THE FORGEMASTER awaits!');
    } else if (puzzleId === 'puz_06_security') {
      this.missionStage = 1;
      this.objectiveTitle = 'DESTROY THE SENTINEL';
      this.objectiveDetail = 'Enter Blacksite Hangar and neutralize the infected AEGIS-IX Sentinel.';
      this.objectiveTarget = { x: 0, z: -68 };
      this.audio.setBossMusic(true);
      this.showRadio('ARMORY VAULT OPENED', 'Security lock bypassed. Combat mech active inside hangar!');
    } else if (puzzleId === 'puz_08_bio') {
      this.missionStage = 1;
      this.objectiveTitle = 'SLAY THE GUARDIAN';
      this.objectiveDetail = 'Enter the Heart Chamber and destroy THE GUARDIAN of the metallic roots.';
      this.objectiveTarget = { x: 0, z: -72 };
      this.audio.setBossMusic(true);
      this.showRadio('RESONANCE INVERTED', 'Bio-root barrier parted. Guardian waking ahead!');
    } else if (puzzleId === 'puz_09_orbital') {
      this.missionStage = 1;
      this.objectiveTitle = 'ENDURE THE TITAN';
      this.objectiveDetail = 'Cross Launch Pad 01 and defeat THE TITAN construction mech.';
      this.objectiveTarget = { x: 0, z: -70 };
      this.audio.setBossMusic(true);
      this.showRadio('PAD LOCKS RELEASED', 'Launch apron unlocked. Orbital walker inbound!');
    } else if (puzzleId === 'puz_10_helios') {
      this.missionStage = 1;
      this.objectiveTitle = 'DEFEAT HELIOS DEFENCE UNIT';
      this.objectiveDetail = 'Enter Server Hall Omega and destroy the corrupted HELIOS mainframe warden.';
      this.objectiveTarget = { x: 0, z: -68 };
      this.audio.setBossMusic(true);
      this.showRadio('CORE VAULT OPENED', 'Azimuth lock severed. Mainframe defence unit engaged!');
    } else if (puzzleId === 'puz_11_station') {
      this.missionStage = 1;
      this.objectiveTitle = 'RECOVER INTERFEROMETRY TAPE';
      this.objectiveDetail = 'Cross the zero-gravity ring (10, -48) to retrieve the deep-space signal log.';
      this.objectiveTarget = { x: 10, z: -48 };
      this.showRadio('REACTOR ONLINE', 'Station power restored. Airlock to Ring B is open.');
    } else if (puzzleId === 'puz_12_origin') {
      this.missionStage = 1;
      this.objectiveTitle = 'DESTROY THE ORIGIN';
      this.objectiveDetail = 'Enter Chamber Zero and defeat THE ORIGIN to unlock the Master HELIOS Spire.';
      this.objectiveTarget = { x: 0, z: -68 };
      this.audio.setBossMusic(true);
      this.showRadio('SANCTUM UNLOCKED', 'The Chamber Zero bridge is open. Finish what began in 3059.');
    }
  }

  private openDynamicDoor(doorId: string): void {
    const door = this.world.dynamicDoors?.find((d) => d.id === doorId);
    if (!door || door.opened) return;
    door.opened = true;
    if (this.world.colliders[door.colliderIndex]) {
      this.world.colliders[door.colliderIndex].maxY = -10;
    }
    this.navGrid?.rebuild(this.world.colliders, this.world.destructibleBarricades, this.world.ramps);
    this.soundBus.emit(
      door.mesh.position.x,
      door.mesh.position.y,
      door.mesh.position.z,
      24,
      'door_open',
      this.elapsedSeconds
    );
    this.audio.playDoorHydraulicOpen();
  }

  // Mobile Touch Control API
  public setTouchMove(x: number, y: number): void {
    this.touchMoveVec.x = x;
    this.touchMoveVec.y = y;
    // Pushing thumb forward past outer ring engages sprint
    this.touchSprint = y < -0.78 && Math.abs(x) < 0.72 && !this.touchCrouch && !this.mouseDownRight;
  }

  public addTouchLook(dx: number, dy: number): void {
    const sens = 0.0046 * this.settings.mouseSensitivity;
    this.playerYaw -= dx * sens;
    const inv = this.settings.invertY ? -1 : 1;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens * inv, -1.45, 1.45);
  }

  public toggleGeigerMute(): void {
    this.geigerMuted = !this.geigerMuted;
    this.pushHud(true);
  }

  public triggerTouchAction(action: TouchAction): void {
    if (
      this.paused ||
      this.isDead ||
      this.missionEnded ||
      this.educationOpenId
    ) {
      return;
    }
    this.audio.unlock();
    if (action === 'shoot_start') {
      this.mouseDownLeft = true;
      this.tryShoot();
    } else if (action === 'shoot_end') {
      this.mouseDownLeft = false;
    } else if (action === 'aim') {
      this.mouseDownRight = !this.mouseDownRight;
      if (this.mouseDownRight) this.touchSprint = false;
    } else if (action === 'reload') this.startReload();
    else if (action === 'interact') this.tryInteract();
    else if (action === 'ability') this.activateAbility();
    else if (action === 'flashlight') this.toggleFlashlight();
    else if (action === 'jump') this.tryJump();
    else if (action === 'switch') this.switchWeapon(this.activeSlot === 0 ? 1 : 0);
    else if (action === 'heal') this.useMedkit();
    else if (action === 'crouch') {
      this.touchCrouch = !this.touchCrouch;
      if (this.touchCrouch) {
        this.touchSprint = false;
        this.isCrawling = false;
      }
    } else if (action === 'crawl') {
      this.toggleCrawl();
    } else if (action === 'melee') this.performMelee();
    else if (action === 'sprint_toggle') {
      this.touchSprint = !this.touchSprint;
      if (this.touchSprint) {
        this.touchCrouch = false;
        this.isCrawling = false;
      }
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.educationOpenId) return;
    this.keys[e.code] = true;
    if (e.code === 'Escape') {
      if (this.activePuzzleId || this.workbenchOpen || this.endingChoiceOpen) return;
      if (!this.isDead && !this.missionEnded && !this.paused) {
        this.setPaused(true);
        this.callbacks.onPauseRequested();
      }
      return;
    }
    if (this.paused || this.isDead || this.missionEnded) return;

    if (e.code === 'KeyF') this.toggleFlashlight();
    else if (e.code === 'KeyT') this.toggleThirdPersonView();
    else if (e.code === 'KeyN') this.toggleNoclip();
    else if (e.code === 'KeyV') this.openAdminMenu();
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyE') this.tryInteract();
    else if (e.code === 'KeyQ') this.activateAbility();
    else if (e.code === 'KeyH') this.useMedkit();
    else if (e.code === 'KeyY') this.inspectWeapon();
    else if (e.code === 'KeyX') this.toggleCrawl();
    else if (e.code === 'KeyC') {
      this.isCrawling = false;
    } else if (e.code === 'Digit1') this.switchWeapon(0);
    else if (e.code === 'Digit2') this.switchWeapon(1);
    else if (e.code === 'Space') this.tryJump();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.paused || this.isDead || this.missionEnded || this.educationOpenId) return;
    if (!this.pointerLocked && !this.dragLookActive) return;
    const sens = 0.0021 * this.settings.mouseSensitivity * (this.mouseDownRight ? 0.58 : 1.0);
    const dx = this.pointerLocked ? e.movementX : e.clientX - this.lastMouseX;
    const dy = this.pointerLocked ? e.movementY : e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    this.playerYaw -= dx * sens;
    const inv = this.settings.invertY ? -1 : 1;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - dy * sens * inv,
      -1.45,
      1.45
    );
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.paused || this.isDead || this.missionEnded || this.educationOpenId) return;
    this.audio.unlock();
    if (!this.pointerLocked && !this.settings.touchControls) {
      this.requestPointerLock();
      this.dragLookActive = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.tryShoot();
    } else if (e.button === 2) {
      this.mouseDownRight = true;
      if (this.isPatientZeroMode) {
        this.triggerPredatorSenseAndPounce();
      }
    } else if (e.button === 1) {
      this.performMelee();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.dragLookActive = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.paused || this.isDead || this.educationOpenId) return;
    if (Math.abs(e.deltaY) > 5) {
      this.switchWeapon(this.activeSlot === 0 ? 1 : 0);
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    }
    this.pushHud(true);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
  }

  private toggleFlashlight(): void {
    if (this.flashlightBattery <= 0 && !this.flashlightOn) return;
    this.flashlightOn = !this.flashlightOn;
    this.audio.playClick(this.flashlightOn);
    this.pushHud(true);
  }

  private toggleCrawl(): void {
    if (this.vaultTimer > 0 || this.knockdownTimer > 0) return;
    this.isCrawling = !this.isCrawling;
    if (this.isCrawling) {
      this.touchCrouch = false;
      this.touchSprint = false;
    }
    this.audio.playClick(this.isCrawling);
    this.pushHud(true);
  }

  private tryVault(): boolean {
    if (!this.grounded || this.vaultTimer > 0 || this.knockdownTimer > 0) return false;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const checkDist = 1.15;
    const probeX = this.playerPos.x + fwdX * checkDist;
    const probeZ = this.playerPos.z + fwdZ * checkDist;

    let obstacleTop: number | null = null;
    for (const box of this.world.colliders) {
      if (box.maxY <= this.playerPos.y + 0.35) continue;
      if (
        probeX + 0.35 >= box.minX &&
        probeX - 0.35 <= box.maxX &&
        probeZ + 0.35 >= box.minZ &&
        probeZ - 0.35 <= box.maxZ
      ) {
        const relH = box.maxY - this.playerPos.y;
        if (relH >= 0.38 && relH <= 1.55) {
          obstacleTop = obstacleTop === null ? box.maxY : Math.max(obstacleTop, box.maxY);
        } else if (relH > 1.55) {
          return false;
        }
      }
    }
    if (obstacleTop === null) return false;

    const landX = this.playerPos.x + fwdX * 1.95;
    const landZ = this.playerPos.z + fwdZ * 1.95;
    const ceilY = this.resolveCeilingHeight(landX, landZ, obstacleTop, 0.42, 1.55);
    if (ceilY < obstacleTop - 0.05) return false;

    const resolvedLand = this.resolveHorizontalCollision(landX, landZ, obstacleTop + 0.05, 0.42, 1.45);
    const landFloor = this.groundHeightAt(resolvedLand.x, resolvedLand.z, obstacleTop + 0.25, 1.6);

    this.isCrawling = false;
    this.touchCrouch = false;
    this.vaultStartPos.copy(this.playerPos);
    this.vaultEndPos.set(resolvedLand.x, Math.max(landFloor, this.playerPos.y), resolvedLand.z);
    this.vaultTimer = 0.34;
    this.grounded = false;
    this.audio.playVault();
    return true;
  }

  private tryJump(): void {
    if (this.knockdownTimer > 0 || this.vaultTimer > 0) return;
    if (this.isCrawling) {
      this.isCrawling = false;
      this.pushHud(true);
      return;
    }
    if (this.tryVault()) return;
    if (this.grounded) {
      this.playerVel.y = this.inZeroG ? 7.8 : 6.2;
      this.grounded = false;
    }
  }

  private inspectWeapon(): void {
    if (
      this.isReloading ||
      this.animState.switchTimer > 0 ||
      this.animState.healTimer > 0 ||
      this.animState.meleeTimer > 0 ||
      this.mouseDownRight
    ) {
      return;
    }
    this.animState.inspectTimer = this.animState.inspectDuration;
    this.animState.idleSeconds = 0;
    this.audio.playClick(false);
  }

  private switchWeapon(slot: 0 | 1): void {
    if (this.isPatientZeroMode) return;
    const targetActive = this.animState.pendingSlot ?? this.activeSlot;
    if (slot === targetActive || this.isReloading) return;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    this.animState.pendingSlot = slot;
    this.animState.switchSwapped = false;
    this.animState.switchTimer = this.animState.switchDuration;
    this.switchAnimTimer = this.animState.switchDuration;
    this.audio.playClick(false);
    this.pushHud(true);
  }

  private getActiveWeaponDef(slot: 0 | 1 = this.activeSlot) {
    const id = this.weaponStates[slot].id;
    return getUpgradedWeaponStats(id, this.campaign.weaponUpgrades[id]);
  }

  private startReload(): void {
    if (this.isPatientZeroMode) return;
    const wState = this.weaponStates[this.activeSlot];
    const wDef = this.getActiveWeaponDef();
    if (this.isReloading || wState.ammoInMag >= wDef.magSize || wState.reserveAmmo <= 0) return;
    this.isReloading = true;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    const speedMult =
      (this.characterId === 'raven' || this.characterId === 'reaper') && this.abilityActive
        ? 0.6
        : 1.0;
    this.reloadDuration = wDef.reloadTime * speedMult;
    this.reloadTimer = this.reloadDuration;
    this.animState.reloadDuration = this.reloadDuration;
    this.animState.reloadTimer = this.reloadDuration;
    this.audio.playReload();
    this.pushHud(true);
  }

  private finishReload(): void {
    const wState = this.weaponStates[this.activeSlot];
    const wDef = this.getActiveWeaponDef();
    const needed = wDef.magSize - wState.ammoInMag;
    const taken = Math.min(needed, wState.reserveAmmo);
    wState.ammoInMag += taken;
    wState.reserveAmmo -= taken;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.pushHud(true);
  }

  private updateSuitWearVisuals(): void {
    if (!this.fpRigs) return;
    const wearOpacity = THREE.MathUtils.clamp(this.playerWear * 0.72, 0, 0.72);
    for (const rig of this.fpRigs) {
      if (rig.wearMat) {
        rig.wearMat.opacity = wearOpacity;
      }
    }
  }

  private useMedkit(): void {
    const anyBodyDamaged =
      this.bodyCondition.head < 100 ||
      this.bodyCondition.torso < 100 ||
      this.bodyCondition.arms < 100 ||
      this.bodyCondition.legs < 100;
    if (this.medkits <= 0 || (this.health >= this.maxHealth && !anyBodyDamaged)) return;
    this.medkits -= 1;
    this.health = Math.min(this.maxHealth, this.health + 38);
    this.bodyCondition.head = Math.min(100, Math.round(this.bodyCondition.head + 38));
    this.bodyCondition.torso = Math.min(100, Math.round(this.bodyCondition.torso + 38));
    this.bodyCondition.arms = Math.min(100, Math.round(this.bodyCondition.arms + 38));
    this.bodyCondition.legs = Math.min(100, Math.round(this.bodyCondition.legs + 38));
    this.playerWear = Math.max(0, this.playerWear - 0.28);
    this.updateSuitWearVisuals();
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    this.healAnimTimer = this.animState.healDuration;
    this.animState.healTimer = this.animState.healDuration;
    this.audio.playMedicHeal();
    this.syncInventoryList();
    this.pushHud(true);
  }

  public triggerMedkit(): void {
    if (this.isDead || this.missionEnded) return;
    this.useMedkit();
  }

  private performMelee(): void {
    if (this.isPatientZeroMode) {
      this.performPredatorClawAttack();
      return;
    }
    if (this.meleeAnimTimer > 0 || this.isReloading) return;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    this.meleeAnimTimer = this.animState.meleeDuration;
    this.animState.meleeTimer = this.animState.meleeDuration;
    this.audio.playClick(false);

    this.camera.getWorldDirection(_dir);
    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.state === 'DEAD') continue;
      _vec3A.copy(enemy.position).add(new THREE.Vector3(0, 1.2, 0)).sub(this.camera.position);
      const dist = _vec3A.length();
      if (dist < 3.0 && _vec3A.normalize().dot(_dir) > 0.55) {
        this.damageEnemy(enemy, 36, 'body', enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
        enemy.stunTimer = Math.max(enemy.stunTimer, 0.75);
      }
    }

    // Melee also damages nearby destructible obstacles & props
    for (const bar of this.world.destructibleBarricades) {
      if (bar.destroyed) continue;
      if (bar.position.distanceTo(this.playerPos) < 3.1) {
        this.damageDestructible(bar, 55);
      }
    }
  }

  private damageDestructible(
    bar: BuiltWorld['destructibleBarricades'][number],
    amount: number
  ): void {
    if (bar.destroyed) return;
    const kind = bar.kind ?? 'barricade';
    if (bar.health === undefined) {
      bar.maxHealth = kind === 'glass' ? 20 : kind === 'crate' ? 55 : 85;
      bar.health = bar.maxHealth;
    }
    bar.health -= amount;
    const color = kind === 'glass' ? 0x7dd3fc : kind === 'crate' ? 0xd97706 : 0xf59e0b;

    if (bar.health > 0) {
      this.spawnImpactParticles(bar.position, color, 4);
      return;
    }

    bar.destroyed = true;
    bar.mesh.visible = false;
    if (this.world.colliders[bar.colliderIndex]) {
      this.world.colliders[bar.colliderIndex].maxY = -10;
    }
    this.navGrid?.rebuild(this.world.colliders, this.world.destructibleBarricades, this.world.ramps);
    this.spawnImpactParticles(bar.position, color, 16);
    const dist = bar.position.distanceTo(this.playerPos);
    const dx = bar.position.x - this.playerPos.x;
    const dz = bar.position.z - this.playerPos.z;
    const pan = THREE.MathUtils.clamp((dx * Math.cos(this.playerYaw) - dz * Math.sin(this.playerYaw)) / (dist || 1), -1, 1);
    this.audio.playDestructionSound(kind, dist, pan);
    this.soundBus.emit(bar.position.x, bar.position.y, bar.position.z, 22, 'object_break', this.elapsedSeconds);
  }

  private shatterBarricade(bar: BuiltWorld['destructibleBarricades'][number]): void {
    this.damageDestructible(bar, 999);
  }

  private activateAbility(): void {
    if (this.isPatientZeroMode) {
      this.activatePatientZeroSporeBurst();
      return;
    }
    if (this.abilityCooldownRemaining > 0 || this.abilityActive) return;
    const ab = CHARACTERS[this.characterId].ability;
    this.abilityActive = true;
    this.abilityActiveRemaining = ab.duration;
    this.abilityCooldownRemaining = ab.cooldown;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    this.abilityAnimTimer = this.animState.abilityDuration;
    this.animState.abilityTimer = this.animState.abilityDuration;
    this.triggerQuip('ability_use', 8);

    if (this.characterId === 'raven' || this.characterId === 'reaper') {
      this.audio.playAbility('overdrive');
    } else if (this.characterId === 'ghost') {
      this.audio.playAbility('shadow');
    } else if (this.characterId === 'phantom') {
      this.audio.playAbility('veil');
    } else if (this.characterId === 'brute' || this.characterId === 'titan') {
      this.audio.playAbility('fortress');
      this.armor = bolsterIntactArmour(this.armourState, this.characterId === 'titan' ? 25 : 15);
    } else if (this.characterId === 'patch') {
      this.audio.playAbility('biotic');
      this.audio.playMedicHeal();
      this.health = Math.min(this.maxHealth, this.health + 45);
      this.bodyCondition.head = Math.min(100, Math.round(this.bodyCondition.head + 40));
      this.bodyCondition.torso = Math.min(100, Math.round(this.bodyCondition.torso + 40));
      this.bodyCondition.arms = Math.min(100, Math.round(this.bodyCondition.arms + 40));
      this.bodyCondition.legs = Math.min(100, Math.round(this.bodyCondition.legs + 40));
      this.playerWear = Math.max(0, this.playerWear - 0.35);
      this.updateSuitWearVisuals();
      if (this.healingBeaconMesh) {
        this.scene.remove(this.healingBeaconMesh);
        this.disposeObject3D(this.healingBeaconMesh);
      }
      this.healingBeaconMesh = buildHealingBeacon();
      const beaconY = this.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      this.healingBeaconPos.set(this.playerPos.x, beaconY, this.playerPos.z);
      this.healingBeaconMesh.position.copy(this.healingBeaconPos);
      this.scene.add(this.healingBeaconMesh);
      this.healingBeaconTimer = ab.duration;
    } else if (this.characterId === 'engineer') {
      this.audio.playAbility('turret');
      this.armor = bolsterIntactArmour(this.armourState, 15);
      if (this.turretRefs) {
        this.scene.remove(this.turretRefs.root);
        this.disposeObject3D(this.turretRefs.root);
      }
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const place = this.resolveHorizontalCollision(
        this.playerPos.x + fwdX * 1.65,
        this.playerPos.z + fwdZ * 1.65,
        this.playerPos.y,
        0.55,
        1.2
      );
      const ty = this.groundHeightAt(place.x, place.z, this.playerPos.y);
      this.turretPos.set(place.x, ty, place.z);
      this.turretRefs = buildAutomatedTurret(this.textures);
      this.turretRefs.root.position.copy(this.turretPos);
      this.turretRefs.root.rotation.y = this.playerYaw;
      this.scene.add(this.turretRefs.root);
      this.turretRemaining = ab.duration;
      this.turretFireCooldown = 0.25;
      this.turretFlashTimer = 0;
    } else if (this.characterId === 'wanderer') {
      this.audio.playAbility('barrage');
      const wState = this.weaponStates[this.activeSlot];
      const wDef = this.getActiveWeaponDef();
      wState.ammoInMag = wDef.magSize;
    } else if (this.characterId === 'nyx') {
      this.audio.playAbility('reboot');
      this.armor = bolsterIntactArmour(this.armourState, 25);
      this.health = Math.min(this.maxHealth, this.health + 20);
      this.droneMesh = buildSupportDrone();
      this.droneMesh.position.copy(this.playerPos).add(new THREE.Vector3(1.2, 2.0, -1.2));
      this.scene.add(this.droneMesh);
    } else if (this.characterId === 'zero') {
      this.audio.playAbility('pulse');
      const ringGeo = new THREE.RingGeometry(0.5, 1.2, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      this.pulseRingMesh = new THREE.Mesh(ringGeo, ringMat);
      this.pulseRingMesh.rotation.x = -Math.PI / 2;
      this.pulseRingMesh.position.copy(this.playerPos).setY(0.4);
      this.scene.add(this.pulseRingMesh);
      this.pulseRingLife = 0.65;

      for (const enemy of this.enemies) {
        if (!enemy.active || enemy.state === 'DEAD') continue;
        if (enemy.position.distanceTo(this.playerPos) <= 16.5) {
          this.damageEnemy(enemy, 75, 'body', enemy.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
          enemy.stunTimer = 4.0;
          enemy.state = 'STUNNED';
        }
      }
    }
    this.pushHud(true);
  }

  private activatePatientZeroSporeBurst(): void {
    if (!this.pzExposed) {
      this.showRadio('HUMAN FORM', 'Inspect the Meteor Sample Canister (0, -8) [E] to unleash your spores.');
      return;
    }
    if (this.pzSporeCharges <= 0) {
      this.showRadio('SPORE SAC RECHARGING', `Spore pressure recovering (${Math.ceil(this.pzSporeRechargeTimer)}s).`);
      return;
    }
    const sporeLvl = this.campaign.pzMutations?.sporeLevel ?? 0;
    this.pzSporeCharges -= 1;
    if (this.pzSporeRechargeTimer <= 0) {
      this.pzSporeRechargeTimer = this.pzSporeRechargeTotal;
    }
    this.abilityAnimTimer = this.animState.abilityDuration;
    this.animState.abilityTimer = this.animState.abilityDuration;
    this.audio.playAbility('pulse');
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.032);

    const ringGeo = new THREE.RingGeometry(0.45, 1.35, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    if (this.pulseRingMesh) {
      this.scene.remove(this.pulseRingMesh);
      this.disposeObject3D(this.pulseRingMesh);
    }
    this.pulseRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.pulseRingMesh.rotation.x = -Math.PI / 2;
    this.pulseRingMesh.position.copy(this.playerPos).setY(this.playerPos.y + 0.35);
    this.scene.add(this.pulseRingMesh);
    this.pulseRingLife = 0.72;

    const burstRadius = 6.8 + sporeLvl * 1.8;
    const sporeDmg = 68 + sporeLvl * 26;
    this.spawnImpactParticles(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xd946ef, 22);

    // Open any nearby sealed quarantine doors via corrosive spore short-circuit
    if (this.missionId === 'pz_01') {
      this.openDynamicDoor('pz_quarantine_gate');
    }

    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.state === 'DEAD' || enemy.faction === 'infected_ally') continue;
      const dist = enemy.position.distanceTo(this.playerPos);
      if (dist <= burstRadius) {
        enemy.stunTimer = Math.max(enemy.stunTimer, 2.2 + sporeLvl * 0.45);
        enemy.state = 'STUNNED';
        this.damageEnemy(
          enemy,
          sporeDmg,
          'body',
          enemy.position.clone().add(new THREE.Vector3(0, 1.25, 0))
        );
      }
    }
    for (const bar of this.world.destructibleBarricades) {
      if (!bar.destroyed && bar.position.distanceTo(this.playerPos) <= burstRadius) {
        this.damageDestructible(bar, 120);
      }
    }
    this.pushHud(true);
  }

  private triggerPredatorSenseAndPounce(): void {
    if (!this.pzExposed) return;
    if (this.pzPounceCooldown > 0) return;
    const clawLvl = this.campaign.pzMutations?.clawLevel ?? 0;
    const stealthLvl = this.campaign.pzMutations?.stealthLevel ?? 0;
    this.pzPredatorSenseTimer = 5.5 + stealthLvl * 1.2;
    this.pzPounceCooldown = Math.max(2.2, 3.8 - clawLvl * 0.45);

    this.camera.getWorldDirection(_dir);
    const pounceForce = 11.5 + clawLvl * 1.8;
    this.playerVel.x = _dir.x * pounceForce;
    this.playerVel.z = _dir.z * pounceForce;
    if (this.grounded) {
      this.playerVel.y = 4.2;
      this.grounded = false;
    }
    this.audio.playAbility('shadow');
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.018);
    this.pushHud(true);
  }

  private performPredatorClawAttack(): void {
    if (!this.pzExposed) {
      this.showRadio(
        'UNEXPOSED HUMAN FORM',
        'Approach the Meteor Sample Canister in Bay A (0, -8) and press [E] first.'
      );
      return;
    }
    if (this.meleeAnimTimer > 0 || this.fireTimer > 0) return;

    const clawLvl = this.campaign.pzMutations?.clawLevel ?? 0;
    this.fireTimer = Math.max(0.28, 0.44 - clawLvl * 0.04);
    this.meleeAnimTimer = this.animState.meleeDuration;
    this.animState.meleeTimer = this.animState.meleeDuration;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    this.audio.playHollowClawScrape(1.5, 0);

    const reach = 3.25 + clawLvl * 0.48;
    const baseClawDmg = 46 + clawLvl * 18;
    this.camera.getWorldDirection(_dir);

    let landedHit = false;
    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.state === 'DEAD' || enemy.faction === 'infected_ally') continue;
      _vec3A.copy(enemy.position).add(new THREE.Vector3(0, 1.15, 0)).sub(this.camera.position);
      const dist = _vec3A.length();
      if (dist <= reach && _vec3A.normalize().dot(_dir) > 0.35) {
        const isStealthAmbush =
          this.pzStealthState === 'HIDDEN' ||
          this.pzStealthState === 'CAUTIOUS' ||
          this.pzAmbushReady;
        const dmg = isStealthAmbush ? Math.round(baseClawDmg * 2.4) : baseClawDmg;
        this.damageEnemy(
          enemy,
          dmg,
          isStealthAmbush ? 'head' : 'body',
          enemy.position.clone().add(new THREE.Vector3(0, 1.25, 0))
        );
        enemy.stunTimer = Math.max(enemy.stunTimer, 0.9);
        landedHit = true;
      }
    }

    if (landedHit) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.022);
    }

    for (const bar of this.world.destructibleBarricades) {
      if (!bar.destroyed && bar.position.distanceTo(this.playerPos) < reach) {
        this.damageDestructible(bar, 85);
      }
    }
  }

  /**
   * Public utility on FirstPersonGameEngine that initiates and tracks the Patient Zero
   * transformation lifecycle on a living NPC (civilian, scientist, guard, or weakened heavy).
   * Spawns procedural 3D mutation veins, spore sacs, claws, and bone-seizure convulsions
   * before converting the NPC into an AI-controlled Infected Ally.
   */
  public beginNpcTransformation(
    enemyOrId: EnemyEntity | string,
    source: NpcTransformSource = 'interact'
  ): boolean {
    if (!this.isPatientZeroMode || !this.pzExposed) return false;

    const enemy =
      typeof enemyOrId === 'string'
        ? this.enemies.find((e) => e.id === enemyOrId)
        : enemyOrId;
    if (!enemy || !enemy.active || enemy.state === 'DEAD') return false;
    if (enemy.faction !== 'human_target' || enemy.isBoss) return false;
    if (
      enemy.pzTransformState &&
      enemy.pzTransformState !== 'NONE' &&
      enemy.pzTransformState !== 'CONVERTED'
    ) {
      return false;
    }
    if (this.pzNpcTransformations.has(enemy.id)) return false;

    const rig = enemy.pzMutationRig ?? attachNpcMutationRig(enemy.refs);
    enemy.pzMutationRig = rig;
    rig.mistRing.visible = true;

    const duration = source === 'interact' ? 2.15 : 1.75;
    enemy.pzTransformState = 'INJECTING';
    enemy.state = 'STUNNED';
    enemy.stunTimer = duration + 0.3;
    enemy.ai.currentSpeed = 0;
    enemy.attackCooldown = duration + 0.5;
    enemy.rangedCooldown = duration + 0.5;
    enemy.health = Math.max(1, enemy.health);

    const record: NpcTransformLifecycleRecord = {
      enemyId: enemy.id,
      phase: 'INJECTING',
      source,
      elapsed: 0,
      duration,
      seizureCueFired: false,
      eruptCueFired: false,
      rig,
      seed: Math.random() * Math.PI * 2,
    };
    this.pzNpcTransformations.set(enemy.id, record);

    const injectPoint = enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const dist = enemy.position.distanceTo(this.camera.position);
    const dx = enemy.position.x - this.camera.position.x;
    const dz = enemy.position.z - this.camera.position.z;
    const pan = THREE.MathUtils.clamp(
      (dx * Math.cos(this.playerYaw) - dz * Math.sin(this.playerYaw)) / (dist || 1),
      -1,
      1
    );

    if (source === 'interact') {
      this.meleeAnimTimer = Math.max(this.meleeAnimTimer, 0.34);
      this.animState.meleeTimer = Math.max(this.animState.meleeTimer, 0.34);
      this.audio.playHollowClawScrape(Math.max(1.0, dist), pan);
    }

    this.audio.playZombieInfectionStinger();
    this.spawnImpactParticles(injectPoint, 0xe11d48, 16);
    this.spawnBloodSpray(injectPoint, enemy.position, false, 10);

    const isStealth =
      this.pzStealthState === 'HIDDEN' ||
      this.pzStealthState === 'CAUTIOUS' ||
      this.keys['ControlLeft'] ||
      this.keys['KeyC'] ||
      this.isCrawling;
    this.soundBus.emit(
      enemy.position.x,
      enemy.position.y,
      enemy.position.z,
      isStealth ? 6.5 : 15,
      'shriek',
      this.elapsedSeconds,
      enemy.id
    );

    const roleLabel = getNpcRoleLabel(enemy.type);
    this.showRadio(
      'SPORE INJECTION',
      `Mutating ${roleLabel} host — cellular seizure underway before Hive conversion...`
    );
    this.pushHud(true);
    return true;
  }

  /**
   * Returns live lifecycle snapshots for all NPCs currently undergoing Patient Zero mutation.
   */
  public getActiveNpcTransformations(): ReadonlyArray<{
    enemyId: string;
    type: EnemyType;
    phase: NpcTransformationPhase;
    progress: number;
  }> {
    const out: Array<{
      enemyId: string;
      type: EnemyType;
      phase: NpcTransformationPhase;
      progress: number;
    }> = [];
    for (const [id, rec] of this.pzNpcTransformations.entries()) {
      const enemy = this.enemies.find((e) => e.id === id);
      if (!enemy) continue;
      out.push({
        enemyId: id,
        type: enemy.type,
        phase: rec.phase,
        progress: THREE.MathUtils.clamp(rec.elapsed / Math.max(0.1, rec.duration), 0, 1),
      });
    }
    return out;
  }

  private findClosestTransformableNpc(): EnemyEntity | null {
    if (!this.isPatientZeroMode || !this.pzExposed || this.isDead) return null;
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(_dir);

    for (const e of this.enemies) {
      if (!e.active || e.state === 'DEAD' || e.faction !== 'human_target' || e.isBoss) continue;
      if (e.pzTransformState && e.pzTransformState !== 'NONE') continue;
      if (!isNpcTransformableHumanType(e.type)) continue;
      // Heavy armored purifiers must be stunned or weakened below 65% HP before direct latching
      if (e.type === 'human_heavy' && e.stunTimer <= 0 && e.health > e.maxHealth * 0.65) {
        continue;
      }

      const dist = e.position.distanceTo(this.playerPos);
      if (dist > 3.45 || Math.abs(e.position.y - this.playerPos.y) > 1.9) continue;

      _vec3A
        .copy(e.position)
        .add(new THREE.Vector3(0, 1.15, 0))
        .sub(this.camera.position)
        .normalize();
      const dot = _vec3A.dot(_dir);
      const minDot = dist < 1.9 ? 0.08 : 0.3;
      if (dot > minDot) {
        const score = dist / Math.max(0.25, dot);
        if (score < bestScore) {
          best = e;
          bestScore = score;
        }
      }
    }
    return best;
  }

  private updateNpcTransformationLifecycle(simDt: number): void {
    // Keep existing converted allies' bio-veins and spore sacs subtly pulsing
    for (const enemy of this.enemies) {
      if (
        enemy.active &&
        enemy.state !== 'DEAD' &&
        enemy.faction === 'infected_ally' &&
        enemy.pzMutationRig
      ) {
        applyPostConversionAllyAppearance(enemy.refs, enemy.pzMutationRig, this.elapsedSeconds);
      }
    }

    if (this.pzNpcTransformations.size === 0) return;

    const toFinalize: Array<{ enemy: EnemyEntity; record: NpcTransformLifecycleRecord }> = [];
    for (const [enemyId, record] of this.pzNpcTransformations.entries()) {
      const enemy = this.enemies.find((e) => e.id === enemyId);
      if (!enemy || !enemy.active) {
        record.rig.mistRing.visible = false;
        this.pzNpcTransformations.delete(enemyId);
        continue;
      }

      const step = stepNpcMutationAnimation(enemy.refs, record, this.elapsedSeconds, simDt);
      enemy.pzTransformState = step.newPhase;

      const dist = enemy.position.distanceTo(this.camera.position);
      const dx = enemy.position.x - this.camera.position.x;
      const dz = enemy.position.z - this.camera.position.z;
      const pan = THREE.MathUtils.clamp(
        (dx * Math.cos(this.playerYaw) - dz * Math.sin(this.playerYaw)) / (dist || 1),
        -1,
        1
      );

      if (step.newPhase === 'SEIZURE' && !record.seizureCueFired) {
        record.seizureCueFired = true;
        if (dist < 32) {
          this.audio.playMonsterHorrorTexture('bone_crack', dist, pan, 0, enemy.position.y - this.playerPos.y);
          this.audio.playMonsterHorrorTexture('wet_flesh', dist, pan, 0, enemy.position.y - this.playerPos.y);
        }
        this.spawnImpactParticles(enemy.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xd946ef, 12);
      }

      if (step.newPhase === 'ERUPTING' && !record.eruptCueFired) {
        record.eruptCueFired = true;
        if (dist < 36) {
          this.audio.playEnemyRoar(Math.min(12, Math.max(1.2, dist)), false, pan);
        }
        if (dist < 5.5) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.022);
        }
        const chestPos = enemy.position.clone().add(new THREE.Vector3(0, 1.25, 0));
        this.spawnImpactParticles(chestPos, 0xf43f5e, 18);
        this.spawnBloodSpray(chestPos, enemy.position, true, 12);
      }

      if (step.completed) {
        toFinalize.push({ enemy, record });
      }
    }

    for (const { enemy, record } of toFinalize) {
      this.finalizeNpcAllyConversion(enemy, record);
    }
  }

  private finalizeNpcAllyConversion(enemy: EnemyEntity, record: NpcTransformLifecycleRecord): void {
    this.pzNpcTransformations.delete(enemy.id);
    enemy.pzTransformState = 'CONVERTED';
    applyPostConversionAllyAppearance(enemy.refs, record.rig, this.elapsedSeconds);

    const hordeLvl = this.campaign.pzMutations?.hordeLevel ?? 0;
    const hordeCap = 4 + hordeLvl * 2;
    this.pzInfectedCount += 1;
    this.enemiesDefeated += 1;
    this.campaign.pzTotalInfected = (this.campaign.pzTotalInfected ?? 0) + 1;

    // Biomass healing per converted human
    const healGain = 14 + hordeLvl * 6;
    this.health = Math.min(this.maxHealth, this.health + healGain);
    this.bodyCondition.head = Math.min(100, this.bodyCondition.head + 15);
    this.bodyCondition.torso = Math.min(100, this.bodyCondition.torso + 15);
    this.bodyCondition.arms = Math.min(100, this.bodyCondition.arms + 15);
    this.bodyCondition.legs = Math.min(100, this.bodyCondition.legs + 15);

    const eruptPos = enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    this.spawnImpactParticles(eruptPos, 0xe11d48, 20);
    this.audio.playZombieInfectionStinger();

    // Direct [E] interaction always converts the target into an ally (cycling the farthest ally if at cap)
    let activeAllies = this.enemies.filter(
      (e) => e.active && e.state !== 'DEAD' && e.faction === 'infected_ally'
    );
    if (record.source === 'interact' && activeAllies.length >= hordeCap) {
      activeAllies.sort(
        (a, b) =>
          b.position.distanceToSquared(this.playerPos) - a.position.distanceToSquared(this.playerPos)
      );
      const retired = activeAllies[0];
      if (retired) {
        retired.state = 'DEAD';
        retired.health = 0;
      }
      activeAllies = this.enemies.filter(
        (e) => e.active && e.state !== 'DEAD' && e.faction === 'infected_ally'
      );
    }

    if (activeAllies.length < hordeCap || record.source === 'interact') {
      enemy.faction = 'infected_ally';
      enemy.health = 115 + hordeLvl * 28;
      enemy.maxHealth = enemy.health;
      enemy.speed = 6.2;
      enemy.state = 'CHASE';
      enemy.stunTimer = 0.2;
      enemy.attackCooldown = 0.3;
      this.showRadio(
        'HOST CONVERTED',
        `${getNpcRoleLabel(enemy.type)} mutated into an Infected Ally fighting alongside you.`
      );
    } else {
      enemy.state = 'DEAD';
      enemy.health = 0;
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + 1;
    }

    const idMap: Record<string, string> = {
      human_civilian: 'inf_civilian_logistics',
      human_scientist: 'inf_containment_scientist',
      human_guard: 'inf_perimeter_guard',
      human_heavy: 'inf_ares_heavy',
      human_commander: 'inf_sector_commander',
    };
    const caseId = idMap[enemy.type];
    if (caseId) {
      if (!this.campaign.discoveredInfectionIds) {
        this.campaign.discoveredInfectionIds = ['inf_daniel_vance'];
      }
      if (!this.campaign.discoveredInfectionIds.includes(caseId)) {
        this.campaign.discoveredInfectionIds.push(caseId);
      }
    }

    if (this.pzInfectedCount % 4 === 0) {
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + 1;
    }
    this.syncCampaignToStorage();
    this.checkPatientZeroProgression();
    this.pushHud(true);
  }

  private convertOrKillPatientZeroTarget(enemy: EnemyEntity, hitPoint: THREE.Vector3): void {
    const hordeLvl = this.campaign.pzMutations?.hordeLevel ?? 0;
    const hordeCap = 4 + hordeLvl * 2;

    // Route living non-boss humans through the full mutation animation lifecycle when horde has room
    if (!enemy.isBoss && this.pzAlliedHordeCount < hordeCap && isNpcTransformableHumanType(enemy.type)) {
      if (this.beginNpcTransformation(enemy, 'combat')) {
        return;
      }
    }

    this.pzInfectedCount += 1;
    this.enemiesDefeated += 1;
    this.campaign.pzTotalInfected = (this.campaign.pzTotalInfected ?? 0) + 1;

    // Biomass healing per infected human
    const healGain = 14 + hordeLvl * 6;
    this.health = Math.min(this.maxHealth, this.health + healGain);
    this.bodyCondition.head = Math.min(100, this.bodyCondition.head + 15);
    this.bodyCondition.torso = Math.min(100, this.bodyCondition.torso + 15);
    this.bodyCondition.arms = Math.min(100, this.bodyCondition.arms + 15);
    this.bodyCondition.legs = Math.min(100, this.bodyCondition.legs + 15);

    this.spawnImpactParticles(hitPoint, 0xe11d48, 18);
    this.spawnBloodSpray(hitPoint, enemy.position, true, 14);
    this.audio.playZombieInfectionStinger();

    if (enemy.isBoss) {
      this.pzBossEliminated = true;
      enemy.state = 'DEAD';
      this.audio.setBossMusic(false);
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + 2;
      this.showRadio(
        'COMMANDER ASSIMILATED',
        `${this.missionDef.bossName ?? 'Commander'} assimilated into the Hive (+2 Biomass Cores)!`
      );
    } else {
      enemy.state = 'DEAD';
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + 1;
    }

    const idMap: Record<string, string> = {
      human_civilian: 'inf_civilian_logistics',
      human_scientist: 'inf_containment_scientist',
      human_guard: 'inf_perimeter_guard',
      human_heavy: 'inf_ares_heavy',
      human_commander: 'inf_sector_commander',
    };
    const caseId = idMap[enemy.type];
    if (caseId) {
      if (!this.campaign.discoveredInfectionIds) {
        this.campaign.discoveredInfectionIds = ['inf_daniel_vance'];
      }
      if (!this.campaign.discoveredInfectionIds.includes(caseId)) {
        this.campaign.discoveredInfectionIds.push(caseId);
      }
    }

    if (this.pzInfectedCount % 4 === 0) {
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + 1;
    }
    this.syncCampaignToStorage();
    this.checkPatientZeroProgression();
    this.pushHud(true);
  }

  private checkPatientZeroProgression(): void {
    const quotaMet = this.pzInfectedCount >= this.pzInfectedQuota;
    const bossDone = !this.missionDef.isBossMission || this.pzBossEliminated;
    this.subObjectiveProgress = `INFECTED: ${this.pzInfectedCount} / ${this.pzInfectedQuota}`;
    if (quotaMet && bossDone) {
      this.missionStage = 2;
      const exitObj = this.world.interactables.find((i) => i.kind === 'level_exit');
      this.objectiveTitle =
        this.missionDef.number === 12 ? 'INITIATE HIVE ASCENSION' : 'BREACH NEXT SECTOR';
      this.objectiveDetail =
        'Infection quota reached! Advance to the glowing extraction breach at the far end of the sector.';
      if (exitObj) {
        this.objectiveTarget = { x: exitObj.position.x, z: exitObj.position.z };
      }
      this.showRadio(
        'SECTOR OVERRUN',
        'Sector infected! Advance to the extraction breach [E] to progress.'
      );
    } else if (quotaMet && !bossDone) {
      this.objectiveTitle = `ASSIMILATE ${this.missionDef.bossName ?? 'COMMANDER'}`;
      this.objectiveDetail = 'Quota met—hunt down and assimilate the sector commander!';
      const boss = this.enemies.find((e) => e.isBoss && e.state !== 'DEAD');
      if (boss) this.objectiveTarget = { x: boss.position.x, z: boss.position.z };
    } else {
      this.objectiveTitle = `INFECT HOSTS (${this.pzInfectedCount} / ${this.pzInfectedQuota})`;
    }
  }

  private tryShoot(): void {
    if (this.isPatientZeroMode) {
      this.performPredatorClawAttack();
      return;
    }
    if (this.fireTimer > 0 || this.isReloading || this.switchAnimTimer > 0 || this.knockdownTimer > 0) return;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    const wState = this.weaponStates[this.activeSlot];
    const wDef = this.getActiveWeaponDef();

    const freeAmmoBarrage = this.characterId === 'wanderer' && this.abilityActive;
    if (wState.ammoInMag <= 0 && !freeAmmoBarrage) {
      this.startReload();
      return;
    }

    if (!freeAmmoBarrage) {
      wState.ammoInMag -= 1;
      if (wState.ammoInMag > 0 && wState.ammoInMag <= Math.min(3, Math.ceil(wDef.magSize * 0.16))) {
        this.triggerQuip('low_ammo', 22);
      }
    }
    const rateMult =
      (this.characterId === 'raven' || this.characterId === 'reaper') && this.abilityActive
        ? 1.48
        : freeAmmoBarrage
          ? 1.38
          : 1.0;
    this.fireTimer = 1 / (wDef.fireRate * rateMult);
    this.recoilOffset = Math.min(0.14, this.recoilOffset + wDef.recoilKick);
    this.playerPitch = Math.min(1.45, this.playerPitch + wDef.recoilKick * 0.25);
    this.shakeIntensity = Math.max(
      this.shakeIntensity,
      wDef.id === 'sniper_rifle' || wDef.id === 'plasma_lance'
        ? 0.022
        : wDef.id === 'shotgun'
          ? 0.018
          : wDef.id === 'heavy_mg'
            ? 0.011
            : 0.006
    );
    this.muzzleFlashTimer = 0.055;
    this.audio.playGunshot(wDef.id);

    // Gunshot Acoustic Alert via Wall-Occluded SoundEventBus
    const ghostStealth =
      (this.characterId === 'ghost' || this.characterId === 'phantom') && this.abilityActive;
    if (!ghostStealth) {
      const noiseRadius = wDef.id === 'tactical_rifle' ? 16 : wDef.id === 'sniper_rifle' ? 42 : 30;
      this.soundBus.emit(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        noiseRadius,
        'gunshot',
        this.elapsedSeconds,
        'player'
      );
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const moveFactor = Math.min(0.014, horizSpeed * 0.0018);
    const spread = (this.mouseDownRight ? wDef.adsSpread : wDef.spread) + moveFactor;

    const hitTargets: THREE.Mesh[] = [];
    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.state === 'DEAD' || enemy.huskCollapsed) continue;
      for (const hm of enemy.refs.hitMeshes) {
        if (hm.visible) {
          hm.userData.ownerEnemy = enemy;
          hitTargets.push(hm);
        }
      }
    }

    const rig = this.fpRigs?.[this.activeSlot];
    const tracerOrigin = new THREE.Vector3();
    if (!this.thirdPersonView && rig) {
      rig.muzzleFlash.getWorldPosition(tracerOrigin);
    } else {
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      tracerOrigin.set(
        this.playerPos.x + rightX * 0.22 + fwdX * 0.52,
        this.playerPos.y + this.currentEyeHeight - 0.28,
        this.playerPos.z + rightZ * 0.22 + fwdZ * 0.52
      );
    }

    const tracerColor = wDef.isEnergy
      ? wDef.id === 'plasma_lance'
        ? 0x38bdf8
        : 0xfb7185
      : 0xfde68a;

    const pellets = wDef.pellets ?? 1;
    const shotOrigin = this.thirdPersonView
      ? new THREE.Vector3(this.playerPos.x, this.playerPos.y + this.currentEyeHeight - 0.12, this.playerPos.z)
      : this.camera.position;

    for (let p = 0; p < pellets; p++) {
      const sx = (Math.random() - 0.5) * spread;
      const sy = (Math.random() - 0.5) * spread;

      this.camera.getWorldDirection(_dir);
      _dir.x += sx;
      _dir.y += sy;
      _dir.normalize();

      if (this.thirdPersonView) {
        const camHit = this.raycastWorldColliders(this.camera.position, _dir, wDef.range);
        const aimPt = camHit
          ? camHit.point
          : _vec3B.copy(this.camera.position).addScaledVector(_dir, Math.min(wDef.range, 48));
        _dir.copy(aimPt).sub(shotOrigin).normalize();
      }

      const wallHit = this.raycastWorldColliders(shotOrigin, _dir, wDef.range);
      const maxRayDist = wallHit ? wallHit.dist : wDef.range;

      _raycaster.set(shotOrigin, _dir);
      _raycaster.far = maxRayDist;

      const hits = _raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const enemy = hit.object.userData.ownerEnemy as EnemyEntity;
        const zone = (hit.object.userData.hitZone as string) || 'body';
        if (wDef.id === 'vaporiser') {
          enemy.health = 0;
          enemy.state = 'DEAD';
          this.spawnImpactParticles(hit.point, 0xfbbf24, 35);
          this.audio.playGunshot('plasma_lance');
        } else {
          this.damageEnemy(enemy, wDef.damage, zone, hit.point);
        }
        this.spawnImpactParticles(
          hit.point,
          zone === 'armor' || zone === 'arm_armor' ? 0xf59e0b : 0xef4444,
          pellets > 1 ? 3 : 7
        );
        this.spawnTracerBeam(
          tracerOrigin,
          hit.point,
          wDef.isEnergy ? (wDef.id === 'plasma_lance' ? 0x38bdf8 : 0xfb7185) : 0xfcd34d
        );
      } else {
        const endPt = wallHit
          ? wallHit.point
          : this.camera.position.clone().addScaledVector(_dir, Math.min(wDef.range, 36));
        this.spawnImpactParticles(endPt, wDef.isEnergy ? 0x38bdf8 : 0xfbbf24, pellets > 1 ? 1 : 3);
        this.spawnTracerBeam(tracerOrigin, endPt, tracerColor);

        if (wDef.id === 'vaporiser' && wallHit && wallHit.dist < 35) {
          this.instantCompleteObjective();
        }

        // Shootable destructible barricades, crates, and glass partitions (blocked by solid walls)
        let damagedBarricade = false;
        if (wallHit) {
          const hitBar = this.world.destructibleBarricades.find(
            (b) => !b.destroyed && b.colliderIndex === wallHit.colliderIndex
          );
          if (hitBar) {
            this.damageDestructible(hitBar, wDef.damage);
            damagedBarricade = true;
          }
        }
        if (!damagedBarricade) {
          for (const bar of this.world.destructibleBarricades) {
            if (bar.destroyed) continue;
            const dBar = bar.position.distanceTo(this.camera.position);
            if (dBar <= Math.min(26, maxRayDist + 0.45) && _raycaster.ray.distanceSqToPoint(bar.position) < 3.6) {
              this.damageDestructible(bar, wDef.damage);
            }
          }
        }

        // Check if gunfire triggers fuel leak wreck flare-up (only if unobstructed)
        if (this.world.destructibleFireEvents) {
          for (const ev of this.world.destructibleFireEvents) {
            if (ev.triggered || ev.kind !== 'fuel_wreck') continue;
            const dEv = ev.position.distanceTo(this.camera.position);
            const distSq = _raycaster.ray.distanceSqToPoint(ev.position);
            if (distSq < 4.5 && dEv <= Math.min(42, maxRayDist + 0.8)) {
              this.triggerFuelWreckExplosion(ev);
            }
          }
        }
      }
    }

    if (wState.ammoInMag === 0 && wState.reserveAmmo > 0) {
      this.startReload();
    }
  }

  private triggerFuelWreckExplosion(ev: NonNullable<BuiltWorld['destructibleFireEvents']>[number]): void {
    if (ev.triggered) return;
    ev.triggered = true;
    this.fireSystem.spawnBurst(ev.position, false, 36);
    this.fireSystem.spawnBurst(ev.position, true, 18);
    if (ev.emitterIndex !== undefined && this.world.fireEmitters[ev.emitterIndex]) {
      const em = this.world.fireEmitters[ev.emitterIndex];
      em.scale = 2.05;
      em.intensity = 1.35;
      if (em.baseLightIntensity) em.baseLightIntensity = 14;
    }
    this.audio.playArmorShatter(ev.position.distanceTo(this.playerPos), 0);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.025);
    this.showRadio('HAZARD ALERT', 'Fuel tank ruptured on infected vehicle!');
  }

  private damageEnemy(
    enemy: EnemyEntity,
    baseDamage: number,
    zone: string,
    hitPoint: THREE.Vector3
  ): void {
    if (enemy.huskCollapsed) return;
    if (
      enemy.pzTransformState &&
      enemy.pzTransformState !== 'NONE' &&
      enemy.pzTransformState !== 'CONVERTED'
    ) {
      return;
    }

    let mult = 1.0;
    let isCrit = false;

    if (zone === 'head') {
      mult = 1.75;
      isCrit = true;
      if (enemy.type === 'crawler' || enemy.type === 'stalker' || enemy.type === 'screamer') {
        enemy.stunTimer = Math.max(enemy.stunTimer, 0.16);
      }
    } else if (zone === 'neck') {
      mult = 1.38;
      isCrit = true;
    } else if (zone === 'hollow_dweller') {
      mult = enemy.hollowExposed ? 2.4 : 0.45;
      isCrit = enemy.hollowExposed;
    } else if (zone === 'chest_armor' && (enemy.type === 'titanforged' || enemy.type === 'forgemaster')) {
      mult = enemy.hollowExposed ? 1.25 : 0.78;
    } else if (zone === 'armor' || zone === 'arm_armor') {
      mult = 0.72;
    } else if (zone === 'leg') {
      mult = 0.88;
      if (!enemy.legDamaged) {
        enemy.legDamaged = true;
        enemy.speed *= 0.68;
      }
    }

    // Drowned Machine takes reduced damage while water basin is still flooded!
    if (enemy.type === 'drowned_machine' && this.inWater) {
      mult *= 0.65;
    }

    const charDef = CHARACTERS[this.characterId];
    mult *= charDef.damageMult ?? 1.0;
    if (isCrit) {
      mult *= charDef.critMult ?? 1.0;
      if (this.characterId === 'ghost' && this.abilityActive) {
        mult *= 1.3;
      }
    }
    if (this.characterId === 'reaper' && this.abilityActive) {
      mult *= 1.15;
    }
    if (this.characterId === 'phantom' && this.abilityActive) {
      mult *= 1.45;
    }

    const finalDmg = Math.max(1, Math.round(baseDamage * mult));
    const lateralOffset =
      (hitPoint.x - enemy.position.x) * Math.cos(enemy.yaw) -
      (hitPoint.z - enemy.position.z) * Math.sin(enemy.yaw);
    if (enemy.neckState && (zone === 'neck' || zone === 'head')) {
      triggerNeckDamageReaction(enemy.neckState, finalDmg / Math.max(1, enemy.maxHealth), lateralOffset);
      this.fireSystem.spawnBurst(hitPoint, true, 12);
    }
    triggerMonsterStagger(enemy.anim, zone, lateralOffset, isCrit || finalDmg > 25);
    enemy.hurtTwitchTimer = isCrit ? 0.55 : 0.35;
    enemy.health = Math.max(0, enemy.health - finalDmg);
    enemy.hitFlashTimer = 0.11;
    this.hitMarkerTimer = 0.16;
    this.hitMarkerCrit = isCrit;
    this.audio.playHitMarker(isCrit);

    // Blood spray droplets + persistent floor blood pools on creature hits
    const isArmoredHit = zone === 'armor' || zone === 'arm_armor' || zone === 'chest_armor';
    if (!isArmoredHit) {
      this.spawnBloodSpray(hitPoint, enemy.position, isCrit || finalDmg > 25, isCrit ? 14 : 9);
      if (isCrit || finalDmg >= 20 || Math.random() < 0.45) {
        this.spawnBloodPool(
          hitPoint.x + (Math.random() - 0.5) * 0.6,
          hitPoint.z + (Math.random() - 0.5) * 0.6,
          enemy.position.y,
          (isCrit ? 1.25 : 0.9) + Math.random() * 0.45
        );
      }
    }

    if (enemy.health > 0) {
      const distDmg = enemy.position.distanceTo(this.camera.position);
      const dxD = enemy.position.x - this.camera.position.x;
      const dzD = enemy.position.z - this.camera.position.z;
      const panD = THREE.MathUtils.clamp((dxD * Math.cos(this.playerYaw) - dzD * Math.sin(this.playerYaw)) / (distDmg || 1), -1, 1);
      this.audio.playMonsterVocal(enemy.type, 'damage', distDmg, panD, 0, enemy.position.y - this.playerPos.y);
      enemy.vocalTimer = Math.max(enemy.vocalTimer, 0.48);
    } else {
      enemy.vocalTimer = Math.max(enemy.vocalTimer, 0.9);
    }

    if (enemy.state === 'PATROL' || enemy.state === 'SEARCH' || enemy.state === 'HIDING') {
      enemy.state = 'CHASE';
      enemy.lastKnownPlayerPos.copy(this.playerPos);
    }

    // Physical Destructible Armor Shedding
    const hpRatio = enemy.health / enemy.maxHealth;
    if (enemy.refs.destructibleArmor.length > 0) {
      let brokeAny = false;
      enemy.refs.destructibleArmor.forEach((da) => {
        if (!da.broken && hpRatio <= da.hpThreshold) {
          da.broken = true;
          da.mesh.visible = false;
          brokeAny = true;
        }
      });
      if (brokeAny) {
        this.spawnImpactParticles(hitPoint, 0xf59e0b, 14);
        this.audio.playArmorShatter(enemy.position.distanceTo(this.playerPos), 0);
      }
    }

    // Carrier / Broodmind Spawn Release below 55% HP
    if ((enemy.type === 'carrier' || enemy.type === 'broodmind') && !enemy.broodReleased && hpRatio <= 0.55) {
      enemy.broodReleased = true;
      if (enemy.refs.carrierSac) enemy.refs.carrierSac.scale.multiplyScalar(0.75);
      this.spawnImpactParticles(enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xef4444, 14);
      this.spawnRuntimeEnemy('crawler', enemy.position.clone().add(new THREE.Vector3(-1.1, 0, 0.8)));
      this.spawnRuntimeEnemy('crawler', enemy.position.clone().add(new THREE.Vector3(1.1, 0, 0.8)));
      this.showRadio('BIOMETRIC ALERT', `${enemy.type === 'broodmind' ? 'Broodmind' : 'Carrier'} ruptured — bio-crawlers emerging!`);
    }

    // TITANFORGED Multi-Phase Transitions
    if (enemy.type === 'titanforged') {
      if (hpRatio <= 0.75 && enemy.bossPhase < 2) {
        enemy.bossPhase = 2;
        this.audio.setBossPhase(2);
        this.setBossWarning('PHASE 2 — SHOULDER ARMOR SHATTERED', 2.2);
        if (enemy.refs.armParts) {
          enemy.refs.armParts.forEach((part, idx) => {
            if (idx % 2 === 0) part.visible = false;
          });
        }
        this.spawnImpactParticles(enemy.position.clone().add(new THREE.Vector3(0, 5.0, 0)), 0xf59e0b, 18);
        this.showRadio('COMBAT SCANNER', 'TITANFORGED Phase 2: Outer shoulder armor shattered! Target the Blood Worm Head!');
        this.audio.playEnemyRoar(6, true, 0);
        if (enemy.neckState) enemy.neckState.roarTimer = 1.4;
      }
      if (hpRatio <= 0.5 && !enemy.armArmorBroken) {
        enemy.armArmorBroken = true;
        enemy.bossPhase = 3;
        this.audio.setBossPhase(3);
        this.setBossWarning('PHASE 3 — THE HOLLOW EXPOSED', 2.6);
        enemy.hollowExposed = true;
        if (enemy.refs.chestHatchLeft) enemy.refs.chestHatchLeft.rotation.y = -1.35;
        if (enemy.refs.chestHatchRight) enemy.refs.chestHatchRight.rotation.y = 1.35;
        if (enemy.refs.hollowCavity) enemy.refs.hollowCavity.visible = true;
        if (enemy.neckState) enemy.neckState.roarTimer = 1.7;
        this.showRadio(
          'HELIOS BIOMETRIC ALERT',
          'THE HOLLOW IS OPEN! The Titanforged is only armor—something is inside its chest!'
        );
        this.audio.playEnemyRoar(4, true);
      }
      if (hpRatio <= 0.35 && !enemy.dwellerEmerged) {
        enemy.dwellerEmerged = true;
        enemy.bossPhase = 4;
        this.audio.setBossPhase(4);
        this.setBossWarning('PHASE 4 — THE HOLLOW DWELLER DETACHED!', 2.8);
        enemy.huskCollapsed = true;
        if (enemy.refs.hollowDweller) enemy.refs.hollowDweller.visible = false;
        this.spawnImpactParticles(enemy.position.clone().add(new THREE.Vector3(0, 4.0, 1.2)), 0xef4444, 24);
        this.audio.playTitanMechShutdown(enemy.position.distanceTo(this.playerPos), 0);
        this.audio.playHollowFrenzyShriek(6, 0);
        const emergePos = enemy.position.clone().add(new THREE.Vector3(0, 0, 3.2));
        this.spawnRuntimeEnemy('hollow_dweller', emergePos, Math.max(280, enemy.health));
        this.showRadio(
          'CRITICAL BREACH',
          'THE HOLLOW DWELLER HAS DETACHED FROM THE HUSK! Destroy the parasitic core creature!'
        );
      }
    }

    if (enemy.isBoss && enemy.type !== 'titanforged' && enemy.type !== 'hollow_dweller' && hpRatio <= 0.5 && enemy.bossPhase < 2) {
      enemy.bossPhase = 2;
      enemy.speed *= 1.18;
      this.audio.setBossPhase(2);
      this.audio.playEnemyRoar(5, true, 0);
      this.showRadio('BOSS PHASE 2', `${BOSS_DISPLAY_NAMES[enemy.type]?.name ?? 'HOSTILE TITAN'} entered rage phase!`);
    }

    if (enemy.type === 'hollow_dweller' && hpRatio <= 0.4 && enemy.bossPhase < 5) {
      enemy.bossPhase = 5;
      enemy.speed = 8.0;
      this.audio.setBossPhase(5);
      this.setBossWarning('FINAL PHASE — HOLLOW FRENZY!', 2.6);
      this.audio.playHollowFrenzyShriek(enemy.position.distanceTo(this.playerPos), 0);
      this.showRadio('CRITICAL', 'FINAL PHASE — THE HOLLOW DWELLER IS FRANTIC!');
    }

    if (enemy.health <= 0 && enemy.state !== 'DEAD') {
      if (this.isPatientZeroMode && enemy.faction === 'human_target') {
        this.convertOrKillPatientZeroTarget(enemy, hitPoint);
        return;
      }
      enemy.state = 'DEAD';
      if (enemy.type === 'the_former') {
        if (enemy.corpseId) {
          markCorpseDefeated(enemy.corpseId);
        }
        if (enemy.refs.formerRig) {
          enemy.refs.formerRig.corruptedMuzzleFlash.visible = false;
        }
      }
      this.enemiesDefeated += 1;
      this.campaign.totalKills += 1;
      this.killStreakCount = this.killStreakTimer > 0 ? this.killStreakCount + 1 : 1;
      this.killStreakTimer = 5.5;
      if (this.killStreakCount >= 3) {
        this.killStreakCount = 0;
        this.triggerQuip('kill_streak', 18);
      }
      const distKill = enemy.position.distanceTo(this.camera.position);
      const dxK = enemy.position.x - this.camera.position.x;
      const dzK = enemy.position.z - this.camera.position.z;
      const panK = THREE.MathUtils.clamp((dxK * Math.cos(this.playerYaw) - dzK * Math.sin(this.playerYaw)) / (distKill || 1), -1, 1);
      this.spawnImpactParticles(hitPoint, 0xdc2626, 16);
      this.spawnBloodSpray(hitPoint, enemy.position, true, 16);
      this.spawnBloodPool(
        enemy.position.x + (Math.random() - 0.5) * 0.35,
        enemy.position.z + (Math.random() - 0.5) * 0.35,
        enemy.position.y,
        enemy.isBoss ? 3.2 : 1.75 + Math.random() * 0.55
      );
      this.audio.playMonsterVocal(enemy.type, 'death', distKill, panK, 0, enemy.position.y - this.playerPos.y);
      if (enemy.type === 'titanforged') {
        this.audio.playTitanMechShutdown(distKill, panK);
      }

      // Salvage Core drops
      let salvageDrop = 0;
      if (enemy.isBoss) {
        salvageDrop = 3;
      } else if (
        enemy.type === 'scrapper' ||
        enemy.type === 'watcher' ||
        enemy.type === 'hunter' ||
        enemy.type === 'broodmind' ||
        enemy.type === 'void_walker' ||
        enemy.type === 'sentinel' ||
        enemy.type === 'carrier' ||
        enemy.type === 'brute_enemy'
      ) {
        salvageDrop = 1;
      } else if (this.enemiesDefeated % 3 === 0) {
        salvageDrop = 1;
      }
      if (salvageDrop > 0) {
        this.campaign.salvageCores += salvageDrop;
        this.salvageEarnedInLevel += salvageDrop;
        this.syncCampaignToStorage();
      }

      if ((enemy.type === 'carrier' || enemy.type === 'broodmind') && !enemy.broodReleased) {
        enemy.broodReleased = true;
        this.spawnRuntimeEnemy('crawler', enemy.position.clone().add(new THREE.Vector3(0.8, 0, 0.5)));
      }

      // Boss defeats per mission
      if (this.missionId === 'mission_crucible' && (enemy.type === 'titanforged' || enemy.type === 'hollow_dweller')) {
        this.audio.setBossMusic(false);
        this.missionEnded = true;
        this.completeCurrentMissionInCampaign();
        window.setTimeout(() => {
          this.callbacks.onMissionComplete(
            'THE TITANFORGED FELLED',
            'You shattered the armored shell and destroyed the Hollow Dweller tethered within.',
            this.buildChapterStats()
          );
        }, 1400);
        return;
      }

      if (enemy.isBoss && this.missionId !== 'mission_crucible') {
        this.audio.setBossMusic(false);
        if (this.missionId === 'mission_12') {
          if (this.forgeHitsCount < 6) {
            this.campaign.secretEndingUnlocked = true;
            this.syncCampaignToStorage();
            this.showRadio('ANOMALOUS SIGNAL', 'YOU HAVE DISCOVERED SOMETHING THAT WAS NEVER MEANT TO BE FOUND.');
            window.setTimeout(() => {
              this.showRadio('COSMIC TELEMETRY', 'AN UNEXPECTED SIGNAL HAS BEEN DETECTED BEYOND THE STARS.');
            }, 3200);
          }
          this.missionStage = 2;
          this.objectiveTitle = 'ACCESS MASTER HELIOS CONTROL SPIRE';
          this.objectiveDetail = 'Proceed north to the Control Spire (0, -94) to decide the fate of HELIOS.';
          this.objectiveTarget = { x: 0, z: -94 };
          this.showRadio('THE ORIGIN SHATTERED', 'Master HELIOS Control Spire unlocked ahead! (+3 Salvage Cores)');
        } else {
          this.missionStage = 2;
          const exitObj = this.world.interactables.find((i) => i.kind === 'level_exit');
          this.objectiveTitle = 'PROCEED TO NEXT SECTOR';
          this.objectiveDetail = `${BOSS_DISPLAY_NAMES[enemy.type]?.name ?? 'BOSS'} eliminated! Proceed to the exit gate (+3 Salvage Cores).`;
          if (exitObj) {
            this.objectiveTarget = { x: exitObj.position.x, z: exitObj.position.z };
          }
          this.showRadio('BOSS NEUTRALIZED', 'Sector exit unlocked. Advance to the extraction airlock!');
        }
      } else if (enemy.ambushTag === 'terminal_ambush') {
        const remainingAmbush = this.enemies.some(
          (e) => e.ambushTag === 'terminal_ambush' && e.state !== 'DEAD'
        );
        if (!remainingAmbush && this.missionStage === 3) {
          this.advanceMissionStage(4);
        }
      }
    }
  }

  private spawnImpactParticles(origin: THREE.Vector3, color: number, count: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    mat.userData.activeParticles = count;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 7,
          Math.random() * 5,
          (Math.random() - 0.5) * 7
        ),
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  private spawnBloodSpray(
    origin: THREE.Vector3,
    enemyPos: THREE.Vector3,
    heavy: boolean,
    count: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({ color: heavy ? 0xdc2626 : 0x991b1b });
    mat.userData.activeParticles = count;
    const outX = origin.x - enemyPos.x;
    const outZ = origin.z - enemyPos.z;
    const outLen = Math.hypot(outX, outZ) || 1;
    const nx = outX / outLen;
    const nz = outZ / outLen;

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sharedBloodGeo, mat);
      const scale = (heavy ? 0.85 : 0.65) + Math.random() * 0.9;
      mesh.scale.set(scale, scale * 1.15, scale);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      const speed = (heavy ? 4.8 : 3.2) + Math.random() * 3.8;
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          nx * speed + (Math.random() - 0.5) * 3.6,
          1.2 + Math.random() * (heavy ? 4.4 : 3.1),
          nz * speed + (Math.random() - 0.5) * 3.6
        ),
        life: 0.42 + Math.random() * 0.35,
        maxLife: 0.77,
        isBlood: true,
      });
    }
  }

  private spawnSporeBurstParticles(origin: THREE.Vector3, intensity: number): void {
    const count = Math.round(5 + THREE.MathUtils.clamp(intensity, 0, 1) * 5);
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() < 0.55 ? 0x7f1d1d : 0x1c0a0d,
      transparent: true,
      opacity: 0.85,
    });
    mat.userData.activeParticles = count;

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sharedBloodGeo, mat);
      const scale = 0.55 + Math.random() * 0.75;
      mesh.scale.setScalar(scale);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.28,
        origin.y + 0.08 + Math.random() * 0.16,
        origin.z + (Math.random() - 0.5) * 0.28
      );
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const radialSpeed = 0.9 + Math.random() * 2.4 * (0.6 + intensity * 0.6);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * radialSpeed,
          1.4 + Math.random() * 2.6,
          Math.sin(angle) * radialSpeed
        ),
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
      });
    }
  }

  private spawnBloodPool(x: number, z: number, hintY: number, targetScale: number): void {
    const MAX_BLOOD_POOLS = 42;
    if (this.bloodPools.length >= MAX_BLOOD_POOLS) {
      const oldest = this.bloodPools.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }

    const sample = sampleFloorHeight(this.world.ramps, x, z, hintY, 0.55);
    const floorY =
      sample.ramp !== null
        ? sample.y
        : this.missionId === 'mission_01' && Math.abs(x) < 2.0 && z > 33.8 && z < 42.0
          ? 0.25
          : 0;

    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.bloodDecalMap,
      color: 0x7f1d1d,
      emissive: 0x450a0a,
      emissiveIntensity: 0.24,
      roughness: 0.16,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const mesh = new THREE.Mesh(this.bloodPoolGeo, mat);
    mesh.position.set(x, floorY + 0.024, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(
      -Math.PI / 2 + Math.atan(sample.slopeZ),
      Math.random() * Math.PI * 2,
      -Math.atan(sample.slopeX)
    );
    const startScale = targetScale * 0.32;
    mesh.scale.set(startScale, startScale, 1);
    this.scene.add(mesh);

    this.bloodPools.push({
      mesh,
      mat,
      age: 0,
      maxScale: targetScale,
    });
  }

  private spawnTracerBeam(start: THREE.Vector3, end: THREE.Vector3, color: number): void {
    const dist = start.distanceTo(end);
    if (dist < 0.3) return;
    const len = Math.min(dist, 42);
    const geo = new THREE.CylinderGeometry(0.012, 0.018, len, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const dir = end.clone().sub(start).normalize();
    mesh.position.copy(start).addScaledVector(dir, len * 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.075, maxLife: 0.075 });
  }

  private findClosestInteractable(): InteractableObject | null {
    let best: InteractableObject | null = null;
    let bestScore = Infinity;
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(_dir);

    for (const item of this.world.interactables) {
      if (item.consumed || !item.mesh.visible) continue;
      const dist = item.position.distanceTo(this.playerPos);
      if (dist > item.radius + 0.9) continue;
      _vec3A.copy(item.position).sub(this.camera.position).normalize();
      const dot = _vec3A.dot(_dir);
      const minDot = dist < 2.4 ? 0.15 : 0.42;
      if (dot > minDot) {
        const score = dist / Math.max(0.25, dot);
        if (score < bestScore) {
          best = item;
          bestScore = score;
        }
      }
    }
    return best;
  }

  private openPuzzleModal(puzzleId: string, target: InteractableObject): void {
    if (!PUZZLES[puzzleId]) return;
    this.activePuzzleId = puzzleId;
    this.activePuzzleTarget = target;
    this.keys = {};
    this.setPaused(true);
    this.pushHud(true);
  }

  private checkLevel4Progression(): void {
    const hasTransport = this.activatedInteractables.has('l4_transport');
    const hasComms = this.solvedPuzzles.has('puz_04_comms');
    const count = (hasTransport ? 1 : 0) + (hasComms ? 1 : 0);
    this.subObjectiveProgress = `OBJECTIVES: ${count} / 2`;
    if (hasTransport && hasComms) {
      this.missionStage = 2;
      this.objectiveTitle = 'REACH HIGHWAY 9 EXTRACTION';
      this.objectiveDetail = 'Both systems online! Proceed north to the Iron Factory tunnel (0, -96).';
      this.objectiveTarget = { x: 0, z: -96 };
      this.subObjectiveProgress = null;
      this.showRadio('EVAC ROUTE CLEAR', 'Transport and comms tower active. Move to the Iron Factory access gate!');
    } else if (hasTransport) {
      this.missionStage = 1;
      this.objectiveTarget = { x: 18, z: -74 };
    } else if (hasComms) {
      this.missionStage = 1;
      this.objectiveTarget = { x: -20, z: -68 };
    }
  }

  private tryInteract(): void {
    const target = this.findClosestInteractable();
    const npcTarget = this.findClosestTransformableNpc();
    if (
      npcTarget &&
      (!target || npcTarget.position.distanceTo(this.playerPos) <= target.position.distanceTo(this.playerPos) + 0.35)
    ) {
      this.animState.inspectTimer = 0;
      this.animState.idleSeconds = 0;
      this.interactAnimTimer = this.animState.interactDuration;
      this.animState.interactTimer = this.animState.interactDuration;
      this.beginNpcTransformation(npcTarget, 'interact');
      return;
    }

    if (!target) return;
    this.animState.inspectTimer = 0;
    this.animState.idleSeconds = 0;
    this.interactAnimTimer = this.animState.interactDuration;
    this.animState.interactTimer = this.animState.interactDuration;
    this.audio.playClick(true);

    if (target.kind === 'npc_ally' && target.npcId) {
      const lines = STORY_NPC_LINES[target.npcId];
      const idx = this.npcLineIndices[target.id] ?? 0;
      const line = lines[idx % lines.length];
      this.npcLineIndices[target.id] = idx + 1;
      this.showRadio(line.speaker, line.text);
      this.audio.playVoiceCadence(line.pitchHz, line.timbre, 5);
      if (!this.activatedInteractables.has(target.id)) {
        this.activatedInteractables.add(target.id);
        if (target.npcId === 'raven_09') {
          if (!this.keycards.includes('CHECKPOINT_KEYCARD')) {
            this.keycards.push('CHECKPOINT_KEYCARD');
            this.syncInventoryList();
          }
          this.armor = Math.min(this.maxArmor, this.armor + 25);
        } else if (target.npcId === 'vex') {
          this.medkits += 1;
          this.weaponStates.forEach((ws) => {
            const def = getUpgradedWeaponStats(ws.id, this.campaign.weaponUpgrades[ws.id]);
            ws.reserveAmmo = Math.min(def.reserveMax, ws.reserveAmmo + def.magSize * 2);
          });
          this.syncInventoryList();
        }
        this.syncCampaignToStorage();
      }
      this.pushHud(true);
      return;
    }

    const isLootContainer =
      target.kind === 'medkit' ||
      target.kind === 'ammo' ||
      target.kind === 'battery' ||
      target.kind === 'secret_cache';

    if (isLootContainer) {
      if (target.hasTheBook === undefined) {
        target.hasTheBook = Math.random() < 0.3; // 30% random spawn chance for 'The Book'
      }
      if (target.hasTheBook && !target.bookCollected) {
        target.bookCollected = true;
        const sprintKeyActive = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
        if (sprintKeyActive) {
          // Trigger immediate, high-intensity jumpscare sequence using existing audio and visual systems
          this.audio.playScreamerShriek(1.5, 0);
          this.audio.playSilhouetteStinger();
          this.audio.playEnemyRoar(2, true, 0);
          this.damageFlash = 0.95;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.09);
          this.showRadio('THE BOOK DISCOVERED', 'ANOMALOUS CODEX RECOVERED — IT SAW YOU RUNNING.');
        } else {
          this.showRadio('THE BOOK DISCOVERED', 'Anomalous codex "The Book" recovered from loot container.');
        }
        if (!this.collectedLoreIds.includes('doc_the_book')) {
          this.collectedLoreIds.push('doc_the_book');
          this.levelDocsFound += 1;
          this.callbacks.onLoreCollected('doc_the_book');
        }
        if (!this.inventory.some((i) => i.id === 'the_book')) {
          this.inventory.push({
            id: 'the_book',
            name: 'THE BOOK',
            kind: 'intel',
            description: 'An anomalous codex bound in cold metallic leather. Found inside a loot container.',
            quantity: 1,
          });
        }
        this.syncCampaignToStorage();
      }
    }

    if (target.kind === 'apc_hatch') {
      target.consumed = true;
      this.apcOpenAnim = 0.01;
      if (this.world.apcColliderIndex !== undefined) {
        this.world.colliders[this.world.apcColliderIndex].maxY = -10;
      }
      this.navGrid?.rebuild(this.world.colliders, this.world.destructibleBarricades, this.world.ramps);
      this.soundBus.emit(target.position.x, target.position.y, target.position.z, 24, 'door_open', this.elapsedSeconds);
      this.advanceMissionStage(1);
      this.pushHud(true);
      return;
    }

    if (target.kind === 'medkit') {
      target.consumed = true;
      target.mesh.visible = false;
      if (this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + 35);
      } else {
        this.medkits += 1;
      }
      this.syncInventoryList();
      this.syncCampaignToStorage();
      return;
    }

    if (target.kind === 'ammo') {
      target.consumed = true;
      target.mesh.visible = false;
      this.weaponStates.forEach((ws) => {
        const def = getUpgradedWeaponStats(ws.id, this.campaign.weaponUpgrades[ws.id]);
        ws.reserveAmmo = Math.min(def.reserveMax, ws.reserveAmmo + def.magSize * 2);
      });
      this.syncCampaignToStorage();
      return;
    }

    if (target.kind === 'battery') {
      target.consumed = true;
      target.mesh.visible = false;
      this.flashlightBattery = 100;
      return;
    }

    if (target.kind === 'keycard') {
      target.consumed = true;
      target.mesh.visible = false;
      this.keycards.push('CHECKPOINT_KEYCARD');
      this.activatedInteractables.add(target.id);
      this.syncInventoryList();
      this.showRadio('KEY ACQUIRED', 'Access keycard secured. Proceed to the power / gate override.');
      return;
    }

    if (target.kind === 'educational_scan' && target.educationId) {
      // Keep the 3D object visible and persistent in the world; mark scanned for beacon clearing
      target.consumed = false;
      target.scannedOnce = true;
      target.mesh.visible = true;
      const ringMesh = target.mesh.userData?.ringMesh as THREE.Mesh | undefined;
      if (ringMesh && ringMesh.material instanceof THREE.MeshBasicMaterial) {
        ringMesh.material.color.setHex(0x38bdf8);
        ringMesh.material.opacity = 0.25;
      }
      this.setEducationModalOpen(target.educationId);
      this.callbacks.onOpenEducation?.(target.educationId);
      return;
    }

    if (target.kind === 'lore' && target.loreId) {
      target.consumed = true;
      target.mesh.visible = false;
      if (!this.collectedLoreIds.includes(target.loreId)) {
        this.collectedLoreIds.push(target.loreId);
        this.levelDocsFound += 1;
        this.callbacks.onLoreCollected(target.loreId);
      } else {
        this.levelDocsFound += 1;
      }
      this.syncCampaignToStorage();
      const entry = LORE_ENTRIES[target.loreId];
      if (entry) this.showRadio(entry.title, entry.content.slice(0, 145) + '...');

      if (this.missionId === 'mission_11' && target.loreId === 'doc_signal_truth') {
        this.missionStage = 2;
        this.objectiveTitle = 'BOARD DROP POD TO CHAMBER ZERO';
        this.objectiveDetail = 'Signal origin uncovered! Proceed to the orbital drop pod (0, -90).';
        this.objectiveTarget = { x: 0, z: -90 };
      }
      this.pushHud(true);
      return;
    }

    if (target.kind === 'puzzle' || (target.kind === 'generator' && target.puzzleId)) {
      if (target.puzzleId && !this.solvedPuzzles.has(target.puzzleId)) {
        this.openPuzzleModal(target.puzzleId, target);
        return;
      }
    }

    if (target.kind === 'generator') {
      target.consumed = true;
      this.powerRestored = true;
      this.soundBus.emit(target.position.x, target.position.y, target.position.z, 38, 'generator_on', this.elapsedSeconds);
      if (this.world.powerCableMesh) {
        const mat = this.world.powerCableMesh.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(0x22c55e);
        mat.emissiveIntensity = 1.6;
      }
      this.showRadio('GRID RESTORED', 'Auxiliary power routed to Checkpoint Kestrel Gate.');
      this.audio.playAlarmBeep();
      this.objectiveTitle = 'UNLOCK CHECKPOINT GATE';
      this.objectiveDetail = 'Return to the Checkpoint Override Panel (6.4, -27) to open the blast gate.';
      this.objectiveTarget = { x: 6.4, z: -26.8 };
      return;
    }

    if (target.kind === 'save_point') {
      this.saveCheckpoint(target.id);
      this.audio.playSaveChime();
      this.showRadio('FIELD TERMINAL', 'Progress & Armory inventory saved to local databank.');
      this.pushHud(true);
      return;
    }

    if (target.kind === 'workbench') {
      this.syncCampaignToStorage();
      this.workbenchOpen = true;
      this.setPaused(true);
      this.pushHud(true);
      return;
    }

    if (target.kind === 'secret_cache') {
      target.consumed = true;
      target.mesh.visible = false;
      const reward = this.missionId === 'mission_12' ? 3 : 2;
      this.campaign.salvageCores += reward;
      this.salvageEarnedInLevel += reward;
      this.levelSecretsFound += 1;
      if (target.secretId && !this.campaign.secretsFoundIds.includes(target.secretId)) {
        this.campaign.secretsFoundIds.push(target.secretId);
      }
      this.secretToast = {
        title: target.secretTitle || 'HIDDEN SUPPLY CACHE',
        salvage: reward,
        timer: 4.5,
      };
      this.audio.playPuzzleSolve();
      this.syncCampaignToStorage();
      this.pushHud(true);
      return;
    }

    if (target.kind === 'vent_valve') {
      target.consumed = true;
      this.activatedInteractables.add(target.id);
      this.audio.playDoorHydraulicOpen();
      this.showRadio('VENTILATION RESTORED', 'Turbine B-2 active! Spore haze clearing across the sub-level.');
      this.objectiveTarget = { x: -20, z: -24 };
      return;
    }

    if (target.kind === 'research_drive') {
      target.consumed = true;
      target.mesh.visible = false;
      this.activatedInteractables.add(target.id);
      this.drivesCollected += 1;
      this.subObjectiveProgress = `DRIVES: ${this.drivesCollected} / 3`;
      this.showRadio('DATA RECOVERED', `Research Drive ${this.drivesCollected}/3 secured.`);
      if (target.id === 'l3_drive_3') {
        this.audio.playEnemyRoar(6, true);
        this.showRadio('CONTAINMENT BREACH!', 'Containment cylinder ruptured! Watchers & Scrappers converging!');
        this.enemies.forEach((e) => {
          if (e.ambushTag === 'genesis_breach') {
            e.active = true;
            e.refs.group.visible = true;
            e.state = 'CHASE';
          }
        });
      }
      if (this.drivesCollected >= 3) {
        this.missionStage = 1;
        this.objectiveTitle = 'UNLOCK CENTRAL LABORATORY';
        this.objectiveDetail = 'All 3 drives recovered! Solve the Central Lab Cipher (-5.2, -64.2).';
        this.objectiveTarget = { x: -5.2, z: -64.2 };
      }
      return;
    }

    if (target.kind === 'transport_console') {
      target.consumed = true;
      this.activatedInteractables.add(target.id);
      this.audio.playAlarmBeep();
      this.showRadio('TRANSPORT SECURED', 'Military transport unlocked and ready near Highway 9.');
      this.checkLevel4Progression();
      return;
    }

    if (target.kind === 'hazard_switch') {
      target.consumed = true;
      this.activatedInteractables.add(target.id);
      this.audio.playMachineCrusher();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.04);
      const boss = this.enemies.find((e) => e.type === 'forgemaster' && e.state !== 'DEAD');
      if (boss) {
        boss.stunTimer = 3.5;
        boss.state = 'STUNNED';
        const purgeDmg = Math.round(boss.maxHealth * 0.24);
        this.fireSystem.spawnBurst(boss.position.clone().add(new THREE.Vector3(0, 3, 0)), false, 30);
        this.damageEnemy(boss, purgeDmg, 'head', boss.position.clone().add(new THREE.Vector3(0, 3, 0)));
        this.showRadio('CRUCIBLE PURGE!', 'Superheated slag flooded THE FORGEMASTER—armor melted & stunned for 3.5s!');
      } else {
        this.showRadio('CRUCIBLE PURGE!', 'Molten slag purge discharged across the foundry deck.');
      }
      return;
    }

    if (target.kind === 'pump_switch') {
      if (!this.solvedPuzzles.has('puz_07_pump')) {
        this.showRadio('PUMPS UNPOWERED', 'Solve the Sump Flow Equation (-12, 8) before draining the bays.');
        return;
      }
      target.consumed = true;
      this.activatedInteractables.add(target.id);
      this.pumpsDrained += 1;
      this.audio.playWaterDrain();
      if (target.waterSectionId) {
        const ws = this.world.waterSections?.find((w) => w.state.id === target.waterSectionId);
        if (ws) ws.state.targetY = ws.state.drainedY;
      }
      this.subObjectiveProgress = `BAYS DRAINED: ${this.pumpsDrained} / 3`;
      this.showRadio('SUMP PUMP ACTIVE', `Bay drained (${this.pumpsDrained}/3). Water levels dropping.`);
      if (this.pumpsDrained >= 3) {
        this.missionStage = 1;
        this.subObjectiveProgress = null;
        this.objectiveTitle = 'DEFEAT THE DROWNED MACHINE';
        this.objectiveDetail = 'All bays drained! Hidden Hydrology Chamber unmasked on East flank; neutralize THE DROWNED MACHINE.';
        this.objectiveTarget = { x: 0, z: -76 };
        this.audio.setBossMusic(true);
      }
      return;
    }

    if (target.kind === 'comm_relay') {
      target.consumed = true;
      this.audio.playRadioStatic();
      if (target.loreId && !this.collectedLoreIds.includes(target.loreId)) {
        this.collectedLoreIds.push(target.loreId);
        this.levelDocsFound += 1;
        this.callbacks.onLoreCollected(target.loreId);
      }
      this.syncCampaignToStorage();
      this.showRadio('DEAD RELAY 04', '"The Choir rerouted the grid into HELIOS... DO NOT LET THEM HEAR YOU."');
      return;
    }

    if (target.kind === 'locked_container') {
      const canOpen =
        this.keycards.includes('CHECKPOINT_KEYCARD') ||
        this.characterId === 'nyx' ||
        this.characterId === 'engineer';
      if (!canOpen) {
        this.showRadio('CONTAINER LOCKED', 'Requires Checkpoint Keycard or Engineer encryption bypass.');
        return;
      }
      target.consumed = true;
      target.mesh.scale.y = 0.45;
      this.medkits += 1;
      this.weaponStates.forEach((ws) => {
        const def = getUpgradedWeaponStats(ws.id, this.campaign.weaponUpgrades[ws.id]);
        ws.reserveAmmo = Math.min(def.reserveMax, ws.reserveAmmo + def.magSize * 2);
      });
      if (target.loreId && !this.collectedLoreIds.includes(target.loreId)) {
        this.collectedLoreIds.push(target.loreId);
        this.levelDocsFound += 1;
        this.callbacks.onLoreCollected(target.loreId);
      }
      this.syncInventoryList();
      this.syncCampaignToStorage();
      this.showRadio('SCRAPBORN CACHE OPENED', 'Recovered +1 Medkit, ammunition magazines, and Scrapborn manifest.');
      return;
    }

    if (target.kind === 'gate_panel') {
      const canBypass = this.characterId === 'nyx' || this.characterId === 'engineer';
      if (this.missionId === 'mission_02') {
        if (!this.activatedInteractables.has('l2_vent_valve')) {
          this.showRadio('VENTILATION LOCK', 'Restore Turbine B-2 (-20, -6) before opening the north blast door.');
          return;
        }
        if (!this.solvedPuzzles.has('puz_02_elec') && !canBypass) {
          this.showRadio('GRID UNCALIBRATED', 'Solve the Electrical Relay Puzzle (-20, -24) first.');
          return;
        }
        if (!this.keycards.includes('CHECKPOINT_KEYCARD') && !canBypass) {
          this.showRadio('KEY REQUIRED', 'Recover the Maintenance Access Key from the East Room (20, -8).');
          return;
        }
        target.consumed = true;
        if (target.doorId) this.openDynamicDoor(target.doorId);
        this.missionStage = 2;
        this.objectiveTitle = 'ENTER PROJECT GENESIS';
        this.objectiveDetail = 'Blast door unlocked! Proceed north to the laboratory lift (0, -88).';
        this.objectiveTarget = { x: 0, z: -88 };
        this.saveCheckpoint('l2_blast_gate');
        return;
      }

      if (!this.powerRestored && !canBypass) {
        this.showRadio('LOCKED — NO POWER', 'Follow the red power cable up the west ramp to restore generator power.');
        return;
      }
      if (!this.keycards.includes('CHECKPOINT_KEYCARD') && !canBypass) {
        this.showRadio('ACCESS DENIED', 'Checkpoint Keycard required. Check the east guard booth.');
        return;
      }
      target.consumed = true;
      this.gateUnlocked = true;
      this.gateOpenAnim = 0.01;
      if (this.world.gateColliderIndex !== undefined) {
        this.world.colliders[this.world.gateColliderIndex].maxY = -10;
      }
      this.navGrid?.rebuild(this.world.colliders, this.world.destructibleBarricades, this.world.ramps);
      this.soundBus.emit(target.position.x, target.position.y, target.position.z, 26, 'door_open', this.elapsedSeconds);
      this.advanceMissionStage(2);
      this.saveCheckpoint('checkpoint_gate');
      return;
    }

    if (target.kind === 'terminal') {
      target.consumed = true;
      this.terminalAccessed = true;
      this.advanceMissionStage(3);
      this.saveCheckpoint('helios_terminal');
      return;
    }

    if (target.kind === 'final_recording') {
      target.consumed = true;
      target.mesh.visible = false;
      if (!this.collectedLoreIds.includes('audio_sentinel_blackbox')) {
        this.collectedLoreIds.push('audio_sentinel_blackbox');
        this.levelDocsFound += 1;
        this.callbacks.onLoreCollected('audio_sentinel_blackbox');
      }
      this.advanceMissionStage(5);
      return;
    }

    if (target.kind === 'pz_sample_pod') {
      target.consumed = true;
      this.pzExposed = true;
      this.pzMutationStage = 'EARLY_MUTATION';
      this.missionStage = 1;
      this.openDynamicDoor('pz_quarantine_gate');
      this.audio.playZombieInfectionStinger();
      this.audio.playEnemyRoar(3, false, 0);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.048);
      this.spawnImpactParticles(target.position.clone().add(new THREE.Vector3(0, 1.15, 0)), 0xe11d48, 28);
      this.objectiveTitle = `INFECT HOSTS (0 / ${this.pzInfectedQuota})`;
      this.objectiveDetail =
        'Meteor specimen ruptured into your bloodstream! Press [LMB] Claw Strike, [Q] Spore Burst, [C] Stealth Ambush, [RMB] Predator Pounce.';
      this.subObjectiveProgress = `INFECTED: 0 / ${this.pzInfectedQuota}`;
      const firstHuman = this.enemies.find((e) => e.active && e.state !== 'DEAD' && e.faction === 'human_target');
      this.objectiveTarget = firstHuman
        ? { x: firstHuman.position.x, z: firstHuman.position.z }
        : { x: 0, z: -28 };
      this.showRadio(
        'PATIENT ZERO // FIRST EXPOSURE',
        'Containment glass shattered! Alien spores surging through your veins—break through Bay A!'
      );
      this.pushHud(true);
      return;
    }

    if (target.kind === 'biomass_node') {
      target.consumed = true;
      target.mesh.visible = false;
      this.health = Math.min(this.maxHealth, this.health + 40);
      this.bodyCondition.head = 100;
      this.bodyCondition.torso = 100;
      this.bodyCondition.arms = 100;
      this.bodyCondition.legs = 100;
      this.pzSporeCharges = Math.min(this.pzSporeMaxCharges, this.pzSporeCharges + 1);
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + 1;
      this.salvageEarnedInLevel += 1;
      this.audio.playMedicHeal();
      this.spawnImpactParticles(target.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xe11d48, 14);
      this.showRadio('BIOMASS ABSORBED', '+40 HP, +1 Spore Charge, +1 Biomass Core.');
      this.syncCampaignToStorage();
      this.pushHud(true);
      return;
    }

    if (target.kind === 'level_exit') {
      const req = target.stageReq ?? 1;
      if (this.missionStage < req) {
        this.showRadio(
          this.isPatientZeroMode ? 'BREACH SEALED' : 'EXIT SEALED',
          this.isPatientZeroMode
            ? 'Reach the infection quota and assimilate any sector commander before advancing.'
            : 'Complete the current sector objective before descending.'
        );
        return;
      }
      target.consumed = true;
      this.missionEnded = true;
      this.audio.setBossMusic(false);
      this.audio.playDoorHydraulicOpen();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.completeCurrentMissionInCampaign();
      const stats = this.buildChapterStats();
      this.callbacks.onMissionComplete(
        `${this.missionDef.title} CLEARED`,
        this.isPatientZeroMode
          ? `Patient Zero overran ${this.missionDef.title} (${this.pzInfectedCount} hosts infected, +${this.missionDef.isBossMission ? 3 : 2} Biomass Cores).`
          : `Operative ${CHARACTERS[this.characterId].callsign} secured the extraction route (+${this.missionDef.isBossMission ? 3 : 2} Bonus Salvage Cores).`,
        stats
      );
      return;
    }

    if (target.kind === 'ending_console') {
      const req = target.stageReq ?? 2;
      if (this.missionStage < req) {
        this.showRadio('SPIRE LOCKED', 'Neutralize THE ORIGIN before accessing the Master HELIOS Control Spire.');
        return;
      }
      this.endingChoiceOpen = true;
      this.setPaused(true);
      this.pushHud(true);
      return;
    }

    this.pushHud(true);
  }

  private completeCurrentMissionInCampaign(): void {
    const bonus = this.missionDef.isBossMission ? 3 : 2;
    if (this.isPatientZeroMode) {
      this.campaign.pzBiomassCores = (this.campaign.pzBiomassCores ?? 0) + bonus;
      this.salvageEarnedInLevel += bonus;
      const completed = [...(this.campaign.pzCompletedMissionIds ?? [])];
      if (!completed.includes(this.missionId)) {
        completed.push(this.missionId);
      }
      this.campaign.pzCompletedMissionIds = completed;
      const curUnlocked = this.campaign.pzUnlockedLevel ?? 1;
      if (this.missionDef.number >= curUnlocked) {
        this.campaign.pzUnlockedLevel = Math.min(12, this.missionDef.number + 1);
      }
      this.syncCampaignToStorage();
      return;
    }
    this.campaign.salvageCores += bonus;
    this.salvageEarnedInLevel += bonus;
    if (!this.campaign.completedMissionIds.includes(this.missionId)) {
      this.campaign.completedMissionIds.push(this.missionId);
    }
    if (!this.missionDef.isBonusArena && this.missionDef.number >= this.campaign.unlockedLevel) {
      this.campaign.unlockedLevel = Math.min(12, this.missionDef.number + 1);
    }
    this.syncCampaignToStorage();
  }

  private buildChapterStats(): ChapterStats {
    return {
      missionId: this.missionId,
      missionNumber: this.missionDef.number,
      missionTitle: this.missionDef.title,
      enemiesDefeated: this.enemiesDefeated,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      salvageEarned: this.salvageEarnedInLevel,
      docsFound: this.levelDocsFound,
      docsTotal: this.missionDef.docCount,
      secretsFound: this.levelSecretsFound,
      secretsTotal: this.missionDef.secretCount,
    };
  }

  private advanceMissionStage(stage: number): void {
    this.missionStage = stage;
    if (stage === 1) {
      this.objectiveTitle = 'EXPLORE NEW EDEN & BREACH CHECKPOINT';
      this.objectiveDetail = 'Solve the west catwalk generator (-16, -22) and recover the Checkpoint Keycard (12.8, -14).';
      this.objectiveTarget = { x: 0, z: -26 };
      this.showRadio('RECON LOG', 'New Eden perimeter compromised. THE SCRAPPER patrols the industrial avenue.');
    } else if (stage === 2) {
      this.objectiveTitle = 'LOCATE WORKING MILITARY TERMINAL';
      this.objectiveDetail = 'Proceed north past the alien spire to the active HELIOS terminal.';
      this.objectiveTarget = { x: 0, z: -72 };
      this.showRadio('CHECKPOINT CLEARED', 'HELIOS signal strength spiking ahead. Underground hatch lies beyond the terminal.');
    } else if (stage === 3) {
      this.objectiveTitle = 'SURVIVE AMBUSH / ENTER UNDERGROUND';
      this.objectiveDetail = 'Defeat the Sentinel ambush or enter the Underground Facility hatch north of the console (0, -80).';
      this.objectiveTarget = { x: 0, z: -80.4 };
      this.showRadio('HELIOS TERMINAL', 'ALERT: HELIOS global array hijacked — deep-space beacon transmitting! HOSTILES INBOUND!');
      this.audio.playEnemyRoar(10, true);
      this.enemies.forEach((e) => {
        if (e.ambushTag === 'terminal_ambush') {
          e.active = true;
          e.refs.group.visible = true;
          e.state = 'CHASE';
        }
      });
      const bb = this.world.interactables.find((i) => i.id === 'final_blackbox');
      if (bb) bb.mesh.visible = true;
    } else if (stage === 4) {
      this.objectiveTitle = 'DESCEND INTO THE UNDERGROUND';
      this.objectiveDetail = 'Enter the Underground Facility hatch (0, -80) or inspect the HELIOS blackbox (1.8, -72).';
      this.objectiveTarget = { x: 0, z: -80.4 };
      this.showRadio('THREAT NEUTRALIZED', 'Underground Vault Hatch unlocked directly ahead!');
    } else if (stage === 5) {
      this.objectiveTitle = 'THE WORLD HAS ROTTEN';
      this.objectiveDetail = 'Something immense is moving through the ruins...';
      this.objectiveTarget = null;
      this.showRadio('BLACKBOX RECORDING', '"HELIOS was never supposed to transmit. Shut it down before—"');
      this.audio.playRadioStatic();
      this.audio.playEnemyRoar(15, true);
      if (this.world.distantTitan) {
        this.world.distantTitan.group.visible = true;
      }
      this.finaleTimer = 4.6;
    }
  }

  private syncInventoryList(): void {
    const items: InventoryItem[] = [
      {
        id: 'item_medkit',
        name: 'Tactical Medkit',
        kind: 'medkit',
        description: 'Press [H] to restore 35 Health.',
        quantity: this.medkits,
      },
      {
        id: 'item_salvage',
        name: 'Salvage Cores',
        kind: 'salvage',
        description: 'Used at Armory Workbenches to upgrade weapons & unlock new hardware.',
        quantity: this.campaign.salvageCores,
      },
    ];
    if (this.keycards.includes('CHECKPOINT_KEYCARD')) {
      items.push({
        id: 'item_keycard',
        name: 'Facility Access Keycard',
        kind: 'keycard',
        description: 'Unlocks sealed security gates and military containers.',
        quantity: 1,
      });
    }
    this.inventory = items;
  }

  private disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
  }

  private getEnemyCollisionRadius(type: EnemyType): number {
    return type === 'titanforged' ||
      type === 'forgemaster' ||
      type === 'titan' ||
      type === 'origin' ||
      type === 'guardian'
      ? 1.4
      : type === 'hunter' ||
          type === 'harvester' ||
          type === 'brute_enemy' ||
          type === 'sentinel' ||
          type === 'drowned_machine' ||
          type === 'helios_unit'
        ? 0.92
        : 0.48;
  }

  private raycastWorldColliders(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number
  ): { dist: number; point: THREE.Vector3; colliderIndex: number } | null {
    let bestT = maxDist;
    let bestIdx = -1;

    for (let i = 0; i < this.world.colliders.length; i++) {
      const box = this.world.colliders[i];
      if (box.maxY < 0.1) continue;

      let tmin = 0;
      let tmax = bestT;

      // X slab
      if (Math.abs(dir.x) < 1e-6) {
        if (origin.x < box.minX || origin.x > box.maxX) continue;
      } else {
        const invX = 1 / dir.x;
        let t1 = (box.minX - origin.x) * invX;
        let t2 = (box.maxX - origin.x) * invX;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Y slab
      if (Math.abs(dir.y) < 1e-6) {
        if (origin.y < box.minY || origin.y > box.maxY) continue;
      } else {
        const invY = 1 / dir.y;
        let t1 = (box.minY - origin.y) * invY;
        let t2 = (box.maxY - origin.y) * invY;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Z slab
      if (Math.abs(dir.z) < 1e-6) {
        if (origin.z < box.minZ || origin.z > box.maxZ) continue;
      } else {
        const invZ = 1 / dir.z;
        let t1 = (box.minZ - origin.z) * invZ;
        let t2 = (box.maxZ - origin.z) * invZ;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin > 0.02 && tmin < bestT) {
        bestT = tmin;
        bestIdx = i;
      }
    }

    if (bestIdx < 0) return null;
    return {
      dist: bestT,
      point: new THREE.Vector3(
        origin.x + dir.x * bestT,
        origin.y + dir.y * bestT,
        origin.z + dir.z * bestT
      ),
      colliderIndex: bestIdx,
    };
  }

  private getEnemyCapsuleHeight(type: EnemyType): number {
    const profile = MONSTER_PROFILES[type];
    if (profile.weightClass === 'boss') return 3.6;
    if (profile.weightClass === 'large') return 2.45;
    if (profile.weightClass === 'small') return 1.1;
    return 1.85;
  }

  private resolveHorizontalCollision(
    x: number,
    z: number,
    y: number,
    radius = 0.48,
    entityHeight = 1.65
  ): { x: number; z: number } {
    let nx = x;
    let nz = z;
    for (let pass = 0; pass < 2; pass++) {
      for (const box of this.world.colliders) {
        if (box.maxY < 0.25) continue;
        // Skip thin overhead floor slabs when entity is standing cleanly on top or walking underneath
        if (y + entityHeight <= box.minY + 0.04 || y >= box.maxY - 0.06) continue;
        const closestX = Math.max(box.minX, Math.min(nx, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(nz, box.maxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.0001;
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        }
      }
    }
    return { x: nx, z: nz };
  }

  /**
   * Prevents monsters from clipping upward through ceilings, upper balcony slabs, or low overhangs.
   */
  private resolveCeilingHeight(
    x: number,
    z: number,
    y: number,
    radius: number,
    entityHeight: number
  ): number {
    let lowestCeil = Infinity;
    for (let i = 0; i < this.world.colliders.length; i++) {
      const box = this.world.colliders[i];
      if (box.minY <= y + 0.35) continue;
      if (x + radius < box.minX || x - radius > box.maxX || z + radius < box.minZ || z - radius > box.maxZ) {
        continue;
      }
      if (box.minY < lowestCeil) {
        lowestCeil = box.minY;
      }
    }
    if (lowestCeil < Infinity && y + entityHeight > lowestCeil - 0.04) {
      return Math.max(0, lowestCeil - entityHeight - 0.04);
    }
    return y;
  }

  private moveEnemyWithCollision(
    enemy: EnemyEntity,
    dirX: number,
    dirZ: number,
    stepDist: number
  ): void {
    const radius = this.getEnemyCollisionRadius(enemy.type);
    const height = this.getEnemyCapsuleHeight(enemy.type);
    const maxStepUp = enemy.isBoss ? 0.78 : 0.62;
    const clampedStep = Math.min(0.65, Math.max(0, stepDist));
    if (clampedStep <= 0.0001) return;

    const tryStep = (vx: number, vz: number) => {
      const tx = enemy.position.x + vx * clampedStep;
      const tz = enemy.position.z + vz * clampedStep;
      const res = this.resolveHorizontalCollision(tx, tz, enemy.position.y, radius, height);
      // Anti-teleportation step-height & cliff guard:
      // Reject stepping sideways onto a high ramp/balcony wall (> maxStepUp) or blindly off an unrailed high balcony drop
      const nextFloor = sampleFloorHeight(this.world.ramps, res.x, res.z, enemy.position.y, maxStepUp);
      if (nextFloor.y > enemy.position.y + maxStepUp) {
        return { res: { x: enemy.position.x, z: enemy.position.z }, moved: 0 };
      }
      if (enemy.grounded && !enemy.onEscalator && !enemy.onStairs && enemy.position.y - nextFloor.y > 2.4 && enemy.leapAirTimer <= 0) {
        return { res: { x: enemy.position.x, z: enemy.position.z }, moved: 0 };
      }
      const moved = Math.hypot(res.x - enemy.position.x, res.z - enemy.position.z);
      return { res, moved };
    };

    const primary = tryStep(dirX, dirZ);
    if (primary.moved >= clampedStep * 0.42) {
      enemy.position.x = primary.res.x;
      enemy.position.z = primary.res.z;
      return;
    }

    // Wall / doorway / escalator entrance avoidance steering at +/- 40 deg and +/- 75 deg
    const baseAngle = Math.atan2(dirZ, dirX);
    let best = primary;
    const offsets = [0.7, -0.7, 1.3, -1.3];
    for (const off of offsets) {
      const a = baseAngle + off;
      const cand = tryStep(Math.cos(a), Math.sin(a));
      if (cand.moved > best.moved) {
        best = cand;
      }
    }
    enemy.position.x = best.res.x;
    enemy.position.z = best.res.z;
  }

  private getSurfaceAt(x: number, z: number): SurfaceKind {
    if (this.world.waterSections) {
      for (const ws of this.world.waterSections) {
        const b = ws.state.bounds;
        if (
          ws.state.currentY > 0.2 &&
          x >= b.minX &&
          x <= b.maxX &&
          z >= b.minZ &&
          z <= b.maxZ
        ) {
          return 'water';
        }
      }
    }
    if (this.world.surfaceZones) {
      for (let i = this.world.surfaceZones.length - 1; i >= 0; i--) {
        const sz = this.world.surfaceZones[i];
        if (x >= sz.minX && x <= sz.maxX && z >= sz.minZ && z <= sz.maxZ) {
          return sz.surface;
        }
      }
    }
    for (const ramp of this.world.ramps) {
      if (x >= ramp.minX && x <= ramp.maxX && z >= ramp.minZ && z <= ramp.maxZ) {
        return 'metal';
      }
    }
    if (
      this.missionId === 'mission_06' ||
      this.missionId === 'mission_10' ||
      this.missionId === 'mission_11'
    ) {
      return 'metal';
    }
    if (
      this.missionId === 'mission_02' ||
      this.missionId === 'mission_05' ||
      this.missionId === 'mission_07'
    ) {
      return 'industrial';
    }
    if (this.missionId === 'mission_08' || this.missionId === 'mission_12') {
      return 'dirt';
    }
    if (this.missionId === 'mission_crucible') {
      return 'gravel';
    }
    return 'concrete';
  }

  private groundHeightAt(x: number, z: number, currentY?: number, maxStepUp = 1.15): number {
    const sample = sampleFloorHeight(this.world.ramps, x, z, currentY, maxStepUp);
    if (sample.ramp !== null) return sample.y;
    if (this.missionId === 'mission_01' && Math.abs(x) < 2.0 && z > 33.8 && z < 42.0) return 0.25;
    return 0;
  }

  private getGravityScaleAt(pos: THREE.Vector3): number {
    if (!this.world.gravityZones) return 1.0;
    for (let i = 0; i < this.world.gravityZones.length; i++) {
      const gz = this.world.gravityZones[i];
      if (
        pos.x >= gz.minX &&
        pos.x <= gz.maxX &&
        pos.z >= gz.minZ &&
        pos.z <= gz.maxZ &&
        pos.y >= gz.minY &&
        pos.y <= gz.maxY
      ) {
        return gz.gravityScale;
      }
    }
    return 1.0;
  }

  private damagePlayer(amount: number, attackerPos?: THREE.Vector3): void {
    if (this.isDead || this.missionEnded) return;
    if (this.characterId === 'god' || this.godModeActive) {
      this.health = this.maxHealth;
      this.armor = this.maxArmor;
      return;
    }
    const hasActiveBoss = this.enemies.some((e) => e.isBoss && e.state !== 'DEAD') || this.missionId === 'mission_12';
    if (hasActiveBoss) {
      this.forgeHitsCount += 1;
    }
    const charDef = CHARACTERS[this.characterId];
    let dmg = amount * (1 - (charDef.damageResist ?? 0));
    const fortressActive =
      (this.characterId === 'brute' || this.characterId === 'titan') && this.abilityActive;
    if (fortressActive) {
      dmg *= this.characterId === 'titan' ? 0.3 : 0.35;
    }
    let absorbed = 0;
    if (this.armor > 0) {
      absorbed = Math.min(this.armor, dmg * 0.6);
      dmg -= absorbed;
    }

    // Apply directional 7-piece armour wear & breaking state machine
    const impact = applyArmourImpact(
      this.armourState,
      amount,
      absorbed,
      attackerPos,
      this.playerPos,
      this.playerYaw
    );
    this.armor = impact.totalArmor;
    this.bodyArmourLost = isBodyArmourLost(this.armourState);

    this.health = Math.max(0, this.health - dmg);

    // Directional hit angle relative to player heading
    let impactPan = 0;
    if (attackerPos) {
      const dx = attackerPos.x - this.playerPos.x;
      const dz = attackerPos.z - this.playerPos.z;
      const worldAng = Math.atan2(-dx, -dz);
      let relDeg = ((worldAng - this.playerYaw) * 180) / Math.PI;
      while (relDeg > 180) relDeg -= 360;
      while (relDeg < -180) relDeg += 360;
      this.hurtDirectionDeg = Math.round(-relDeg);
      this.hurtDirTimer = 1.1;
      impactPan = THREE.MathUtils.clamp(Math.sin((-relDeg * Math.PI) / 180), -0.85, 0.85);
    } else {
      this.hurtDirectionDeg = null;
    }

    // Metallic armour impact SFX & sparks
    this.audio.playArmorImpact(impact.breakIntensity, impact.powerfulSpark, 0, impactPan);
    if (impact.crackedPieces.length > 0) {
      this.audio.playArmorCrack(impact.breakIntensity, 0, impactPan);
    }
    const sparkOrigin = this.playerPos.clone().add(
      new THREE.Vector3(
        -Math.sin(this.playerYaw) * 0.25,
        this.currentEyeHeight - 0.38,
        -Math.cos(this.playerYaw) * 0.25
      )
    );
    this.spawnImpactParticles(sparkOrigin, impact.powerfulSpark ? 0xfbbf24 : 0x94a3b8, impact.powerfulSpark ? 8 : 4);

    // Chest or Back armour breaking trigger (HUD banner, audio, network broadcast)
    if (impact.newlyBreakingPiece) {
      this.audio.playArmorBreak(impact.newlyBreakingPiece, 0, impactPan);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.044);
      const bothLost = isBodyArmourLost(this.armourState);
      this.armourBanner = bothLost
        ? {
            title: 'BODY ARMOUR LOST',
            subtitle: 'CHEST & BACK PLATES DESTROYED · UNDERSUIT EXPOSED',
            critical: true,
            timer: 4.5,
          }
        : {
            title: 'ARMOUR DESTROYED',
            subtitle:
              impact.newlyBreakingPiece === 'chest'
                ? 'CHEST PLATE SHATTERED — TORSO PROTECTION COMPROMISED'
                : 'BACK PLATE SEPARATED — REAR PROTECTION COMPROMISED',
            critical: false,
            timer: 3.8,
          };

      if (this.playerNetSync.isEnabled()) {
        this.playerNetSync.broadcastArmourBreak({
          eventId: `${this.localPlayerIdentity.playerId}_${Date.now()}_${impact.newlyBreakingPiece}`,
          playerId: this.localPlayerIdentity.playerId,
          piece: impact.newlyBreakingPiece,
          hitDirX: impact.breakDirLocal.x,
          hitDirY: impact.breakDirLocal.y,
          hitDirZ: impact.breakDirLocal.z,
          intensity: impact.breakIntensity,
          posX: this.playerPos.x,
          posY: this.playerPos.y,
          posZ: this.playerPos.z,
          yaw: this.playerYaw,
          timestamp: performance.now(),
        });
        this.playerNetSync.broadcastState(this.exportPlayerNetSnapshot(), true);
      }
      this.pushHud(true);
    }

    // Heavy hit knockdown stagger (resisted during Titan/Brute Fortress)
    if (amount >= 21 && !fortressActive && this.knockdownTimer <= 0 && this.vaultTimer <= 0) {
      this.knockdownTimer = 0.72;
      this.isCrawling = false;
    }

    // Accumulate realistic dirt & blood wear on suit sleeves
    this.playerWear = Math.min(1, this.playerWear + Math.min(0.16, amount * 0.0045));
    this.updateSuitWearVisuals();

    // Degrade localized body/suit integrity proportionally
    const rawImpact = Math.max(2, dmg * 0.95 + (amount - dmg) * 0.25);
    const roll = Math.random();
    const headW = roll < 0.22 ? 1.15 : 0.45;
    const torsoW = roll >= 0.22 && roll < 0.62 ? 1.25 : 0.7;
    const armsW = roll >= 0.62 && roll < 0.82 ? 1.15 : 0.55;
    const legsW = roll >= 0.82 ? 1.15 : 0.55;
    this.bodyCondition.head = Math.max(0, Math.round(this.bodyCondition.head - rawImpact * headW));
    this.bodyCondition.torso = Math.max(0, Math.round(this.bodyCondition.torso - rawImpact * torsoW));
    this.bodyCondition.arms = Math.max(0, Math.round(this.bodyCondition.arms - rawImpact * armsW));
    this.bodyCondition.legs = Math.max(0, Math.round(this.bodyCondition.legs - rawImpact * legsW));

    this.damageFlash = 0.75;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.032);
    this.hurtRoll = (Math.random() > 0.5 ? 1 : -1) * 0.095;
    this.audio.playPlayerHurt();

    if (this.health > 0 && this.health / Math.max(1, this.maxHealth) < 0.34) {
      this.triggerQuip('low_hp', 18);
    } else if (this.health > 0) {
      this.triggerQuip('hurt', 16);
    }

    if (this.health <= 0 && !this.isDead) {
      this.isDead = true;
      this.deathAnimTimer = 0.01;
      const loadout = createWeaponLoadoutSnapshot(
        this.weaponStates,
        this.campaign.weaponUpgrades,
        this.activeSlot
      );
      const corpseRecord = recordPlayerDeathCorpse({
        ownerPlayerId: this.localPlayerIdentity.playerId,
        ownerCallsign: this.localPlayerIdentity.callsign,
        characterId: this.characterId,
        missionId: this.missionId,
        position: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        yaw: this.playerYaw,
        suitWear: this.playerWear,
        loadout,
        destroyedChest: this.armourState.pieces.chest.stage !== 'intact',
        destroyedBack: this.armourState.pieces.back.stage !== 'intact',
      });
      this.spawnPersistentCorpseEntity(corpseRecord);
      if (this.playerNetSync.isEnabled()) {
        this.playerNetSync.broadcastState(this.exportPlayerNetSnapshot(), true);
      }
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.callbacks.onPlayerDied();
    }
  }

  private updatePlayer(dt: number): void {
    const charDef = CHARACTERS[this.characterId];
    if (this.knockdownTimer > 0) {
      this.knockdownTimer = Math.max(0, this.knockdownTimer - dt);
    }
    if (this.hurtDirTimer > 0) {
      this.hurtDirTimer = Math.max(0, this.hurtDirTimer - dt);
      if (this.hurtDirTimer <= 0) this.hurtDirectionDeg = null;
    }

    const isCrouching =
      !this.isCrawling &&
      Boolean(this.keys['ControlLeft'] || this.keys['ControlRight'] || this.keys['KeyC'] || this.touchCrouch);
    const wantsSprint =
      Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint) &&
      !this.mouseDownRight &&
      this.knockdownTimer <= 0 &&
      this.vaultTimer <= 0;
    if (wantsSprint && (isCrouching || this.isCrawling)) {
      this.isCrawling = false;
      this.touchCrouch = false;
    }
    const isSprinting = wantsSprint && !isCrouching && !this.isCrawling && this.stamina > 5;

    // Smooth Vault / Climb Arc
    if (this.vaultTimer > 0) {
      this.vaultTimer = Math.max(0, this.vaultTimer - dt);
      const t = 1 - this.vaultTimer / 0.34;
      const smooth = t * t * (3 - 2 * t);
      this.playerPos.lerpVectors(this.vaultStartPos, this.vaultEndPos, smooth);
      const arcY = Math.sin(t * Math.PI) * 0.92;
      this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, 1.32, 16, dt);
      this.camera.position.set(
        this.playerPos.x,
        this.playerPos.y + this.currentEyeHeight + arcY,
        this.playerPos.z
      );
      this.camera.rotation.set(this.playerPitch - Math.sin(t * Math.PI) * 0.14, this.playerYaw, 0, 'YXZ');
      if (this.vaultTimer <= 0) {
        this.grounded = true;
        this.playerVel.set(0, 0, 0);
        this.landDip = 0.06;
        triggerLandingSpring(this.animState, this.localBodyPose, 6.0);
      }
      this.updateFirstPersonRig(dt, 4.5, false, 0, false);
      this.updateLocalPlayerBodyRig(dt, 4.5, false, false, 0);
      return;
    }

    // Check Zero-Gravity zones & Flooded Water sections
    const isNoclip = this.noclipActive || this.characterId === 'god';
    if (this.characterId === 'god' || this.godModeActive) {
      this.health = this.maxHealth;
      this.armor = this.maxArmor;
    }

    if (this.isPatientZeroMode && this.pzExposed && !this.isDead) {
      const chNum = getPatientZeroChapterNumber(this.missionId);
      const metrics = getChapterInfectionMetrics(chNum);
      if (metrics.passiveBiomassRegen > 0 && this.health < this.maxHealth) {
        this.health = Math.min(this.maxHealth, this.health + metrics.passiveBiomassRegen * dt);
      }
    }

    let gravityScale = isNoclip ? 0 : 1.0;
    this.inZeroG = false;
    if (this.world.gravityZones && !isNoclip) {
      for (const gz of this.world.gravityZones) {
        if (
          this.playerPos.x >= gz.minX &&
          this.playerPos.x <= gz.maxX &&
          this.playerPos.z >= gz.minZ &&
          this.playerPos.z <= gz.maxZ
        ) {
          gravityScale = gz.gravityScale;
          this.inZeroG = true;
          break;
        }
      }
    }

    this.inWater = false;
    if (this.world.waterSections) {
      for (const ws of this.world.waterSections) {
        const b = ws.state.bounds;
        if (
          ws.state.currentY > 0.35 &&
          this.playerPos.x >= b.minX &&
          this.playerPos.x <= b.maxX &&
          this.playerPos.z >= b.minZ &&
          this.playerPos.z <= b.maxZ
        ) {
          this.inWater = true;
          break;
        }
      }
    }

    // Arrow key camera look fallback
    const keyTurn = (this.keys['ArrowLeft'] ? 1 : 0) - (this.keys['ArrowRight'] ? 1 : 0);
    const keyPitch = (this.keys['ArrowUp'] ? 1 : 0) - (this.keys['ArrowDown'] ? 1 : 0);
    if (keyTurn !== 0) this.playerYaw += keyTurn * 2.1 * dt * this.settings.mouseSensitivity;
    if (keyPitch !== 0) {
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch + keyPitch * 1.4 * dt * this.settings.mouseSensitivity,
        -1.45,
        1.45
      );
    }

    let moveForward = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0) - this.touchMoveVec.y;
    let moveRight = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.touchMoveVec.x;

    const len = Math.hypot(moveForward, moveRight);
    if (len > 1) {
      moveForward /= len;
      moveRight /= len;
    }

    if (isSprinting && len > 0.1) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
    }

    const stealthBonus = this.isPatientZeroMode ? (this.campaign.pzMutations?.stealthLevel ?? 0) * 0.08 : 0;
    const baseSpeed = 4.2 + (charDef.stats.speed / 100) * 2.2;
    let targetSpeed = baseSpeed;
    if (this.knockdownTimer > 0) targetSpeed *= 0.22;
    else if (this.isCrawling) targetSpeed *= 0.36 + stealthBonus * 0.5;
    else if (isCrouching) targetSpeed *= (this.isPatientZeroMode ? 0.68 : 0.58) + stealthBonus;
    else if (isSprinting) targetSpeed *= 1.48;
    if (this.inWater) targetSpeed *= 0.72;
    if ((this.characterId === 'raven' || this.characterId === 'reaper') && this.abilityActive) {
      targetSpeed *= 1.45;
    } else if (this.characterId === 'phantom' && this.abilityActive) {
      targetSpeed *= 1.35;
    }

    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    const wishX = (-sinY * moveForward + cosY * moveRight) * targetSpeed;
    const wishZ = (-cosY * moveForward - sinY * moveRight) * targetSpeed;

    const accel = this.inZeroG ? 5.5 : 12;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ, accel, dt);
    this.knockbackVel.x = THREE.MathUtils.damp(this.knockbackVel.x, 0, 4.8, dt);
    this.knockbackVel.z = THREE.MathUtils.damp(this.knockbackVel.z, 0, 4.8, dt);

    // Gravity, Escalator Belt Conveyance & Grounding
    if (isNoclip) {
      if (this.keys['Space']) {
        this.playerVel.y = 7.5;
      } else if (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyC']) {
        this.playerVel.y = -7.5;
      } else {
        this.playerVel.y = 0;
      }
      this.playerPos.x += (this.playerVel.x + this.knockbackVel.x) * dt;
      this.playerPos.z += (this.playerVel.z + this.knockbackVel.z) * dt;
      this.playerPos.y += this.playerVel.y * dt;
      this.grounded = false;
    } else {
      const prePlayerFloor = sampleFloorHeight(this.world.ramps, this.playerPos.x, this.playerPos.z, this.playerPos.y, 1.15);
      let escBeltX = 0;
      let escBeltZ = 0;
      if (this.grounded && prePlayerFloor.onEscalator && Math.abs(prePlayerFloor.escalatorSpeed) > 0.05 && prePlayerFloor.ramp) {
        const r = prePlayerFloor.ramp;
        const horizSpan =
          r.axis === 'x' && r.xStart !== undefined && r.xEnd !== undefined
            ? r.xEnd - r.xStart
            : r.zEnd - r.zStart;
        const slopeLen = Math.hypot(Math.abs(horizSpan), r.yEnd - r.yStart) || 1;
        const cosAng = Math.abs(horizSpan) / slopeLen;
        const beltHoriz = prePlayerFloor.escalatorSpeed * cosAng;
        if (r.axis === 'x') escBeltX = Math.sign(horizSpan) * beltHoriz;
        else escBeltZ = Math.sign(horizSpan) * beltHoriz;
      }

      this.playerVel.y -= 18.5 * gravityScale * dt;
      const nextX = this.playerPos.x + (this.playerVel.x + this.knockbackVel.x + escBeltX) * dt;
      const nextZ = this.playerPos.z + (this.playerVel.z + this.knockbackVel.z + escBeltZ) * dt;
      const playerCapsuleH = this.isCrawling ? 0.72 : isCrouching ? 1.15 : 1.65;
      const resolved = this.resolveHorizontalCollision(nextX, nextZ, this.playerPos.y, 0.48, playerCapsuleH);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      this.playerPos.y += this.playerVel.y * dt;
      const floorY = this.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (this.playerPos.y <= floorY) {
        if (!this.grounded && this.playerVel.y < -3.5) {
          this.landDip = Math.min(0.14, Math.abs(this.playerVel.y) * 0.011);
          triggerLandingSpring(this.animState, this.localBodyPose, Math.abs(this.playerVel.y));
          const pSurf = this.getSurfaceAt(this.playerPos.x, this.playerPos.z);
          this.audio.playFootstep(true, isCrouching || this.isCrawling);
          if (this.missionId === 'mission_03' && this.playerPos.z > -66 && this.playerPos.z < 18) {
            this.audio.playMallFootstepEcho(true, isCrouching || this.isCrawling);
          }
          if (pSurf !== 'concrete') {
            this.audio.playSurfaceFootstep(pSurf, 'medium', 1.15, 2.2, 0, 0);
          }
          if (!((this.characterId === 'ghost' || this.characterId === 'phantom') && this.abilityActive)) {
            this.soundBus.emit(this.playerPos.x, this.playerPos.y, this.playerPos.z, 14, 'footstep_run', this.elapsedSeconds, 'player');
          }
        }
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
    }

    // Footsteps, Acoustic Footstep Radius & Head Bob
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && horizSpeed > 0.6) {
      const prevStep = Math.floor(this.stepDist / 2.0);
      this.stepDist += horizSpeed * dt;
      if (Math.floor(this.stepDist / 2.0) > prevStep) {
        if (!((this.characterId === 'ghost' || this.characterId === 'phantom') && this.abilityActive)) {
          const pSurf = this.getSurfaceAt(this.playerPos.x, this.playerPos.z);
          this.audio.playFootstep(isSprinting, isCrouching || this.isCrawling);
          if (this.missionId === 'mission_03' && this.playerPos.z > -66 && this.playerPos.z < 18) {
            this.audio.playMallFootstepEcho(isSprinting, isCrouching || this.isCrawling);
          }
          if (pSurf !== 'concrete') {
            this.audio.playSurfaceFootstep(
              pSurf,
              'medium',
              isSprinting ? 1.15 : this.isCrawling ? 0.3 : isCrouching ? 0.45 : 0.75,
              2.5,
              0,
              0
            );
          }
          if (!isCrouching && !this.isCrawling) {
            this.soundBus.emit(
              this.playerPos.x,
              this.playerPos.y,
              this.playerPos.z,
              isSprinting ? 19 : 8.5,
              isSprinting ? 'footstep_run' : 'footstep_walk',
              this.elapsedSeconds,
              'player'
            );
          }
        }
      }
    }

    // Accumulate environmental mud/dust gradually while crawling
    if (this.isCrawling && horizSpeed > 0.3) {
      this.playerWear = Math.min(1, this.playerWear + dt * 0.025);
      this.updateSuitWearVisuals();
    }

    const standingUp = this.introWakeupTimer > 0;
    if (standingUp) {
      this.introWakeupTimer = Math.max(0, this.introWakeupTimer - dt);
    }
    const targetEye = standingUp
      ? 1.68
      : this.knockdownTimer > 0
        ? 0.65
        : this.isCrawling
          ? 0.58
          : isCrouching
            ? 1.02
            : 1.68;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, standingUp ? 3.2 : 10, dt);
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 12, dt);
    this.hurtRoll = THREE.MathUtils.damp(this.hurtRoll, 0, 8, dt);

    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
    const shakeScale = this.settings.reducedMotion ? 0.15 : 1.0;
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * shakeScale;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * shakeScale;

    const injuredLimp = this.health / Math.max(1, this.maxHealth) < 0.42 && horizSpeed > 0.6 ? 1.35 : 1.0;
    const bobAmp =
      !this.settings.reducedMotion && this.grounded
        ? Math.min(0.055, horizSpeed * 0.0065 * injuredLimp)
        : 0;
    const bobY = Math.sin(this.stepDist * 3.1) * bobAmp;
    const bobX = Math.cos(this.stepDist * 1.55) * bobAmp * 0.6;

    this.camera.position.set(
      this.playerPos.x + bobX + shakeX,
      this.playerPos.y + this.currentEyeHeight + bobY - this.landDip + shakeY,
      this.playerPos.z
    );

    const crouchTilt = this.isCrawling ? 0.055 : isCrouching ? 0.03 : 0;
    const kdRoll = this.knockdownTimer > 0 ? Math.sin((this.knockdownTimer / 0.72) * Math.PI) * 0.22 : 0;

    if (this.thirdPersonView) {
      const shoulderPivot = _vec3A.set(
        this.playerPos.x + Math.cos(this.playerYaw) * 0.42 + shakeX,
        this.playerPos.y + this.currentEyeHeight - 0.12 - this.landDip + shakeY,
        this.playerPos.z - Math.sin(this.playerYaw) * 0.42
      );
      const cosP = Math.cos(this.playerPitch);
      const backX = Math.sin(this.playerYaw) * cosP;
      const backY = Math.sin(this.playerPitch);
      const backZ = Math.cos(this.playerYaw) * cosP;
      const desiredDist = this.mouseDownRight ? 1.55 : 2.65;
      _dir.set(backX, backY + 0.1, backZ).normalize();
      const wallHit = this.raycastWorldColliders(shoulderPivot, _dir, desiredDist);
      const safeDist = wallHit ? Math.max(0.55, wallHit.dist - 0.22) : desiredDist;
      this.camera.position.copy(shoulderPivot).addScaledVector(_dir, safeDist);
    } else {
      this.camera.position.set(
        this.playerPos.x + bobX + shakeX,
        this.playerPos.y + this.currentEyeHeight + bobY - this.landDip + shakeY,
        this.playerPos.z
      );
    }
    this.camera.rotation.set(this.playerPitch, this.playerYaw, this.hurtRoll + crouchTilt + kdRoll, 'YXZ');

    // ADS FOV smooth damping (or Predator Sense wide FOV in Patient Zero mode)
    const wDef = this.getActiveWeaponDef();
    const targetFov = this.isPatientZeroMode
      ? this.pzPredatorSenseTimer > 0
        ? this.settings.fov + 10
        : this.settings.fov
      : this.mouseDownRight
        ? wDef.adsFov
        : this.settings.fov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Update Gun-Mounted Flashlight + Soft Surrounding Spill Light
    if (this.flashlightOn && this.flashlightBattery > 0) {
      this.flashlightBattery = Math.max(0, this.flashlightBattery - 0.5 * dt);
      const lowFlicker =
        this.flashlightBattery < 15 && Math.sin(this.elapsedSeconds * 28) > 0.65 ? 0.42 : 1.0;
      this.flashlight.intensity = 9.2 * lowFlicker;
      this.flashlightSpill.intensity = 2.4 * lowFlicker;
      if (this.fpRigs) {
        this.fpRigs[this.activeSlot].flashlightLensMat.emissiveIntensity = 1.65 * lowFlicker;
        this.fpRigs[1 - this.activeSlot].flashlightLensMat.emissiveIntensity = 0.05;
      }
    } else {
      this.flashlight.intensity = 0;
      this.flashlightSpill.intensity = 0;
      if (this.fpRigs) {
        this.fpRigs[0].flashlightLensMat.emissiveIntensity = 0.04;
        this.fpRigs[1].flashlightLensMat.emissiveIntensity = 0.04;
      }
    }

    const strafeRightSpeed =
      this.playerVel.x * Math.cos(this.playerYaw) - this.playerVel.z * Math.sin(this.playerYaw);
    this.updateFirstPersonRig(dt, horizSpeed, isSprinting, strafeRightSpeed, isCrouching);
    this.updateLocalPlayerBodyRig(dt, horizSpeed, isCrouching, isSprinting, strafeRightSpeed);
  }

  private animateCharacterBodyPose(
    group: THREE.Group,
    pose: FullBodyPoseState,
    dt: number,
    pos: THREE.Vector3,
    yaw: number,
    pitch: number,
    walkPhase: number,
    horizSpeed: number,
    strafeRightSpeed: number,
    grounded: boolean,
    isSprinting: boolean,
    isCrouching: boolean,
    isCrawling: boolean,
    actions?: PlayerActionAnimState,
    isReloading = false
  ): void {
    const stealthActive =
      (this.characterId === 'phantom' || this.characterId === 'ghost') &&
      group === this.playerBodyRig &&
      this.abilityActive;

    updateFullBodyKinematics(group, pose, {
      dt,
      elapsed: this.elapsedSeconds,
      pos,
      yaw,
      pitch,
      walkPhase,
      horizSpeed,
      strafeRightSpeed,
      grounded,
      isSprinting,
      isCrouching,
      isCrawling,
      stealthActive,
      actions,
      isReloading,
    });
  }

  private spawnPieceBreakFragments(
    pos: THREE.Vector3,
    yaw: number,
    piece: 'chest' | 'back',
    phase: 'sparks_shards' | 'chest_shatter' | 'fasteners' | 'back_shatter',
    armorColorHex: number,
    trimColorHex: number,
    intensity: number,
    isLocalPlayer: boolean
  ): void {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const sign = piece === 'chest' ? 1 : -1;
    const origin = new THREE.Vector3(
      pos.x + fwdX * sign * 0.34,
      pos.y + 1.18,
      pos.z + fwdZ * sign * 0.34
    );
    const outward = new THREE.Vector3(fwdX * sign, 0.28, fwdZ * sign);
    spawnArmourFragments(
      this.scene,
      this.armourFragments,
      origin,
      outward,
      armorColorHex,
      trimColorHex,
      phase,
      intensity
    );
    this.spawnImpactParticles(origin, 0xfbbf24, phase === 'sparks_shards' ? 12 : 8);
    if (isLocalPlayer) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.025 * intensity);
    }
  }

  private updateLocalPlayerBodyRig(
    dt: number,
    horizSpeed: number,
    isCrouching: boolean,
    isSprinting: boolean,
    strafeRightSpeed = 0
  ): void {
    if (!this.playerBodyRig) return;
    if (horizSpeed > 0.25) {
      this.bodyWalkPhase += dt * (isSprinting ? 11.5 : 7.5) * Math.min(1.5, horizSpeed / 4.2);
    }
    this.animState.walkPhase = this.bodyWalkPhase;
    this.playerBodyRig.visible = this.thirdPersonView && !this.isDead;
    this.animateCharacterBodyPose(
      this.playerBodyRig,
      this.localBodyPose,
      dt,
      this.playerPos,
      this.playerYaw,
      this.playerPitch,
      this.bodyWalkPhase,
      horizSpeed,
      strafeRightSpeed,
      this.grounded,
      isSprinting,
      isCrouching,
      this.isCrawling,
      this.animState,
      this.isReloading
    );

    const rig = this.playerBodyRig.userData.rig as FullBodyCharacterRig | undefined;
    if (!rig?.armourRig) return;
    const aRig = rig.armourRig;

    updateFullBodyArmourRig(aRig, this.armourState, dt, this.elapsedSeconds, {
      onChestPhase: (phase, intensity) => {
        if (phase === 'crack_spread') {
          this.audio.playArmorCrack(intensity, 0, 0);
        } else if (phase === 'sparks_outward') {
          this.spawnPieceBreakFragments(
            this.playerPos,
            this.playerYaw,
            'chest',
            'sparks_shards',
            aRig.armorColorHex,
            aRig.trimColorHex,
            intensity,
            true
          );
        } else if (phase === 'plate_shatter') {
          this.spawnPieceBreakFragments(
            this.playerPos,
            this.playerYaw,
            'chest',
            'chest_shatter',
            aRig.armorColorHex,
            aRig.trimColorHex,
            intensity,
            true
          );
        }
      },
      onBackPhase: (phase, intensity) => {
        if (phase === 'fastener_snap') {
          this.audio.playArmorCrack(intensity * 0.9, 0, 0);
          this.spawnPieceBreakFragments(
            this.playerPos,
            this.playerYaw,
            'back',
            'fasteners',
            aRig.armorColorHex,
            aRig.trimColorHex,
            intensity,
            true
          );
        } else if (phase === 'plate_separate') {
          this.spawnPieceBreakFragments(
            this.playerPos,
            this.playerYaw,
            'back',
            'back_shatter',
            aRig.armorColorHex,
            aRig.trimColorHex,
            intensity,
            true
          );
        }
      },
    });
  }

  private updateRemotePlayers(dt: number): void {
    if (!this.isCoopSession || !this.playerNetSync.isEnabled()) return;

    this.playerNetSync.broadcastState(this.exportPlayerNetSnapshot());

    // Process remote armour break events so co-op allies trigger shatter SFX + shards
    const breakEvents = this.playerNetSync.consumePendingBreakEvents();
    for (const ev of breakEvents) {
      const rp = this.remotePlayers.get(ev.playerId);
      if (!rp) continue;
      const p = rp.armourState.pieces[ev.piece];
      if (p && p.stage === 'intact') {
        p.durability = 0;
        p.stage = 'breaking';
        p.breakTimer = 0;
        p.breakIntensity = ev.intensity;
        p.breakDirLocal.set(ev.hitDirX, ev.hitDirY, ev.hitDirZ);
        p.cracksSpreadTriggered = false;
        p.sparksBurstTriggered = false;
        p.shatterDropTriggered = false;
      }
      const dist = Math.hypot(ev.posX - this.playerPos.x, ev.posZ - this.playerPos.z);
      const pan = THREE.MathUtils.clamp(
        ((ev.posX - this.playerPos.x) * Math.cos(this.playerYaw) -
          (ev.posZ - this.playerPos.z) * Math.sin(this.playerYaw)) /
          Math.max(1, dist),
        -1,
        1
      );
      this.audio.playArmorBreak(ev.piece, dist, pan);
    }

    const nowMs = performance.now();
    const snaps = this.playerNetSync.getRemoteSnapshots(nowMs);
    const seenIds = new Set<string>();

    for (const snap of snaps) {
      seenIds.add(snap.playerId);
      let rp = this.remotePlayers.get(snap.playerId);
      if (!rp) {
        const grp = buildFullBodyCharacter(normalizeCharacterId(snap.characterId), this.textures);
        this.scene.add(grp);
        const charMax = CHARACTERS[normalizeCharacterId(snap.characterId)]?.stats.armor ?? 60;
        rp = {
          playerId: snap.playerId,
          callsign: snap.callsign,
          characterId: normalizeCharacterId(snap.characterId),
          group: grp,
          armourState: createArmourSystemState(charMax),
          position: new THREE.Vector3(snap.x, snap.y, snap.z),
          yaw: snap.yaw,
          walkPhase: 0,
          pose: createFullBodyPoseState(),
          lastTimestamp: snap.timestamp,
        };
        this.remotePlayers.set(snap.playerId, rp);
      }

      const prevX = rp.position.x;
      const prevZ = rp.position.z;
      rp.position.x = THREE.MathUtils.damp(rp.position.x, snap.x, 12, dt);
      rp.position.y = THREE.MathUtils.damp(rp.position.y, snap.y, 12, dt);
      rp.position.z = THREE.MathUtils.damp(rp.position.z, snap.z, 12, dt);
      let dyaw = snap.yaw - rp.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      rp.yaw += dyaw * Math.min(1, dt * 12);

      const movedSpeed = Math.hypot(rp.position.x - prevX, rp.position.z - prevZ) / Math.max(dt, 0.001);
      if (movedSpeed > 0.25) {
        rp.walkPhase += dt * (snap.isSprinting ? 11.5 : 7.5);
      }
      rp.group.visible = !snap.isDead;
      this.animateCharacterBodyPose(
        rp.group,
        rp.pose,
        dt,
        rp.position,
        rp.yaw,
        snap.pitch,
        rp.walkPhase,
        movedSpeed,
        0,
        true,
        snap.isSprinting,
        snap.isCrouching,
        snap.isCrawling
      );

      // Reconcile remote armour durabilities & stages
      for (const id of ALL_ARMOUR_PIECE_IDS) {
        const src = snap.armour[id];
        const dst = rp.armourState.pieces[id];
        if (!src || !dst) continue;
        dst.durability = src.durability;
        if (dst.destructible) {
          if (src.stage === 'destroyed' && dst.stage === 'intact') {
            dst.stage = 'destroyed';
          } else if (src.stage === 'intact') {
            dst.stage = 'intact';
          }
        }
      }

      const rig = rp.group.userData.rig as FullBodyCharacterRig | undefined;
      if (rig?.armourRig) {
        const aRig = rig.armourRig;
        const rPos = rp.position;
        const rYaw = rp.yaw;
        updateFullBodyArmourRig(aRig, rp.armourState, dt, this.elapsedSeconds, {
          onChestPhase: (phase, intensity) => {
            if (phase === 'sparks_outward' || phase === 'plate_shatter') {
              this.spawnPieceBreakFragments(
                rPos,
                rYaw,
                'chest',
                phase === 'sparks_outward' ? 'sparks_shards' : 'chest_shatter',
                aRig.armorColorHex,
                aRig.trimColorHex,
                intensity,
                false
              );
            }
          },
          onBackPhase: (phase, intensity) => {
            if (phase === 'fastener_snap' || phase === 'plate_separate') {
              this.spawnPieceBreakFragments(
                rPos,
                rYaw,
                'back',
                phase === 'fastener_snap' ? 'fasteners' : 'back_shatter',
                aRig.armorColorHex,
                aRig.trimColorHex,
                intensity,
                false
              );
            }
          },
        });
      }
    }

    for (const [pid, rp] of this.remotePlayers) {
      if (!seenIds.has(pid)) {
        this.scene.remove(rp.group);
        this.disposeObject3D(rp.group);
        this.remotePlayers.delete(pid);
      }
    }
  }

  private updateFirstPersonRig(
    dt: number,
    horizSpeed: number,
    isSprinting: boolean,
    strafeRightSpeed = 0,
    isCrouching = false
  ): void {
    if (!this.fpRigs) return;

    if (this.fireTimer > 0) this.fireTimer -= dt;
    if (this.mouseDownLeft && this.getActiveWeaponDef().automatic) {
      this.tryShoot();
    }

    if (this.isReloading) {
      this.reloadTimer -= dt;
      this.animState.reloadTimer = Math.max(0, this.reloadTimer);
      if (this.reloadTimer <= 0) {
        this.finishReload();
        this.animState.reloadTimer = 0;
      }
    }

    // Two-phase Holster -> Swap -> Draw progression
    if (this.animState.switchTimer > 0) {
      this.animState.switchTimer = Math.max(0, this.animState.switchTimer - dt);
      this.switchAnimTimer = this.animState.switchTimer;
      const switchProgress = 1 - this.animState.switchTimer / this.animState.switchDuration;
      if (
        this.animState.pendingSlot !== null &&
        !this.animState.switchSwapped &&
        switchProgress >= 0.45
      ) {
        this.activeSlot = this.animState.pendingSlot;
        this.animState.switchSwapped = true;
        const incoming = this.fpRigs[this.activeSlot];
        incoming.weaponPivot.position.set(0.2, -0.54, -0.28);
        incoming.weaponPivot.rotation.set(-0.78, 0, -0.22);
        this.fpRigs[0].root.visible = !this.thirdPersonView && this.activeSlot === 0;
        this.fpRigs[1].root.visible = !this.thirdPersonView && this.activeSlot === 1;
        this.attachFlashlightToActiveRig(this.thirdPersonView);
        this.audio.playClick(true);
        this.pushHud(true);
      }
      if (this.animState.switchTimer <= 0) {
        this.animState.pendingSlot = null;
        this.animState.switchSwapped = false;
      }
    } else {
      this.switchAnimTimer = 0;
    }

    if (this.meleeAnimTimer > 0) this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
    if (this.healAnimTimer > 0) this.healAnimTimer = Math.max(0, this.healAnimTimer - dt);
    if (this.abilityAnimTimer > 0) this.abilityAnimTimer = Math.max(0, this.abilityAnimTimer - dt);
    if (this.interactAnimTimer > 0) this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    if (this.animState.inspectTimer > 0) {
      this.animState.inspectTimer = Math.max(0, this.animState.inspectTimer - dt);
    }

    this.animState.meleeTimer = this.meleeAnimTimer;
    this.animState.healTimer = this.healAnimTimer;
    this.animState.abilityTimer = this.abilityAnimTimer;
    this.animState.interactTimer = this.interactAnimTimer;

    // Auto-trigger idle weapon inspection after ~4.2s standing calm, cancel on combat/sprint/ADS
    const isCalmIdle =
      horizSpeed < 0.25 &&
      this.grounded &&
      !this.mouseDownLeft &&
      !this.mouseDownRight &&
      !this.isReloading &&
      this.animState.switchTimer <= 0 &&
      this.animState.healTimer <= 0 &&
      this.animState.meleeTimer <= 0 &&
      this.animState.abilityTimer <= 0 &&
      this.animState.interactTimer <= 0 &&
      this.knockdownTimer <= 0 &&
      !this.isCrawling;

    if (isCalmIdle) {
      this.animState.idleSeconds += dt;
      if (this.animState.idleSeconds >= 4.2 && this.animState.inspectTimer <= 0) {
        this.animState.inspectTimer = this.animState.inspectDuration;
        this.animState.idleSeconds = -5.5;
      }
    } else {
      this.animState.idleSeconds = 0;
      if (this.mouseDownLeft || this.mouseDownRight || isSprinting) {
        this.animState.inspectTimer = 0;
      }
    }

    const rig = this.fpRigs[this.activeSlot];

    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 16, dt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      rig.muzzleFlash.visible = true;
      rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      rig.muzzleLight.intensity = 6;
    } else {
      rig.muzzleFlash.visible = false;
      rig.muzzleLight.intensity = 0;
    }

    const pzCh = this.isPatientZeroMode ? getPatientZeroChapterNumber(this.missionId) : 1;
    const pzMetrics = this.isPatientZeroMode ? getChapterInfectionMetrics(pzCh) : null;
    const isHumanPz = this.isPatientZeroMode && (!this.pzExposed || this.pzMutationStage === 'HUMAN');
    if (rig.pzMeta && pzMetrics) {
      const showSleeve = isHumanPz || pzCh <= 3;
      rig.pzMeta.humanSleeveMeshes.forEach((m) => {
        m.visible = showSleeve;
        if (pzCh > 1) {
          m.scale.set(1.0 - (pzCh - 1) * 0.04, 1.0, 1.0 - (pzCh - 1) * 0.04);
        }
      });
      rig.pzMeta.chitinMeshes.forEach((m) => {
        m.visible = !isHumanPz;
        m.scale.setScalar(pzMetrics.chitinCoverage);
      });
      rig.pzMeta.clawsL.forEach((m) => {
        m.visible = !isHumanPz;
        m.scale.set(1.0 + pzMetrics.clawScale * 0.15, pzMetrics.clawScale, 1.0 + pzMetrics.clawScale * 0.15);
      });
      rig.pzMeta.clawsR.forEach((m) => {
        m.visible = !isHumanPz;
        m.scale.set(1.0 + pzMetrics.clawScale * 0.15, pzMetrics.clawScale, 1.0 + pzMetrics.clawScale * 0.15);
      });
      rig.pzMeta.veinMeshes.forEach((m) => {
        m.visible = !isHumanPz;
      });
      const pulseGlow = (1.45 + Math.sin(this.elapsedSeconds * 5.2) * 0.45 + (this.pzAmbushReady ? 0.9 : 0)) * pzMetrics.veinIntensity;
      rig.pzMeta.veinMat.emissiveIntensity = isHumanPz ? 0 : pulseGlow;
      const sacScale = 0.7 + pzMetrics.clawScale * 0.35;
      rig.pzMeta.sporeSacL.visible = !isHumanPz && this.pzSporeCharges > 0;
      rig.pzMeta.sporeSacR.visible = !isHumanPz && this.pzSporeCharges > 0;
      rig.pzMeta.sporeSacL.scale.setScalar(sacScale);
      rig.pzMeta.sporeSacR.scale.setScalar(sacScale);
      rig.pzMeta.sporeSacMat.emissiveIntensity =
        this.pzSporeCharges > 0 ? (1.2 + Math.sin(this.elapsedSeconds * 6) * 0.45) * pzMetrics.veinIntensity : 0.15;
    }

    updateFirstPersonRigKinematics(rig, this.animState, {
      dt,
      elapsed: this.elapsedSeconds,
      horizSpeed,
      strafeRightSpeed,
      verticalVel: this.playerVel.y,
      grounded: this.grounded,
      isSprinting,
      isCrouching,
      isCrawling: this.isCrawling,
      isAds: !this.isPatientZeroMode && this.mouseDownRight,
      isReloading: this.isReloading,
      recoilOffset: this.recoilOffset,
      knockdownTimer: this.knockdownTimer,
      lowHpRatio: this.health / Math.max(1, this.maxHealth),
      reducedMotion: this.settings.reducedMotion,
      isPhantomCloaked:
        (this.characterId === 'phantom' && this.abilityActive) ||
        (this.isPatientZeroMode && isCrouching && this.pzStealthState === 'HIDDEN'),
    });

    const wDef = this.getActiveWeaponDef();
    const sniperAds =
      !this.isPatientZeroMode && wDef.id === 'sniper_rifle' && this.mouseDownRight && !this.isReloading;
    rig.root.visible = !sniperAds && !this.thirdPersonView;
    const forceCamLight = sniperAds || this.thirdPersonView;
    if (forceCamLight && !this.flashlightAttachedToCam) {
      this.attachFlashlightToActiveRig(true);
    } else if (!forceCamLight && this.flashlightAttachedToCam) {
      this.attachFlashlightToActiveRig(false);
    }
  }

  private updateEnemies(dt: number): void {
    const simDt = Math.min(dt, 0.05);
    this.soundBus.prune(this.elapsedSeconds);
    const ghostStealth =
      (this.characterId === 'ghost' || this.characterId === 'phantom') && this.abilityActive;
    const isFlashlightOn = this.flashlightOn && this.flashlightBattery > 0;
    const isPlayerCrouching =
      this.isCrawling ||
      Boolean(this.keys['ControlLeft'] || this.keys['ControlRight'] || this.keys['KeyC'] || this.touchCrouch);
    const playerMovingFast = Math.hypot(this.playerVel.x, this.playerVel.z) > 2.2;
    const isRemoteCoopClient = this.isCoopSession && this.monsterNetSync.getRole() === 'client';

    // Pairwise soft separation so swarming monsters on the same floor do not stack inside each other
    if (!isRemoteCoopClient && !(this.educationFrozen && !this.isCoopSession)) {
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        if (!a.active || a.state === 'DEAD' || a.huskCollapsed) continue;
        const ra = this.getEnemyCollisionRadius(a.type);
        const ha = this.getEnemyCapsuleHeight(a.type);
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          if (!b.active || b.state === 'DEAD' || b.huskCollapsed) continue;
          // Skip separation between monsters on different floors
          if (Math.abs(a.position.y - b.position.y) > 2.0) continue;
          const rb = this.getEnemyCollisionRadius(b.type);
          const hb = this.getEnemyCapsuleHeight(b.type);
          const minSep = ra + rb + 0.14;
          const dx = b.position.x - a.position.x;
          const dz = b.position.z - a.position.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minSep * minSep) {
            const dist = Math.sqrt(dSq) || 0.01;
            const overlap = Math.min(0.45, minSep - dist) * 0.5;
            const nx = dx / dist;
            const nz = dz / dist;
            const weightA = a.isBoss ? 0.15 : 0.5;
            const weightB = b.isBoss ? 0.15 : 0.5;
            if (!a.isBoss || b.isBoss) {
              const rA = this.resolveHorizontalCollision(
                a.position.x - nx * overlap * weightA,
                a.position.z - nz * overlap * weightA,
                a.position.y,
                ra,
                ha
              );
              const floorA = sampleFloorHeight(this.world.ramps, rA.x, rA.z, a.position.y, a.isBoss ? 0.78 : 0.62);
              if (floorA.y <= a.position.y + 0.65 && (a.position.y - floorA.y <= 2.4 || !a.grounded)) {
                a.position.x = rA.x;
                a.position.z = rA.z;
              }
            }
            if (!b.isBoss || a.isBoss) {
              const rB = this.resolveHorizontalCollision(
                b.position.x + nx * overlap * weightB,
                b.position.z + nz * overlap * weightB,
                b.position.y,
                rb,
                hb
              );
              const floorB = sampleFloorHeight(this.world.ramps, rB.x, rB.z, b.position.y, b.isBoss ? 0.78 : 0.62);
              if (floorB.y <= b.position.y + 0.65 && (b.position.y - floorB.y <= 2.4 || !b.grounded)) {
                b.position.x = rB.x;
                b.position.z = rB.z;
              }
            }
          }
        }
      }
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // Select up to 3 nearest living enemies for pooled bioluminescent crimson/ember glow
    let g0: EnemyEntity | null = null;
    let g1: EnemyEntity | null = null;
    let g2: EnemyEntity | null = null;
    let d0 = 784; // 28m^2
    let d1 = 784;
    let d2 = 784;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active || e.state === 'DEAD' || e.huskCollapsed) continue;
      const dSq = e.position.distanceToSquared(this.playerPos);
      if (dSq >= d2) continue;
      if (dSq < d0) {
        g2 = g1;
        d2 = d1;
        g1 = g0;
        d1 = d0;
        g0 = e;
        d0 = dSq;
      } else if (dSq < d1) {
        g2 = g1;
        d2 = d1;
        g1 = e;
        d1 = dSq;
      } else {
        g2 = e;
        d2 = dSq;
      }
    }
    const glowTargets = [g0, g1, g2];
    const glowDistsSq = [d0, d1, d2];
    for (let idx = 0; idx < this.infectedGlowLights.length; idx++) {
      const gl = this.infectedGlowLights[idx];
      const tgt = glowTargets[idx];
      if (!tgt) {
        gl.intensity = 0;
        continue;
      }
      const dist = Math.sqrt(glowDistsSq[idx]);
      const fade = THREE.MathUtils.clamp(1.0 - (dist - 18) / 10, 0.0, 1.0);
      const alertBoost = tgt.state === 'CHASE' || tgt.state === 'ATTACK' ? 1.35 : 1.0;
      const hurtBoost = tgt.hurtTwitchTimer > 0 ? 1.25 : 0;
      const pulse = 0.84 + 0.16 * Math.sin(this.elapsedSeconds * 5.2 + tgt.position.x + idx);
      const baseInt = tgt.isBoss ? 3.2 : 1.75;
      gl.position.set(tgt.position.x, tgt.position.y + (tgt.isBoss ? 2.4 : 1.15), tgt.position.z);
      gl.intensity = (baseInt * alertBoost + hurtBoost) * pulse * fade;
      const colorMix = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * 2.8 + idx * 1.7);
      gl.color.copy(this.tmpCrimsonColor).lerp(this.tmpEmberColor, colorMix);
    }

    this.updateNpcTransformationLifecycle(simDt);

    let alliedHordeCount = 0;
    let anyAlertOnPlayer = false;
    let maxGuardSuspicion = 0;
    let nearAmbushVictim = false;
    const pzStealthLvl = this.campaign.pzMutations?.stealthLevel ?? 0;
    const pzHordeLvl = this.campaign.pzMutations?.hordeLevel ?? 0;

    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      if (enemy.state !== 'DEAD' && enemy.faction === 'infected_ally') {
        alliedHordeCount += 1;
      }

      if (
        enemy.pzTransformState &&
        enemy.pzTransformState !== 'NONE' &&
        enemy.pzTransformState !== 'CONVERTED'
      ) {
        const txFloor = sampleFloorHeight(
          this.world.ramps,
          enemy.position.x,
          enemy.position.z,
          enemy.position.y,
          0.55
        );
        const targetY = txFloor.ramp ? txFloor.y : 0;
        enemy.position.y = THREE.MathUtils.damp(enemy.position.y, targetY, 14, simDt);
        enemy.refs.group.position.copy(enemy.position);
        enemy.refs.group.rotation.y = enemy.yaw;
        continue;
      }

      if (enemy.hurtTwitchTimer > 0) enemy.hurtTwitchTimer = Math.max(0, enemy.hurtTwitchTimer - simDt);
      if (enemy.vocalTimer > 0) enemy.vocalTimer = Math.max(0, enemy.vocalTimer - simDt);

      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - simDt);
        const flashOn = enemy.hitFlashTimer > 0 && enemy.state !== 'DEAD' && !enemy.huskCollapsed;
        const brightPhase = enemy.hitFlashTimer > 0.06;
        enemy.refs.flashMaterials?.forEach((m, idx) => {
          const base = enemy.refs.flashBaseEmissives?.[idx];
          if (flashOn) {
            m.emissive.setHex(brightPhase ? 0xff4444 : 0xdc2626);
            m.emissiveIntensity = brightPhase ? 1.45 : 0.95;
          } else if (base) {
            m.emissive.setHex(base.hex);
            m.emissiveIntensity = base.intensity;
          } else {
            m.emissive.setHex(idx === 2 ? 0xea580c : 0xb91c1c);
            m.emissiveIntensity = idx === 2 ? 2.85 : 1.58;
          }
        });
      }

      const distToCam = enemy.position.distanceTo(this.camera.position);
      _vec3C.copy(enemy.position).sub(this.camera.position);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      const pan = THREE.MathUtils.clamp((_vec3C.x * rightX + _vec3C.z * rightZ) / (distToCam || 1), -1, 1);
      const verticalDelta = enemy.position.y - this.playerPos.y;

      // Smooth host-authoritative client reconciliation (zero network teleportation / vertical snapping)
      if (isRemoteCoopClient) {
        const netT = this.monsterNetSync.getTarget(enemy.id);
        if (netT) {
          const rec = reconcileRemoteMonsterPose(enemy.position, enemy.yaw, netT, nowMs, simDt);
          enemy.position.set(rec.x, rec.y, rec.z);
          enemy.yaw = rec.yaw;
          enemy.state = netT.state;
          enemy.health = netT.health;
          enemy.slopePitch = netT.slopePitch;
          enemy.onStairs = netT.onStairs;
          enemy.onEscalator = netT.onEscalator;
          enemy.grounded = netT.grounded;
          enemy.active = netT.active;
          enemy.refs.group.visible = netT.active;
          enemy.refs.group.position.copy(enemy.position);
          enemy.refs.group.rotation.y = enemy.yaw;
          if (netT.formerMeta) {
            enemy.activeWeaponSlot = netT.formerMeta.activeWeaponSlot;
            enemy.hesitationState = netT.formerMeta.hesitating ? 'hesitating' : 'overwhelmed';
          }
          const actualMoved = rec.actualHorizMoved;
          const healthRatioNet = enemy.health / Math.max(1, enemy.maxHealth);
          updateMonsterAnimations(enemy.refs, enemy.anim, {
            dt: simDt,
            time: this.elapsedSeconds,
            type: enemy.type,
            aiState: enemy.state,
            position: enemy.position,
            yaw: enemy.yaw,
            actualHorizMoved: actualMoved,
            turnRate: 0,
            targetPos: this.playerPos,
            healthRatio: healthRatioNet,
            legDamaged: enemy.legDamaged,
            isScreaming: false,
            isVocalizing: enemy.vocalTimer > 0,
            distToCam,
            bossPhase: enemy.bossPhase,
            slopePitch: enemy.slopePitch,
            onStairs: enemy.onStairs,
            onEscalator: enemy.onEscalator,
            escalatorSpeed: enemy.escalatorSpeed,
            verticalVel: enemy.vy,
            grounded: enemy.grounded,
            isHesitating: Boolean(netT.formerMeta?.hesitating),
            hesitationProgress: netT.formerMeta?.hesitating ? 0.65 : 0,
            formerActiveSlot: netT.formerMeta?.activeWeaponSlot ?? enemy.activeWeaponSlot,
            formerIlluminated:
              enemy.type === 'the_former' ? this.isPositionIlluminatedByFlashlight(enemy.position) : false,
          });
          updateMonsterTentacles(enemy.refs, enemy.tentacleState, {
            dt: simDt,
            time: this.elapsedSeconds,
            enemyType: enemy.type,
            aiState: enemy.state,
            moveSpeed: actualMoved / Math.max(simDt, 0.001),
            turnRate: 0,
            distToCam,
            groundY: enemy.position.y,
            healthRatio: healthRatioNet,
            hollowExposed: enemy.hollowExposed,
            colliders: this.world.colliders,
            fireZones: this.world.fireHazardZones,
          });
          continue;
        }
      }

      if (enemy.state === 'DEAD') {
        // Floor-aware gravity settle for dead corpses (never snaps upwards to overhead balconies)
        const deadSample = sampleFloorHeight(
          this.world.ramps,
          enemy.position.x,
          enemy.position.z,
          enemy.position.y,
          0.55
        );
        const deadFloorY =
          deadSample.ramp !== null
            ? deadSample.y
            : this.missionId === 'mission_01' &&
                Math.abs(enemy.position.x) < 2.0 &&
                enemy.position.z > 33.8 &&
                enemy.position.z < 42.0
              ? 0.25
              : 0;
        if (enemy.position.y > deadFloorY + 0.02) {
          const gDead = 22.0 * this.getGravityScaleAt(enemy.position);
          enemy.vy = Math.max(-24, enemy.vy - gDead * simDt);
          enemy.position.y = Math.max(deadFloorY, enemy.position.y + enemy.vy * simDt);
          enemy.grounded = enemy.position.y <= deadFloorY + 0.02;
          if (enemy.grounded) enemy.vy = 0;
        } else {
          enemy.position.y = THREE.MathUtils.damp(enemy.position.y, deadFloorY, 16, simDt);
          enemy.vy = 0;
          enemy.grounded = true;
        }
        const deadSlope = deadSample.slopeX * Math.sin(enemy.yaw) + deadSample.slopeZ * Math.cos(enemy.yaw);
        enemy.slopePitch = Math.atan(deadSlope);
        enemy.refs.group.position.copy(enemy.position);

        if (enemy.anim.deathTimer < 3.4) {
          updateMonsterAnimations(enemy.refs, enemy.anim, {
            dt: simDt,
            time: this.elapsedSeconds,
            type: enemy.type,
            aiState: 'DEAD',
            position: enemy.position,
            yaw: enemy.yaw,
            actualHorizMoved: 0,
            turnRate: 0,
            targetPos: this.playerPos,
            healthRatio: 0,
            legDamaged: enemy.legDamaged,
            isScreaming: false,
            isVocalizing: enemy.vocalTimer > 0,
            distToCam,
            bossPhase: enemy.bossPhase,
            slopePitch: enemy.slopePitch,
            onStairs: deadSample.onStairs,
            onEscalator: deadSample.onEscalator,
            escalatorSpeed: 0,
            verticalVel: enemy.vy,
            grounded: enemy.grounded,
            onMechSpark: (pos) => {
              this.fireSystem.spawnBurst(pos.clone().add(new THREE.Vector3(0, 1.2, 0)), true, 6);
            },
          });
          if (enemy.neckState) {
            updateTitanforgedNeckAnimation(enemy.refs, enemy.neckState, {
              dt: simDt,
              time: this.elapsedSeconds,
              ownerPos: enemy.position,
              ownerYaw: enemy.yaw,
              targetPos: this.playerPos,
              lastKnownPos: enemy.lastKnownPlayerPos,
              targetOccluded: true,
              aiState: 'DEAD',
              hollowExposed: enemy.hollowExposed,
              bossPhase: enemy.bossPhase,
            });
          }
          updateMonsterTentacles(enemy.refs, enemy.tentacleState, {
            dt: simDt,
            time: this.elapsedSeconds,
            enemyType: enemy.type,
            aiState: 'DEAD',
            moveSpeed: 0,
            turnRate: 0,
            distToCam,
            groundY: deadFloorY,
            healthRatio: 0,
            hollowExposed: enemy.hollowExposed,
            isScreaming: false,
            colliders: this.world.colliders,
            fireZones: this.world.fireHazardZones,
          });
        }
        continue;
      }

      if (enemy.huskCollapsed) {
        const huskFloorY = this.groundHeightAt(enemy.position.x, enemy.position.z, enemy.position.y, 0.55);
        enemy.refs.group.rotation.x = THREE.MathUtils.damp(enemy.refs.group.rotation.x, 0.42, 4, simDt);
        enemy.refs.group.position.y = THREE.MathUtils.damp(enemy.refs.group.position.y, huskFloorY - 1.25, 4, simDt);
        updateMonsterTentacles(enemy.refs, enemy.tentacleState, {
          dt: simDt,
          time: this.elapsedSeconds,
          enemyType: enemy.type,
          aiState: 'DEAD',
          moveSpeed: 0,
          turnRate: 0,
          distToCam,
          groundY: huskFloorY,
          healthRatio: 0,
          hollowExposed: true,
          colliders: this.world.colliders,
        });
        continue;
      }

      if (this.educationFrozen && !this.isCoopSession) {
        updateMonsterAnimations(enemy.refs, enemy.anim, {
          dt: Math.min(simDt, 0.016),
          time: this.elapsedSeconds,
          type: enemy.type,
          aiState: enemy.state,
          position: enemy.position,
          yaw: enemy.yaw,
          actualHorizMoved: 0,
          turnRate: 0,
          targetPos: this.playerPos,
          healthRatio: enemy.health / Math.max(1, enemy.maxHealth),
          legDamaged: enemy.legDamaged,
          isScreaming: false,
          isVocalizing: false,
          distToCam,
          bossPhase: enemy.bossPhase,
          slopePitch: enemy.slopePitch,
          onStairs: enemy.onStairs,
          onEscalator: enemy.onEscalator,
          escalatorSpeed: enemy.escalatorSpeed,
          verticalVel: 0,
          grounded: enemy.grounded,
          frozen: true,
        });
        continue;
      }

      const profile = MONSTER_PROFILES[enemy.type];
      if (enemy.attackCooldown > 0) enemy.attackCooldown -= simDt;
      if (enemy.rangedCooldown > 0) enemy.rangedCooldown -= simDt;
      if (enemy.shriekCooldown > 0) enemy.shriekCooldown -= simDt;
      if (enemy.ai.repathTimer > 0) enemy.ai.repathTimer -= simDt;
      if (enemy.ai.vocalCooldown > 0) enemy.ai.vocalCooldown -= simDt;
      if (enemy.breathCooldown > 0) enemy.breathCooldown -= simDt;
      if (enemy.horrorTextureCooldown > 0) enemy.horrorTextureCooldown -= simDt;

      const wasStunned = enemy.stunTimer > 0;
      if (enemy.stunTimer > 0) {
        enemy.stunTimer = Math.max(0, enemy.stunTimer - simDt);
      }

      // INFECTED ALLY AI (Converted humans fighting alongside Patient Zero)
      if (enemy.faction === 'infected_ally') {
        if (enemy.stunTimer > 0) enemy.stunTimer = Math.max(0, enemy.stunTimer - simDt);
        let nearestHuman: EnemyEntity | null = null;
        let nearestHumanSq = Infinity;
        for (const cand of this.enemies) {
          if (
            !cand.active ||
            cand.state === 'DEAD' ||
            cand.faction !== 'human_target' ||
            (cand.pzTransformState &&
              cand.pzTransformState !== 'NONE' &&
              cand.pzTransformState !== 'CONVERTED')
          ) {
            continue;
          }
          const dSq = enemy.position.distanceToSquared(cand.position);
          if (dSq < nearestHumanSq) {
            nearestHumanSq = dSq;
            nearestHuman = cand;
          }
        }
        const allyGoal = nearestHuman ? nearestHuman.position : this.playerPos;
        const distGoal = enemy.position.distanceTo(allyGoal);
        const allyStop = nearestHuman ? 1.85 : 5.2;
        const prevAX = enemy.position.x;
        const prevAZ = enemy.position.z;
        let allySpeed = 0;

        if (enemy.stunTimer <= 0 && distGoal > allyStop) {
          const desired = profile.runSpeed * (1 + pzHordeLvl * 0.08);
          const hasDir = computeSteeredDirection(
            enemy.position,
            allyGoal,
            enemy.ai,
            this.navGrid,
            true,
            _vec3B,
            false
          );
          if (hasDir) {
            const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
            let diff = targetYaw - enemy.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            enemy.yaw += diff * Math.min(1, simDt * profile.turnRate);
            allySpeed = THREE.MathUtils.damp(enemy.ai.currentSpeed, desired, profile.accel, simDt);
            enemy.ai.currentSpeed = allySpeed;
            this.moveEnemyWithCollision(enemy, _vec3B.x, _vec3B.z, allySpeed * simDt);
          }
        } else {
          enemy.ai.currentSpeed = THREE.MathUtils.damp(enemy.ai.currentSpeed, 0, profile.decel, simDt);
        }

        if (nearestHuman && distGoal <= 2.35 && enemy.attackCooldown <= 0) {
          _vec3B.copy(nearestHuman.position).sub(enemy.position);
          enemy.yaw = Math.atan2(_vec3B.x, _vec3B.z);
          triggerMonsterAttack(enemy.anim, 'claw', 'medium');
          enemy.attackCooldown = 1.05;
          const allyDmg = 26 + pzHordeLvl * 9;
          this.damageEnemy(
            nearestHuman,
            allyDmg,
            'body',
            nearestHuman.position.clone().add(new THREE.Vector3(0, 1.15, 0))
          );
        }

        const allyFloor = sampleFloorHeight(
          this.world.ramps,
          enemy.position.x,
          enemy.position.z,
          enemy.position.y,
          0.62
        );
        const allyFloorY = allyFloor.ramp ? allyFloor.y : 0;
        if (enemy.position.y > allyFloorY + 0.04) {
          enemy.vy = Math.max(-24, enemy.vy - 20 * simDt);
          enemy.position.y = Math.max(allyFloorY, enemy.position.y + enemy.vy * simDt);
          enemy.grounded = enemy.position.y <= allyFloorY + 0.03;
        } else {
          enemy.position.y = THREE.MathUtils.damp(enemy.position.y, allyFloorY, 14, simDt);
          enemy.vy = 0;
          enemy.grounded = true;
        }

        const allyMoved = Math.hypot(enemy.position.x - prevAX, enemy.position.z - prevAZ);
        enemy.refs.group.position.copy(enemy.position);
        enemy.refs.group.rotation.y = enemy.yaw;
        updateMonsterAnimations(enemy.refs, enemy.anim, {
          dt: simDt,
          time: this.elapsedSeconds,
          type: enemy.type,
          aiState: allyMoved > 0.01 ? 'CHASE' : 'PATROL',
          position: enemy.position,
          yaw: enemy.yaw,
          actualHorizMoved: allyMoved,
          turnRate: 0,
          targetPos: allyGoal,
          healthRatio: enemy.health / Math.max(1, enemy.maxHealth),
          legDamaged: false,
          isScreaming: false,
          isVocalizing: false,
          distToCam,
          bossPhase: 1,
          slopePitch: 0,
          onStairs: allyFloor.onStairs,
          onEscalator: allyFloor.onEscalator,
          escalatorSpeed: allyFloor.escalatorSpeed,
          verticalVel: enemy.vy,
          grounded: enemy.grounded,
        });
        continue;
      }

      // In Patient Zero mode, armed defenders target nearest threat (Player or converted Infected Ally)
      let targetAllyEntity: EnemyEntity | null = null;
      let targetPos = this.droneMesh ? this.droneMesh.position : this.playerPos;
      if (this.isPatientZeroMode && enemy.faction === 'human_target') {
        let bestSq = this.pzExposed ? enemy.position.distanceToSquared(this.playerPos) : Infinity;
        for (const cand of this.enemies) {
          if (!cand.active || cand.state === 'DEAD' || cand.faction !== 'infected_ally') continue;
          const dSq = enemy.position.distanceToSquared(cand.position);
          if (dSq < bestSq) {
            bestSq = dSq;
            targetAllyEntity = cand;
          }
        }
        if (targetAllyEntity) {
          targetPos = targetAllyEntity.position;
        }
      }

      const distToTarget = enemy.position.distanceTo(targetPos);
      const healthRatio = enemy.health / Math.max(1, enemy.maxHealth);

      const alreadyAlert =
        enemy.state === 'CHASE' || enemy.state === 'ATTACK' || enemy.state === 'BOSS_INTRO';
      const pzHiddenByStealth =
        this.isPatientZeroMode &&
        enemy.faction === 'human_target' &&
        !targetAllyEntity &&
        (!this.pzExposed ||
          (!alreadyAlert &&
            (isPlayerCrouching || this.isCrawling) &&
            distToTarget > Math.max(4.5, 12.5 - pzStealthLvl * 3.0)));
      const losVisible = pzHiddenByStealth
        ? false
        : evaluateMonsterVision(
            enemy.position,
            enemy.yaw,
            targetPos,
            profile,
            this.world.colliders,
            isPlayerCrouching,
            isFlashlightOn,
            ghostStealth,
            playerMovingFast,
            alreadyAlert
          );

      const heardEvent =
        ghostStealth || (this.isPatientZeroMode && !this.pzExposed)
          ? null
          : this.soundBus.findBestHeardEvent(
              enemy.position.x,
              enemy.position.z,
              profile.hearingMult,
              this.world.colliders,
              enemy.id,
              enemy.position.y
            );

      const aiDecision = determineDesiredAIState({
        currentState: enemy.state,
        type: enemy.type,
        healthRatio,
        distToTarget,
        losVisible,
        heardEvent,
        ai: enemy.ai,
        enemyPos: enemy.position,
        targetPos,
        lastKnownPlayerPos: enemy.lastKnownPlayerPos,
        searchTimer: enemy.searchTimer,
        stunTimer: enemy.stunTimer,
        navGrid: this.navGrid,
        colliders: this.world.colliders,
        dt: simDt,
      });

      enemy.state = aiDecision.nextState;
      enemy.searchTimer = aiDecision.nextSearchTimer;

      if (wasStunned && enemy.stunTimer <= 0 && enemy.state === 'STUNNED') {
        enemy.state = 'CHASE';
      }

      if (this.isPatientZeroMode && enemy.faction === 'human_target') {
        if (!targetAllyEntity && (enemy.state === 'CHASE' || enemy.state === 'ATTACK')) {
          anyAlertOnPlayer = true;
          maxGuardSuspicion = 100;
        } else if (enemy.state === 'SEARCH' && distToCam < 24) {
          maxGuardSuspicion = Math.max(maxGuardSuspicion, 55);
        }
        if (!alreadyAlert && enemy.position.distanceTo(this.playerPos) < 4.5) {
          nearAmbushVictim = true;
        }
      }

      const occludedWalls =
        distToCam < 56
          ? countSoundOcclusions(
              enemy.position.x,
              enemy.position.z,
              this.camera.position.x,
              this.camera.position.z,
              this.world.colliders,
              enemy.position.y,
              this.camera.position.y
            )
          : 3;

      if (enemy.regenCooldown > 0) enemy.regenCooldown = Math.max(0, enemy.regenCooldown - simDt);
      if (enemy.leapAirTimer > 0) {
        enemy.leapAirTimer = Math.max(0, enemy.leapAirTimer - simDt);
        this.moveEnemyWithCollision(enemy, enemy.leapVel.x, enemy.leapVel.z, simDt);
      }

      // THE FORMER: update timers, weapon recoil/reload, recognition hesitation & HUD biometric warnings
      if (enemy.type === 'the_former') {
        if ((enemy.formerMuzzleTimer ?? 0) > 0) {
          enemy.formerMuzzleTimer = Math.max(0, (enemy.formerMuzzleTimer ?? 0) - simDt);
        }
        if (enemy.refs.formerRig) {
          enemy.refs.formerRig.corruptedMuzzleFlash.visible = (enemy.formerMuzzleTimer ?? 0) > 0;
        }
        if ((enemy.formerWeaponRecoil ?? 0) > 0) {
          enemy.formerWeaponRecoil = Math.max(0, (enemy.formerWeaponRecoil ?? 0) - simDt * 5.2);
        }
        if ((enemy.formerReloadTimer ?? 0) > 0) {
          enemy.formerReloadTimer = Math.max(0, (enemy.formerReloadTimer ?? 0) - simDt);
          if (enemy.formerReloadTimer <= 0) {
            const slot = enemy.activeWeaponSlot ?? 0;
            const wId = (slot === 1 ? enemy.secondaryWeaponId : enemy.primaryWeaponId) ?? 'assault_rifle';
            const magCap = WEAPONS[wId]?.magSize ?? 24;
            if (slot === 0) {
              const take = Math.min(magCap, enemy.weaponReserveAmmo ?? 0);
              enemy.weaponMagAmmo = take;
              enemy.weaponReserveAmmo = Math.max(0, (enemy.weaponReserveAmmo ?? 0) - take);
            } else {
              const take = Math.min(magCap, enemy.secondaryReserveAmmo ?? 0);
              enemy.secondaryMagAmmo = take;
              enemy.secondaryReserveAmmo = Math.max(0, (enemy.secondaryReserveAmmo ?? 0) - take);
            }
          }
        }
        if ((enemy.hesitationCooldown ?? 0) > 0) {
          enemy.hesitationCooldown = Math.max(0, (enemy.hesitationCooldown ?? 0) - simDt);
        }

        if (enemy.hesitationState === 'hesitating') {
          enemy.hesitationTimer = Math.max(0, (enemy.hesitationTimer ?? 0) - simDt);
          const elapsedHes = (enemy.hesitationDuration ?? 2.45) - enemy.hesitationTimer;
          if (elapsedHes >= 0.9 && (enemy.formerAlertStage ?? 0) < 2) {
            enemy.formerAlertStage = 2;
            this.triggerFormerAlert({
              id: `rec_id_${enemy.id}`,
              tag: 'IDENTITY FRAGMENT RECOGNIZED',
              identityLine: `CALLSIGN: ${enemy.ownerCallsign ?? 'OPERATIVE'}`,
              subtitle: 'BIOMETRIC MATCH CONFIRMED — TARGET HESITATING',
              classification: 'CLASSIFICATION: FORMER OPERATIVE',
              threatLevel: 'HIGH',
              isOriginalOwner: true,
              stageKind: 'recognition',
              timer: 2.2,
              maxTimer: 2.2,
            });
          }
          if (enemy.hesitationTimer <= 0) {
            enemy.hesitationState = 'overwhelmed';
            enemy.hesitationCooldown = 22.0;
            enemy.formerAlertStage = 3;
            this.triggerFormerAlert({
              id: `rec_hostile_${enemy.id}`,
              tag: 'INFECTION OVERRIDE',
              identityLine: `FORMER IDENTITY: ${enemy.ownerCallsign ?? 'OPERATIVE'}`,
              subtitle: 'NEURAL RECOGNITION SEVERED — RESUMING ATTACK',
              classification: 'CLASSIFICATION: HOSTILE',
              threatLevel: 'CRITICAL',
              isOriginalOwner: true,
              stageKind: 'recognition',
              timer: 3.4,
              maxTimer: 3.4,
            });
          }
        } else if (losVisible && distToTarget < 24 && !this.droneMesh && !this.isDead) {
          const isOwner = enemy.ownerPlayerId === this.localPlayerIdentity.playerId;
          if (
            isOwner &&
            (enemy.hesitationState === 'none' ||
              (enemy.hesitationState === 'overwhelmed' && (enemy.hesitationCooldown ?? 0) <= 0))
          ) {
            enemy.hesitationState = 'hesitating';
            enemy.hesitationDuration = 2.35 + Math.random() * 0.65;
            enemy.hesitationTimer = enemy.hesitationDuration;
            enemy.formerAlertStage = 1;
            this.audio.playFormerRecognitionWhisper(distToCam, pan, occludedWalls, verticalDelta);
            this.triggerFormerAlert({
              id: `rec_bio_${enemy.id}`,
              tag: 'BIOLOGICAL SIGNATURE DETECTED',
              identityLine: `SUBJECT: ${enemy.ownerCallsign ?? 'OPERATIVE'}`,
              subtitle: 'ANOMALOUS RECOGNITION PAUSE OBSERVED',
              classification: 'CLASSIFICATION: ANALYZING...',
              threatLevel: 'ELEVATED',
              isOriginalOwner: true,
              stageKind: 'recognition',
              timer: 1.6,
              maxTimer: 1.6,
            });
          } else if (!isOwner && (enemy.formerAlertStage ?? 0) === 0) {
            enemy.formerAlertStage = 1;
            this.triggerFormerAlert({
              id: `unknown_former_${enemy.id}`,
              tag: 'UNKNOWN INFECTED SIGNATURE',
              identityLine: `FORMER OPERATIVE: ${enemy.ownerCallsign ?? 'UNKNOWN'}`,
              subtitle: 'ARMED REANIMATED HUMAN DETECTED',
              classification: 'CLASSIFICATION: HOSTILE',
              threatLevel: 'HIGH',
              isOriginalOwner: false,
              stageKind: 'unknown',
              timer: 3.6,
              maxTimer: 3.6,
            });
          }
        }
      }

      if (aiDecision.justAlerted) {
        enemy.vocalTimer = Math.max(enemy.vocalTimer, 0.85);
        if (enemy.type === 'screamer') {
          this.audio.playScreamerShriek(distToCam, pan);
        } else {
          this.audio.playMonsterVocal(enemy.type, 'warning', distToCam, pan, occludedWalls, verticalDelta);
        }
        if (enemy.state === 'BOSS_INTRO') {
          this.audio.setBossMusic(true, enemy.bossPhase);
          this.audio.playEnemyRoar(Math.min(10, distToCam), true, pan);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.032);
          if (enemy.neckState) enemy.neckState.roarTimer = 1.65;
          const bossMeta = BOSS_DISPLAY_NAMES[enemy.type];
          this.showRadio('APEX THREAT DETECTED', `${bossMeta?.name ?? enemy.type.toUpperCase()} — ${bossMeta?.subtitle ?? 'ENGAGING'}`);
          this.triggerQuip('boss_encounter', 24);
        }
      }

      // Screamer acoustic pack shriek
      if (
        enemy.type === 'screamer' &&
        (enemy.state === 'CHASE' || enemy.state === 'ATTACK') &&
        enemy.shriekCooldown <= 0
      ) {
        enemy.shriekCooldown = 6.5;
        enemy.vocalTimer = Math.max(enemy.vocalTimer, 1.35);
        this.audio.playScreamerShriek(distToCam, pan);
        this.soundBus.emit(
          enemy.position.x,
          enemy.position.y,
          enemy.position.z,
          36,
          'shriek',
          this.elapsedSeconds,
          enemy.id
        );
        this.showRadio('ACOUSTIC SPIKE', 'Screamer shriek detected — nearby biomechanical units converging!');
        for (const other of this.enemies) {
          if (
            other !== enemy &&
            other.active &&
            other.state !== 'DEAD' &&
            other.position.distanceTo(enemy.position) < 34
          ) {
            other.lastKnownPlayerPos.copy(targetPos);
            if (other.state === 'PATROL' || other.state === 'SEARCH') {
              other.state = 'SEARCH';
              other.searchTimer = 7.0;
            }
          }
        }
      }

      // Periodic monster vocalization (throttled for suspense, never constant loud spam)
      if (enemy.ai.vocalCooldown <= 0) {
        enemy.ai.vocalCooldown =
          (enemy.state === 'PATROL' || enemy.state === 'SEARCH' ? 7.2 : 4.6) + Math.random() * 5.4;
        if (distToCam < 44 && enemy.state !== 'HIDING') {
          this.audio.playMonsterVocal(enemy.type, 'idle', distToCam, pan, occludedWalls, verticalDelta);
          enemy.vocalTimer = Math.max(enemy.vocalTimer, 0.65);
        }
      }

      // Quiet, unsettling monster breathing & throat rasps when nearby
      if (enemy.breathCooldown <= 0) {
        const inCombat = enemy.state === 'CHASE' || enemy.state === 'ATTACK';
        enemy.breathCooldown = (inCombat ? 2.6 : 4.8) + Math.random() * 3.4;
        if (distToCam < 28 && enemy.state !== 'DEAD') {
          const breathIntensity = inCombat ? 0.85 : enemy.state === 'SEARCH' ? 0.58 : 0.34;
          this.audio.playMonsterBreathAndRasp(
            enemy.type,
            breathIntensity,
            distToCam,
            pan,
            occludedWalls,
            verticalDelta
          );
        }
      }

      // Subtle disturbing horror micro-textures (wet flesh, metal scrape, bone crack, mech grind, tentacle slither)
      if (enemy.horrorTextureCooldown <= 0) {
        enemy.horrorTextureCooldown = 4.5 + Math.random() * 6.5;
        if (distToCam < 30 && enemy.state !== 'DEAD') {
          const texKind: 'wet_flesh' | 'metal_scrape' | 'bone_crack' | 'mech_grind' | 'tentacle_slither' =
            profile.isMech
              ? Math.random() < 0.55
                ? 'mech_grind'
                : 'metal_scrape'
              : enemy.refs.tentacleChains.length > 0 && Math.random() < 0.45
                ? 'tentacle_slither'
                : enemy.type === 'stalker' || enemy.type === 'hollow_dweller' || enemy.type === 'crawler'
                  ? Math.random() < 0.5
                    ? 'bone_crack'
                    : 'metal_scrape'
                  : 'wet_flesh';
          this.audio.playMonsterHorrorTexture(texKind, distToCam, pan, occludedWalls, verticalDelta);
        }
      }

      // Determine movement target, desired speed, and combat actions
      const speedScale =
        (enemy.legDamaged ? 0.68 : 1.0) *
        (enemy.type === 'hollow_dweller' && enemy.bossPhase >= 5
          ? 1.28
          : enemy.isBoss && enemy.bossPhase >= 2
            ? 1.15
            : 1.0);
      let moveGoal: THREE.Vector3 | null = null;
      let desiredSpeed = 0;

      if (
        enemy.state === 'STUNNED' ||
        enemy.state === 'BOSS_INTRO' ||
        (enemy.type === 'the_former' && enemy.hesitationState === 'hesitating')
      ) {
        desiredSpeed = 0;
        _vec3B.copy(targetPos).sub(enemy.position);
        const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
        let diff = targetYaw - enemy.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnScale = enemy.type === 'the_former' && enemy.hesitationState === 'hesitating' ? 0.85 : 1.0;
        enemy.yaw += diff * Math.min(1, simDt * profile.turnRate * turnScale);
      } else if (enemy.ai.suspensePauseTimer > 0 && enemy.state === 'SEARCH') {
        // Terrifying stalker/lurker suspenseful freeze: locks gaze toward sound before hunting
        desiredSpeed = 0;
        _vec3B.copy(enemy.lastKnownPlayerPos).sub(enemy.position);
        const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
        let diff = targetYaw - enemy.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        enemy.yaw += diff * Math.min(1, simDt * profile.turnRate * 0.65);
      } else if (enemy.state === 'PATROL') {
        moveGoal = enemy.patrolTarget;
        desiredSpeed = profile.walkSpeed * 0.72 * speedScale;
        if (enemy.position.distanceTo(enemy.patrolTarget) < 1.5) {
          const tmp = enemy.patrolTarget.clone();
          enemy.patrolTarget.copy(enemy.homePosition);
          enemy.homePosition.copy(tmp);
          enemy.ai.repathTimer = 0;
        }
      } else if (enemy.state === 'SEARCH') {
        const distLastKnown = Math.hypot(
          enemy.lastKnownPlayerPos.x - enemy.position.x,
          enemy.lastKnownPlayerPos.z - enemy.position.z
        );
        const sameFloorAsClue = Math.abs(enemy.lastKnownPlayerPos.y - enemy.position.y) < 1.8;
        if (distLastKnown < 2.2 && sameFloorAsClue) {
          const prevQuadrant = Math.floor(enemy.ai.searchSweepAngle / (Math.PI * 0.5));
          enemy.ai.searchSweepAngle += simDt * 1.35;
          const nextQuadrant = Math.floor(enemy.ai.searchSweepAngle / (Math.PI * 0.5));
          if (nextQuadrant !== prevQuadrant) {
            enemy.ai.searchChecksDone += 1;
          }
          const sweepRadius = 3.2 + (enemy.ai.searchChecksDone % 2) * 1.4;
          const sx = enemy.lastKnownPlayerPos.x + Math.cos(enemy.ai.searchSweepAngle) * sweepRadius;
          const sz = enemy.lastKnownPlayerPos.z + Math.sin(enemy.ai.searchSweepAngle) * sweepRadius;
          if (!this.navGrid || this.navGrid.isWorldWalkable(sx, sz, false, enemy.lastKnownPlayerPos.y)) {
            moveGoal = _vec3C.set(sx, enemy.lastKnownPlayerPos.y, sz);
          } else {
            moveGoal = enemy.lastKnownPlayerPos;
          }
        } else {
          moveGoal = enemy.lastKnownPlayerPos;
        }
        desiredSpeed = profile.walkSpeed * 1.08 * speedScale;
      } else if (enemy.state === 'RETREAT') {
        if (enemy.ai.hideTarget && enemy.position.distanceTo(enemy.ai.hideTarget) > 1.4) {
          moveGoal = enemy.ai.hideTarget;
        } else {
          _vec3A.copy(enemy.position).sub(targetPos).setY(0).normalize();
          moveGoal = _vec3C.copy(enemy.position).addScaledVector(_vec3A, 6);
        }
        desiredSpeed = profile.runSpeed * 0.9 * speedScale;
      } else if (enemy.state === 'HIDING') {
        if (enemy.ai.hideTarget && enemy.position.distanceTo(enemy.ai.hideTarget) > 1.25) {
          moveGoal = enemy.ai.hideTarget;
          desiredSpeed = profile.walkSpeed * speedScale;
        } else {
          desiredSpeed = 0;
          _vec3B.copy(enemy.lastKnownPlayerPos).sub(enemy.position);
          const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
          let diff = targetYaw - enemy.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          enemy.yaw += diff * Math.min(1, simDt * profile.turnRate);
        }
      } else if (enemy.state === 'CHASE') {
        const sameFloorTarget = Math.abs(targetPos.y - enemy.position.y) < 1.8;
        if (sameFloorTarget && profile.flankBias !== 0 && distToTarget > 5.0 && distToTarget < 18) {
          _vec3A.copy(targetPos).sub(enemy.position).setY(0).normalize();
          const flankPt = _vec3C
            .copy(targetPos)
            .add(
              new THREE.Vector3(
                -_vec3A.z * enemy.flankSign * 3.6 * profile.flankBias,
                0,
                _vec3A.x * enemy.flankSign * 3.6 * profile.flankBias
              )
            );
          moveGoal =
            !this.navGrid || this.navGrid.isWorldWalkable(flankPt.x, flankPt.z, false, targetPos.y)
              ? flankPt
              : targetPos;
        } else {
          moveGoal = targetPos;
        }
        desiredSpeed = profile.runSpeed * speedScale;

        // Hollow Dweller mid-range predatory leap initiation during CHASE
        if (
          enemy.type === 'hollow_dweller' &&
          losVisible &&
          sameFloorTarget &&
          distToTarget >= 3.8 &&
          distToTarget <= 11.5 &&
          enemy.attackCooldown <= 0 &&
          enemy.anim.animState !== 'ATTACK'
        ) {
          const kind = selectNextAttackKind(enemy.type, distToTarget, enemy.ai, {
            healthRatio,
            bossPhase: enemy.bossPhase,
          });
          triggerMonsterAttack(enemy.anim, kind, profile.weightClass);
          enemy.attackCooldown = enemy.anim.attackDuration + (enemy.bossPhase >= 5 ? 0.25 : 0.55);
          this.setBossWarning(
            kind === 'leap_attack' ? 'INCOMING HOLLOW LEAP!' : 'HOLLOW TENTACLE LASH!',
            1.15
          );
        }
      } else if (enemy.state === 'ATTACK') {
        _vec3B.copy(targetPos).sub(enemy.position);
        const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
        let diff = targetYaw - enemy.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        enemy.yaw += diff * Math.min(1, simDt * profile.turnRate);

        if (enemy.type === 'the_former') {
          const slot = enemy.activeWeaponSlot ?? 0;
          const mag = slot === 0 ? (enemy.weaponMagAmmo ?? 0) : (enemy.secondaryMagAmmo ?? 0);
          const res = slot === 0 ? (enemy.weaponReserveAmmo ?? 0) : (enemy.secondaryReserveAmmo ?? 0);
          const hasAnyAmmo = mag > 0 || res > 0;
          const reloading = (enemy.formerReloadTimer ?? 0) > 0;

          if (!hasAnyAmmo && slot === 0 && ((enemy.secondaryMagAmmo ?? 0) > 0 || (enemy.secondaryReserveAmmo ?? 0) > 0)) {
            enemy.activeWeaponSlot = 1;
            if (enemy.refs.formerRig) {
              enemy.refs.formerRig.activeWeaponSlot = 1;
              enemy.refs.formerRig.primaryWeaponGroup.visible = false;
              enemy.refs.formerRig.secondaryWeaponGroup.visible = true;
            }
          } else if (mag <= 0 && res > 0 && !reloading) {
            enemy.formerReloadTimer = 1.65;
            this.audio.playFormerCorruptedReload(distToCam, pan, occludedWalls, verticalDelta);
          } else if (mag > 0 && !reloading && distToTarget > 2.4 && losVisible && enemy.rangedCooldown <= 0) {
            this.fireFormerWeaponShot(enemy, targetPos, distToCam, pan, occludedWalls, verticalDelta);
            if (slot === 0) enemy.weaponMagAmmo = Math.max(0, (enemy.weaponMagAmmo ?? 1) - 1);
            else enemy.secondaryMagAmmo = Math.max(0, (enemy.secondaryMagAmmo ?? 1) - 1);

            const wId = (slot === 1 ? enemy.secondaryWeaponId : enemy.primaryWeaponId) ?? 'assault_rifle';
            const isAuto = WEAPONS[wId]?.automatic ?? false;
            enemy.formerBurstCount = (enemy.formerBurstCount ?? 0) + 1;
            if (isAuto && enemy.formerBurstCount < 3) {
              enemy.rangedCooldown = 0.16;
            } else {
              enemy.formerBurstCount = 0;
              enemy.rangedCooldown = wId === 'sniper_rifle' ? 1.65 : wId === 'shotgun' ? 1.35 : 0.95;
            }
          }

          if (distToTarget > (hasAnyAmmo ? 7.5 : 2.2) && enemy.anim.animState !== 'ATTACK') {
            moveGoal = targetPos;
            desiredSpeed = (hasAnyAmmo ? profile.walkSpeed : profile.runSpeed) * 0.92 * speedScale;
          }
          if (distToTarget <= 2.6 && enemy.attackCooldown <= 0 && enemy.anim.animState !== 'ATTACK') {
            const kind = selectNextAttackKind('the_former', distToTarget, enemy.ai, { healthRatio, bossPhase: 1 });
            triggerMonsterAttack(enemy.anim, kind, profile.weightClass);
            enemy.attackCooldown = enemy.anim.attackDuration + 0.55;
          }
        } else if (enemy.type === 'titanforged') {
          if (distToTarget > 6.0 && enemy.anim.animState !== 'ATTACK') {
            moveGoal = targetPos;
            desiredSpeed = profile.walkSpeed * 0.95 * speedScale;
          }
          if (enemy.attackCooldown <= 0 && enemy.anim.animState !== 'ATTACK') {
            const kind = selectNextAttackKind('titanforged', distToTarget, enemy.ai, {
              healthRatio,
              bossPhase: enemy.bossPhase,
              regenCooldown: enemy.regenCooldown,
            });
            triggerMonsterAttack(enemy.anim, kind, profile.weightClass);
            if (kind === 'parasite_regen') {
              enemy.regenCooldown = 14.0;
              this.setBossWarning('PARASITE REGENERATION — SHOOT HEAD/NECK TO INTERRUPT!', 2.2);
            } else if (kind === 'titanic_stomp') {
              this.setBossWarning('TITANIC STOMP — JUMP TO CLEAR SHOCKWAVE!', 1.65);
            } else if (kind === 'gravity_pulse') {
              this.setBossWarning('GRAVITY PULSE CHARGING!', 1.85);
            } else if (kind === 'ground_crusher') {
              this.setBossWarning('GROUND CRUSHER INCOMING!', 1.55);
            } else if (kind === 'tentacle_sweep') {
              this.setBossWarning('COLOSSAL TENTACLE SWEEP!', 1.45);
            } else if (kind === 'tentacle_grab') {
              this.setBossWarning('TENTACLE GRAB — DODGE CLEAR!', 1.45);
            }
            enemy.attackCooldown = enemy.anim.attackDuration + (enemy.bossPhase >= 3 ? 0.55 : 0.85);
          } else if (distToTarget > 12.0 && enemy.rangedCooldown <= 0 && enemy.anim.animState !== 'ATTACK') {
            enemy.rangedCooldown = enemy.bossPhase >= 2 ? 1.55 : 2.1;
            this.fireEnemyProjectile(enemy, targetPos);
          }
        } else if (enemy.type === 'human_civilian' || enemy.type === 'human_scientist') {
          // Non-combatant staff panic-flee away from the infected threat
          _vec3A.copy(enemy.position).sub(targetPos).setY(0);
          if (_vec3A.lengthSq() > 0.001) _vec3A.normalize();
          else _vec3A.set(Math.sin(enemy.yaw), 0, Math.cos(enemy.yaw));
          moveGoal = _vec3C.copy(enemy.position).addScaledVector(_vec3A, 8.5);
          desiredSpeed = profile.runSpeed * 1.12 * speedScale;
        } else if (profile.hasRanged && distToTarget >= profile.rangedMinDist) {
          if (enemy.rangedCooldown <= 0) {
            enemy.rangedCooldown = enemy.isBoss ? (enemy.bossPhase >= 2 ? 1.25 : 1.75) : 1.95;
            this.fireEnemyProjectile(enemy, targetPos);
          }
          if (enemy.isBoss && distToTarget > profile.rangedMinDist + 2.0) {
            moveGoal = targetPos;
            desiredSpeed = profile.walkSpeed * 0.9 * speedScale;
          }
        } else if (enemy.type === 'screamer' && distToTarget < 6.0) {
          _vec3A.copy(targetPos).sub(enemy.position).setY(0).normalize();
          moveGoal = _vec3C.copy(enemy.position).addScaledVector(_vec3A, -3.5);
          desiredSpeed = profile.walkSpeed * speedScale;
        } else {
          if (distToTarget > enemy.attackRange * 0.88 && enemy.anim.animState !== 'ATTACK') {
            moveGoal = targetPos;
            desiredSpeed = profile.runSpeed * 0.85 * speedScale;
          }
          if (
            enemy.attackCooldown <= 0 &&
            distToTarget <= enemy.attackRange + (enemy.type === 'hollow_dweller' ? 1.6 : 0.8) &&
            enemy.anim.animState !== 'ATTACK'
          ) {
            const kind = selectNextAttackKind(enemy.type, distToTarget, enemy.ai, {
              healthRatio,
              bossPhase: enemy.bossPhase,
            });
            triggerMonsterAttack(enemy.anim, kind, profile.weightClass);
            if (enemy.type === 'hollow_dweller') {
              if (kind === 'frenzied_attack') this.setBossWarning('HOLLOW FRENZY BARRAGE!', 1.25);
              else if (kind === 'grab_throw') this.setBossWarning('HOLLOW GRAB — EVADE!', 1.25);
              else if (kind === 'leap_attack') this.setBossWarning('HOLLOW LEAP!', 1.15);
            }
            enemy.attackCooldown =
              enemy.anim.attackDuration +
              (enemy.type === 'hollow_dweller' && enemy.bossPhase >= 5
                ? 0.14
                : profile.weightClass === 'small'
                  ? 0.25
                  : 0.55);
          }
        }
      }

      if (
        (enemy.type === 'human_civilian' || enemy.type === 'human_scientist') &&
        enemy.state === 'CHASE' &&
        this.pzExposed
      ) {
        _vec3A.copy(enemy.position).sub(targetPos).setY(0);
        if (_vec3A.lengthSq() > 0.001) _vec3A.normalize();
        else _vec3A.set(Math.sin(enemy.yaw), 0, Math.cos(enemy.yaw));
        moveGoal = _vec3C.copy(enemy.position).addScaledVector(_vec3A, 8.5);
        desiredSpeed = profile.runSpeed * 1.15 * speedScale;
      }

      const prevX = enemy.position.x;
      const prevZ = enemy.position.z;

      if (moveGoal && desiredSpeed > 0.05 && enemy.anim.animState !== 'ATTACK') {
        const hasDir = computeSteeredDirection(
          enemy.position,
          moveGoal,
          enemy.ai,
          this.navGrid,
          profile.strength >= 2,
          _vec3B,
          profile.collisionRadius >= 0.8
        );
        if (hasDir) {
          const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
          let diff = targetYaw - enemy.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          enemy.yaw += diff * Math.min(1, simDt * profile.turnRate);

          // Realistic stair & escalator climbing pace adjustments
          let slopeSpeedMult = 1.0;
          if (enemy.onStairs) slopeSpeedMult = 0.86;
          else if (enemy.onEscalator && Math.abs(enemy.escalatorSpeed) < 0.05) slopeSpeedMult = 0.84;

          const rate = desiredSpeed > enemy.ai.currentSpeed ? profile.accel : profile.decel;
          enemy.ai.currentSpeed = THREE.MathUtils.damp(
            enemy.ai.currentSpeed,
            desiredSpeed * slopeSpeedMult,
            rate,
            simDt
          );
          this.moveEnemyWithCollision(enemy, _vec3B.x, _vec3B.z, enemy.ai.currentSpeed * simDt);
        } else {
          enemy.ai.currentSpeed = THREE.MathUtils.damp(enemy.ai.currentSpeed, 0, profile.decel, simDt);
        }
      } else {
        enemy.ai.currentSpeed = THREE.MathUtils.damp(enemy.ai.currentSpeed, 0, profile.decel, simDt);
        if (enemy.ai.currentSpeed > 0.15) {
          this.moveEnemyWithCollision(
            enemy,
            Math.sin(enemy.yaw),
            Math.cos(enemy.yaw),
            enemy.ai.currentSpeed * simDt
          );
        }
      }

      // Physical escalator belt conveyance + grounded gravity + ceiling collision (ZERO TELEPORTATION)
      const maxStepUp = enemy.isBoss ? 0.78 : 0.62;
      let floorSample = sampleFloorHeight(
        this.world.ramps,
        enemy.position.x,
        enemy.position.z,
        enemy.position.y,
        maxStepUp
      );
      if (
        enemy.grounded &&
        floorSample.onEscalator &&
        Math.abs(floorSample.escalatorSpeed) > 0.05 &&
        floorSample.ramp
      ) {
        const r = floorSample.ramp;
        const axis = r.axis ?? 'z';
        const lowToHigh =
          axis === 'x'
            ? (r.xEnd ?? r.maxX) >= (r.xStart ?? r.minX)
              ? 1
              : -1
            : r.zEnd >= r.zStart
              ? 1
              : -1;
        const beltDir = lowToHigh * Math.sign(floorSample.escalatorSpeed);
        const beltStep = Math.abs(floorSample.escalatorSpeed) * simDt;
        if (axis === 'x') {
          this.moveEnemyWithCollision(enemy, beltDir, 0, beltStep);
        } else {
          this.moveEnemyWithCollision(enemy, 0, beltDir, beltStep);
        }
        floorSample = sampleFloorHeight(
          this.world.ramps,
          enemy.position.x,
          enemy.position.z,
          enemy.position.y,
          maxStepUp
        );
      }

      const resolvedFloorY =
        floorSample.ramp !== null
          ? floorSample.y
          : this.missionId === 'mission_01' &&
              Math.abs(enemy.position.x) < 2.0 &&
              enemy.position.z > 33.8 &&
              enemy.position.z < 42.0
            ? 0.25
            : 0;

      const gEnemy = 22.0 * this.getGravityScaleAt(enemy.position);
      if (enemy.type === 'void_walker') {
        const hoverTarget =
          resolvedFloorY + 0.25 + Math.sin(this.elapsedSeconds * 2.4 + enemy.flankSign) * 0.22;
        const dyHover = hoverTarget - enemy.position.y;
        const maxHoverStep = 4.5 * simDt;
        enemy.position.y += THREE.MathUtils.clamp(dyHover, -maxHoverStep, maxHoverStep);
        enemy.vy = 0;
        enemy.grounded = true;
      } else if (enemy.position.y > resolvedFloorY + 0.04) {
        enemy.grounded = false;
        enemy.vy = Math.max(-28, enemy.vy - gEnemy * simDt);
        enemy.position.y += enemy.vy * simDt;
        if (enemy.position.y <= resolvedFloorY) {
          const impactSpeed = Math.abs(enemy.vy);
          enemy.position.y = resolvedFloorY;
          enemy.vy = 0;
          enemy.grounded = true;
          if (impactSpeed > 5.5 && distToCam < 38) {
            const surfLand = this.getSurfaceAt(enemy.position.x, enemy.position.z);
            this.audio.playSurfaceFootstep(
              surfLand,
              profile.weightClass,
              Math.min(1.4, impactSpeed / 7),
              distToCam,
              pan,
              occludedWalls,
              verticalDelta
            );
          }
        }
      } else {
        // Smooth physical step-up / ramp / stair / escalator climb rate — never teleports vertically
        const climbDelta = resolvedFloorY - enemy.position.y;
        const maxClimb = Math.max(
          0.08,
          (enemy.ai.currentSpeed + Math.abs(floorSample.escalatorSpeed) + 2.5) * simDt * 1.35
        );
        enemy.position.y += THREE.MathUtils.clamp(climbDelta, -maxClimb, maxClimb);
        enemy.vy = 0;
        enemy.grounded = true;
      }

      // Enforce solid overhead ceiling / balcony-underside collision
      const ceilY = this.resolveCeilingHeight(
        enemy.position.x,
        enemy.position.z,
        enemy.position.y,
        this.getEnemyCollisionRadius(enemy.type),
        this.getEnemyCapsuleHeight(enemy.type)
      );
      if (enemy.position.y > ceilY) {
        enemy.position.y = ceilY;
        if (enemy.vy > 0) enemy.vy = 0;
      }

      const actualHorizMoved = Math.hypot(enemy.position.x - prevX, enemy.position.z - prevZ);
      enemy.vx = (enemy.position.x - prevX) / Math.max(simDt, 0.001);
      enemy.vz = (enemy.position.z - prevZ) / Math.max(simDt, 0.001);
      enemy.currentRamp = floorSample.ramp;
      enemy.onStairs = floorSample.onStairs;
      enemy.onEscalator = floorSample.onEscalator;
      enemy.escalatorSpeed = floorSample.escalatorSpeed;
      const fwdSlope = floorSample.slopeX * Math.sin(enemy.yaw) + floorSample.slopeZ * Math.cos(enemy.yaw);
      enemy.slopePitch = Math.atan(fwdSlope);

      // Stuck mitigation & destructible obstacle smashing (NEVER teleports on stuck)
      if (moveGoal && desiredSpeed > 0.4 && enemy.anim.animState !== 'ATTACK') {
        if (actualHorizMoved < desiredSpeed * simDt * 0.14) {
          enemy.ai.stuckTimer += simDt;
          if (enemy.ai.stuckTimer > 0.65) {
            enemy.ai.stuckTimer = 0;
            enemy.ai.repathTimer = 0;
            enemy.ai.waypoints = [];
            enemy.flankSign *= -1;
          }
        } else {
          enemy.ai.stuckTimer = Math.max(0, enemy.ai.stuckTimer - simDt * 2);
        }
      } else {
        enemy.ai.stuckTimer = 0;
      }

      for (const bar of this.world.destructibleBarricades) {
        if (bar.destroyed) continue;
        const reqStrength = bar.minStrength ?? 3;
        if (profile.strength < reqStrength) continue;
        const reach = enemy.isBoss ? 4.3 : 2.35;
        if (enemy.position.distanceTo(bar.position) < reach) {
          this.damageDestructible(bar, profile.strength * 45);
          if (enemy.anim.animState !== 'ATTACK' && enemy.attackCooldown <= 0.2) {
            triggerMonsterAttack(enemy.anim, profile.isMech ? 'heavy_slam' : 'claw', profile.weightClass);
            enemy.attackCooldown = enemy.anim.attackDuration;
          }
        }
      }

      // Creature <-> Fire Interactions
      if (enemy.burnDamageCooldown > 0) enemy.burnDamageCooldown -= simDt;
      if (this.world.fireHazardZones.length > 0) {
        for (const fz of this.world.fireHazardZones) {
          const distFire = enemy.position.distanceTo(fz.position);
          if (enemy.type === 'stalker' && distFire < fz.heatRadius + 2.2) {
            _vec3A.copy(enemy.position).sub(fz.position).setY(0).normalize();
            this.moveEnemyWithCollision(enemy, _vec3A.x, _vec3A.z, 3.8 * simDt);
          } else if (enemy.type === 'brute_enemy' && distFire < fz.heatRadius && enemy.burnDamageCooldown <= 0) {
            enemy.burnDamageCooldown = 0.9;
            this.fireSystem.spawnBurst(enemy.position, false, 10);
            this.damageEnemy(enemy, 10, 'body', enemy.position);
          } else if (enemy.isBoss && distFire < fz.heatRadius + 1.4 && actualHorizMoved > 0.01 && Math.sin(this.elapsedSeconds * 12) > 0.9) {
            this.fireSystem.spawnBurst(enemy.position, true, 8);
          }
        }
      }

      enemy.refs.group.position.copy(enemy.position);
      enemy.refs.group.rotation.y = enemy.yaw;

      let yawDelta = enemy.yaw - enemy.prevYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const entityTurnRate = yawDelta / Math.max(simDt, 0.001);
      enemy.prevYaw = enemy.yaw;

      // THE FORMER clears obstructing non-Former infected creatures blocking its path
      if (
        enemy.type === 'the_former' &&
        enemy.hesitationState !== 'hesitating' &&
        enemy.attackCooldown <= 0 &&
        (enemy.state === 'CHASE' || enemy.state === 'ATTACK')
      ) {
        for (const other of this.enemies) {
          if (
            other === enemy ||
            other.type === 'the_former' ||
            !other.active ||
            other.state === 'DEAD' ||
            other.huskCollapsed
          ) {
            continue;
          }
          if (
            Math.abs(other.position.y - enemy.position.y) < 1.6 &&
            other.position.distanceTo(enemy.position) < 1.85
          ) {
            triggerMonsterAttack(enemy.anim, 'claw', profile.weightClass);
            enemy.attackCooldown = enemy.anim.attackDuration + 0.35;
            this.damageEnemy(
              other,
              16,
              'body',
              other.position.clone().add(new THREE.Vector3(0, 1.0, 0))
            );
            break;
          }
        }
      }

      updateMonsterAnimations(enemy.refs, enemy.anim, {
        dt: simDt,
        time: this.elapsedSeconds,
        type: enemy.type,
        aiState: enemy.state,
        position: enemy.position,
        yaw: enemy.yaw,
        actualHorizMoved,
        turnRate: entityTurnRate,
        targetPos,
        healthRatio,
        legDamaged: enemy.legDamaged,
        isScreaming: enemy.type === 'screamer' && enemy.shriekCooldown > 4.5,
        isVocalizing: enemy.vocalTimer > 0,
        distToCam,
        bossPhase: enemy.bossPhase,
        slopePitch: enemy.slopePitch,
        onStairs: enemy.onStairs,
        onEscalator: enemy.onEscalator,
        escalatorSpeed: enemy.escalatorSpeed,
        verticalVel: enemy.vy,
        grounded: enemy.grounded,
        isHesitating: enemy.type === 'the_former' && enemy.hesitationState === 'hesitating',
        hesitationProgress:
          enemy.type === 'the_former' && enemy.hesitationState === 'hesitating'
            ? 1 - (enemy.hesitationTimer ?? 0) / Math.max(0.1, enemy.hesitationDuration ?? 2.45)
            : 0,
        formerWeaponRecoil: enemy.formerWeaponRecoil ?? 0,
        formerReloading: (enemy.formerReloadTimer ?? 0) > 0,
        formerActiveSlot: enemy.activeWeaponSlot ?? 0,
        formerIlluminated:
          enemy.type === 'the_former' ? this.isPositionIlluminatedByFlashlight(enemy.position) : false,
        onFootstep: (weight, speedRatio) => {
          if (enemy.type === 'the_former') {
            this.formerLimpingStepFlag = !this.formerLimpingStepFlag;
            this.audio.playFormerLimpingFootstep(
              this.formerLimpingStepFlag,
              distToCam,
              pan,
              occludedWalls,
              verticalDelta
            );
          } else {
            const surf = enemy.onEscalator || enemy.onStairs ? 'metal' : this.getSurfaceAt(enemy.position.x, enemy.position.z);
            this.audio.playSurfaceFootstep(surf, weight, speedRatio, distToCam, pan, occludedWalls, verticalDelta);
            if ((weight === 'boss' || weight === 'large') && distToCam < 24) {
              const shakeAmt = (weight === 'boss' ? 0.016 : 0.007) * (1 - distToCam / 26);
              this.shakeIntensity = Math.max(this.shakeIntensity, shakeAmt);
            }
          }
        },
        onAttackWindup: (kind) => {
          enemy.vocalTimer = Math.max(enemy.vocalTimer, 0.7);
          this.audio.playAttackWindupSound(kind, profile.isMech, distToCam, pan);
          this.audio.playMonsterVocal(enemy.type, 'attack', distToCam, pan, occludedWalls, verticalDelta);
          if (enemy.type === 'hollow_dweller') {
            this.audio.playHollowClawScrape(distToCam, pan);
          }
        },
        onAttackHit: (kind, dmgMult, reachBonus) => {
          if (enemy.state === 'DEAD' || enemy.health <= 0) return;
          if (targetAllyEntity && targetAllyEntity.state !== 'DEAD') {
            const dAlly = enemy.position.distanceTo(targetAllyEntity.position);
            if (dAlly <= enemy.attackRange + reachBonus) {
              targetAllyEntity.health -= Math.round(enemy.damage * dmgMult);
              targetAllyEntity.hitFlashTimer = 0.14;
              if (targetAllyEntity.health <= 0) {
                targetAllyEntity.state = 'DEAD';
                targetAllyEntity.faction = 'hostile_monster';
              }
            }
            return;
          }
          const curDist = enemy.position.distanceTo(targetPos);
          const dxA = targetPos.x - enemy.position.x;
          const dzA = targetPos.z - enemy.position.z;
          let angDiff = Math.atan2(dxA, dzA) - enemy.yaw;
          while (angDiff > Math.PI) angDiff -= Math.PI * 2;
          while (angDiff < -Math.PI) angDiff += Math.PI * 2;

          if (!this.droneMesh && curDist <= enemy.attackRange + reachBonus && Math.abs(angDiff) < 1.35) {
            this.damagePlayer(Math.round(enemy.damage * dmgMult), enemy.position);
            this.audio.playAttackImpactSound(kind, distToCam, pan);
            if (kind === 'heavy_slam' || kind === 'charge' || kind === 'tentacle_sweep') {
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.042);
            }
          }
        },
        onBossSpecialEffect: (event, kind, worldPos) => {
          if (enemy.state === 'DEAD' || enemy.health <= 0) return;
          const dP = worldPos.distanceTo(this.playerPos);
          const awayDir = _vec3A.copy(this.playerPos).sub(worldPos).setY(0);
          if (awayDir.lengthSq() > 0.001) awayDir.normalize();
          else awayDir.set(Math.sin(enemy.yaw), 0, Math.cos(enemy.yaw));

          if (event === 'stomp_impact') {
            this.audio.playTitanStompImpact(dP, pan);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.058);
            this.fireSystem.spawnBurst(worldPos, false, 18);
            this.spawnImpactParticles(worldPos.clone().add(new THREE.Vector3(0, 0.35, 0)), 0x9ca3af, 18);
            this.spawnBossShockwave(worldPos, 'stomp', 19.0, 0.85, Math.round(enemy.damage * 1.15));
            for (const bar of this.world.destructibleBarricades) {
              if (!bar.destroyed && bar.position.distanceTo(worldPos) < 8.5) {
                this.damageDestructible(bar, 120);
              }
            }
            if (!this.droneMesh && dP < 4.5) {
              this.damagePlayer(Math.round(enemy.damage * 1.35), worldPos);
              this.knockbackVel.addScaledVector(awayDir, 10.5);
            }
          } else if (event === 'crusher_impact') {
            this.audio.playTitanStompImpact(dP, pan);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.065);
            const strikeCenter = worldPos
              .clone()
              .add(new THREE.Vector3(Math.sin(enemy.yaw) * 3.8, 0.3, Math.cos(enemy.yaw) * 3.8));
            this.spawnImpactParticles(strikeCenter, 0xd97706, 22);
            this.fireSystem.spawnBurst(strikeCenter, false, 16);
            this.spawnBossShockwave(strikeCenter, 'crusher', 9.5, 0.5, 0);
            for (const bar of this.world.destructibleBarricades) {
              if (!bar.destroyed && bar.position.distanceTo(strikeCenter) < 6.5) {
                this.damageDestructible(bar, 150);
              }
            }
            if (!this.droneMesh && strikeCenter.distanceTo(this.playerPos) < 5.6) {
              this.damagePlayer(Math.round(enemy.damage * 1.45), strikeCenter);
              this.knockbackVel.addScaledVector(awayDir, 12.0);
              this.playerVel.y = Math.max(this.playerVel.y, 4.2);
            }
          } else if (event === 'gravity_charge') {
            this.audio.playTitanGravityPulse(true, dP, pan);
            this.fireSystem.spawnBurst(worldPos.clone().add(new THREE.Vector3(0, 4.2, 0)), true, 16);
          } else if (event === 'gravity_release') {
            this.audio.playTitanGravityPulse(false, dP, pan);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.06);
            const pulseOrigin = worldPos.clone().add(new THREE.Vector3(0, 0.4, 0));
            this.spawnBossShockwave(pulseOrigin, 'gravity', 22.0, 0.72, 0);
            this.spawnImpactParticles(worldPos.clone().add(new THREE.Vector3(0, 3.8, 0)), 0xc026d3, 22);
            if (!this.droneMesh && dP < 20.0) {
              const force = THREE.MathUtils.clamp(1 - dP / 20.0, 0.25, 1.0);
              this.damagePlayer(Math.round(enemy.damage * (0.65 + force * 0.65)), worldPos);
              this.knockbackVel.addScaledVector(awayDir, 15.0 * force);
              this.playerVel.y = Math.max(this.playerVel.y, 5.2 * force);
            }
          } else if (event === 'regen_pulse') {
            this.audio.playTitanRegenSound(dP, pan);
            this.spawnImpactParticles(worldPos.clone().add(new THREE.Vector3(0, 4.2, 0)), 0xef4444, 14);
          } else if (event === 'regen_heal') {
            if (enemy.health > 0 && !enemy.huskCollapsed) {
              const healAmt = Math.round(enemy.maxHealth * 0.08);
              enemy.health = Math.min(enemy.maxHealth, enemy.health + healAmt);
              this.spawnImpactParticles(worldPos.clone().add(new THREE.Vector3(0, 4.2, 0)), 0x22c55e, 16);
              this.showRadio('BIOLOGICAL SURGE', 'THE TITANFORGED regenerated damaged bio-organic plating!');
            }
          } else if (event === 'grab_reach') {
            const reach = kind === 'tentacle_grab' ? 9.5 : 4.8;
            if (!this.droneMesh && dP <= reach) {
              this.audio.playGrabImpact(kind === 'tentacle_grab', dP, pan);
              this.damagePlayer(Math.round(enemy.damage * 0.85), worldPos);
              this.playerVel.y = Math.max(this.playerVel.y, 4.8);
              this.knockbackVel.addScaledVector(awayDir, 3.5);
            }
          } else if (event === 'grab_release') {
            const reach = kind === 'tentacle_grab' ? 10.5 : 5.4;
            if (!this.droneMesh && dP <= reach) {
              this.audio.playGrabImpact(true, dP, pan);
              this.damagePlayer(Math.round(enemy.damage * 0.75), worldPos);
              this.knockbackVel.addScaledVector(awayDir, kind === 'tentacle_grab' ? 16.0 : 13.5);
              this.playerVel.y = Math.max(this.playerVel.y, 5.8);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.052);
            }
          } else if (event === 'hollow_leap_launch') {
            this.audio.playHollowLeapSound(dP, pan);
            const dirToTarget = _vec3B.copy(targetPos).sub(worldPos).setY(0);
            const lenL = dirToTarget.length() || 1;
            dirToTarget.divideScalar(lenL);
            const leapSpeed = Math.min(18.5, Math.max(10.0, lenL * 2.1));
            enemy.leapVel.set(dirToTarget.x * leapSpeed, 0, dirToTarget.z * leapSpeed);
            enemy.leapAirTimer = 0.36;
          } else if (event === 'hollow_leap_land') {
            enemy.leapAirTimer = 0;
            this.audio.playAttackImpactSound('heavy_slam', dP, pan);
            this.spawnImpactParticles(worldPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xef4444, 14);
            if (!this.droneMesh && dP < 3.8) {
              this.damagePlayer(Math.round(enemy.damage * 1.32), worldPos);
              this.knockbackVel.addScaledVector(awayDir, 9.0);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.044);
            }
          } else if (event === 'hollow_frenzy_slash') {
            this.audio.playHollowClawScrape(dP, pan);
            if (!this.droneMesh && dP < 4.2) {
              this.damagePlayer(Math.round(enemy.damage * 0.62), worldPos);
              this.audio.playAttackImpactSound('claw_strike', dP, pan);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.028);
            }
          }
        },
        onJawSnap: () => {
          this.audio.playJawSnap(enemy.isBoss || profile.weightClass === 'large', distToCam, pan);
        },
        onMechSpark: (pos) => {
          this.fireSystem.spawnBurst(pos.clone().add(new THREE.Vector3(0, 1.4, 0)), true, 8);
        },
      });

      if (enemy.neckState) {
        const occluded = occludedWalls > 0;
        updateTitanforgedNeckAnimation(enemy.refs, enemy.neckState, {
          dt: simDt,
          time: this.elapsedSeconds,
          ownerPos: enemy.position,
          ownerYaw: enemy.yaw,
          targetPos,
          lastKnownPos: enemy.lastKnownPlayerPos,
          targetOccluded: occluded,
          aiState: enemy.state,
          hollowExposed: enemy.hollowExposed,
          bossPhase: enemy.bossPhase,
          onStrikeHit: (_kind, headWorldPos, range) => {
            if (enemy.state === 'DEAD' || enemy.health <= 0) return;
            if (!this.droneMesh && headWorldPos.distanceTo(this.playerPos) <= range) {
              this.damagePlayer(enemy.damage * 1.15, headWorldPos);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.045);
              this.audio.playEnemyRoar(4, true, 0);
            }
          },
          onNeckSpark: (sparkPos) => {
            this.fireSystem.spawnBurst(sparkPos, true, 14);
            this.audio.playArmorShatter(sparkPos.distanceTo(this.playerPos), 0);
          },
        });
      }

      const isHeavyTentacle = enemy.isBoss || profile.weightClass === 'large';
      const atkProg =
        enemy.anim.animState === 'ATTACK'
          ? enemy.anim.attackElapsed / Math.max(0.1, enemy.anim.attackDuration)
          : 0;
      updateMonsterTentacles(enemy.refs, enemy.tentacleState, {
        dt: simDt,
        time: this.elapsedSeconds,
        enemyType: enemy.type,
        aiState: enemy.state,
        moveSpeed: actualHorizMoved / Math.max(simDt, 0.001),
        turnRate: entityTurnRate,
        distToCam,
        groundY: resolvedFloorY,
        healthRatio,
        hurtTwitchTimer: enemy.hurtTwitchTimer,
        isVocalizing: enemy.vocalTimer > 0,
        targetPos,
        hollowExposed: enemy.hollowExposed,
        isScreaming: enemy.type === 'screamer' && enemy.shriekCooldown > 4.5,
        activeAttackKind: enemy.anim.animState === 'ATTACK' ? enemy.anim.attackKind : undefined,
        activeAttackProgress: atkProg,
        isFrenzied: enemy.type === 'hollow_dweller' && enemy.bossPhase >= 5,
        colliders: this.world.colliders,
        fireZones: this.world.fireHazardZones,
        onTentacleWindup: () => {
          this.audio.playTentacleWhoosh(isHeavyTentacle, distToCam, pan, occludedWalls);
        },
        onTentacleWallImpact: (impactPos) => {
          this.audio.playTentacleImpact(
            isHeavyTentacle,
            true,
            impactPos.distanceTo(this.camera.position),
            pan,
            occludedWalls
          );
          this.fireSystem.spawnBurst(impactPos, true, isHeavyTentacle ? 8 : 4);
        },
        onTentacleAttackHit: (tipPos) => {
          if (enemy.state === 'DEAD' || enemy.health <= 0) return;
          if (!this.droneMesh && tipPos.distanceTo(this.playerPos) < 2.8) {
            this.damagePlayer(Math.round(enemy.damage * 0.65), tipPos);
            this.audio.playTentacleImpact(isHeavyTentacle, false, distToCam, pan, occludedWalls);
          }
        },
      });

      if (enemy.refs.hollowDweller && enemy.hollowExposed) {
        enemy.refs.hollowDweller.rotation.y += simDt * 2.2;
        enemy.refs.hollowDweller.position.y = Math.sin(this.elapsedSeconds * 6) * 0.18;
      }
    }

    if (this.isPatientZeroMode) {
      this.pzAlliedHordeCount = alliedHordeCount;
      const crouchVis = this.isCrawling ? 8 : isPlayerCrouching ? 22 : isFlashlightOn ? 65 : 42;
      const targetVis = anyAlertOnPlayer ? 100 : Math.max(maxGuardSuspicion, !this.pzExposed ? 0 : crouchVis);
      this.pzStealthVisibility = THREE.MathUtils.damp(this.pzStealthVisibility, targetVis, 8, simDt);
      this.pzStealthState = anyAlertOnPlayer
        ? 'HUNTED'
        : this.pzStealthVisibility >= 70
          ? 'SPOTTED'
          : this.pzStealthVisibility >= 36
            ? 'CAUTIOUS'
            : 'HIDDEN';
      this.pzAmbushReady = Boolean(
        this.pzExposed &&
          nearAmbushVictim &&
          (this.pzStealthState === 'HIDDEN' || this.pzStealthState === 'CAUTIOUS' || isPlayerCrouching || this.isCrawling)
      );
    }

    // Host-authoritative smooth co-op monster synchronization broadcast (20 Hz)
    if (this.isCoopSession && this.monsterNetSync.shouldBroadcast(simDt, 20)) {
      this.monsterNetSync.broadcastSnapshots(this.exportMonsterSnapshots());
    }
  }

  private fireEnemyProjectile(enemy: EnemyEntity, target: THREE.Vector3): void {
    const start = enemy.position
      .clone()
      .add(new THREE.Vector3(0, enemy.isBoss ? 4.4 : 1.9, 0));
    const dir = target.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(start).normalize();
    const color =
      enemy.type === 'drowned_machine' || enemy.type === 'helios_unit'
        ? 0x38bdf8
        : enemy.type === 'void_walker' || enemy.type === 'origin'
          ? 0xf43f5e
          : 0xef4444;
    const mesh = new THREE.Mesh(
      this.sharedProjectileGeo,
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.scale.setScalar(enemy.isBoss ? 1.65 : 0.9);
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      velocity: dir.multiplyScalar(enemy.isBoss ? 22 : 18),
      damage: enemy.damage,
      life: 3.5,
      fromPlayer: false,
    });
  }

  private updateProjectilesAndParticles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      const stepLen = p.velocity.length() * dt;
      let remove = p.life <= 0;

      if (!remove && stepLen > 0.001) {
        _dir.copy(p.velocity).divideScalar(stepLen / dt);
        const wallHit = this.raycastWorldColliders(p.mesh.position, _dir, stepLen);
        if (wallHit) {
          this.spawnImpactParticles(wallHit.point, 0xef4444, 4);
          remove = true;
        }
      }

      if (!remove) {
        _vec3A.copy(p.mesh.position);
        p.mesh.position.addScaledVector(p.velocity, dt);
        if (!p.fromPlayer) {
          const hitDist = p.mesh.position.distanceTo(this.camera.position);
          const midDist = _vec3A.lerp(p.mesh.position, 0.5).distanceTo(this.camera.position);
          if (Math.min(hitDist, midDist) < 0.85) {
            this.damagePlayer(p.damage, p.mesh.position);
            remove = true;
          } else if (this.isPatientZeroMode) {
            for (const ally of this.enemies) {
              if (!ally.active || ally.state === 'DEAD' || ally.faction !== 'infected_ally') continue;
              const dAlly = p.mesh.position.distanceTo(ally.position.clone().setY(ally.position.y + 1.1));
              if (dAlly < 0.9) {
                ally.health -= p.damage;
                ally.hitFlashTimer = 0.14;
                if (ally.health <= 0) {
                  ally.state = 'DEAD';
                }
                remove = true;
                break;
              }
            }
          }
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.velocity.y -= (pt.isBlood ? 15.5 : 12) * dt;
      pt.mesh.position.addScaledVector(pt.velocity, dt);
      if (pt.isBlood && pt.maxLife) {
        const frac = Math.max(0.25, pt.life / pt.maxLife);
        pt.mesh.scale.setScalar(0.55 + frac * 0.65);
      }
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        const mat = pt.mesh.material as THREE.MeshBasicMaterial;
        if (typeof mat.userData.activeParticles === 'number') {
          mat.userData.activeParticles -= 1;
          if (mat.userData.activeParticles <= 0) mat.dispose();
        }
        this.particles.splice(i, 1);
      }
    }

    for (let i = 0; i < this.bloodPools.length; i++) {
      const bp = this.bloodPools[i];
      if (bp.age < 0.45) {
        bp.age = Math.min(0.45, bp.age + dt);
        const t = bp.age / 0.45;
        const ease = 1 - Math.pow(1 - t, 3);
        const s = bp.maxScale * (0.32 + 0.68 * ease);
        bp.mesh.scale.set(s, s, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      (tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (tr.life / tr.maxLife) * 0.78);
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.MeshBasicMaterial).dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.maxAge);
      const radius = 1 + t * sw.maxRadius;
      sw.mesh.scale.set(radius, radius, 1);
      sw.mat.opacity = Math.max(0, (1 - t) * 0.85);

      if (sw.kind === 'stomp' && !sw.hitChecked && !this.droneMesh && sw.damage > 0) {
        const horizDist = Math.hypot(this.playerPos.x - sw.center.x, this.playerPos.z - sw.center.z);
        const playerClearHeight = this.playerPos.y - this.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
        if (Math.abs(horizDist - radius) < 1.55 && playerClearHeight < 0.55) {
          sw.hitChecked = true;
          this.damagePlayer(sw.damage);
          const dirOut = _vec3A.copy(this.playerPos).sub(sw.center).setY(0);
          if (dirOut.lengthSq() > 0.001) dirOut.normalize();
          this.knockbackVel.addScaledVector(dirOut, 9.5);
          this.playerVel.y = Math.max(this.playerVel.y, 3.6);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.048);
        }
      }

      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer = Math.max(0, this.bossWarningTimer - dt);
      if (this.bossWarningTimer <= 0) {
        this.bossWarningText = null;
      }
    }
  }

  private updateAbilitiesAndWorld(dt: number): void {
    if (this.isPatientZeroMode) {
      if (this.pzSporeCharges < this.pzSporeMaxCharges) {
        this.pzSporeRechargeTimer -= dt;
        if (this.pzSporeRechargeTimer <= 0) {
          this.pzSporeCharges += 1;
          this.pzSporeRechargeTimer =
            this.pzSporeCharges < this.pzSporeMaxCharges ? this.pzSporeRechargeTotal : 0;
          this.pushHud(true);
        }
      }
      if (this.pzPredatorSenseTimer > 0) {
        this.pzPredatorSenseTimer = Math.max(0, this.pzPredatorSenseTimer - dt);
      }
      if (this.pzPounceCooldown > 0) {
        this.pzPounceCooldown = Math.max(0, this.pzPounceCooldown - dt);
      }
    }
    if (this.abilityCooldownRemaining > 0) {
      this.abilityCooldownRemaining = Math.max(0, this.abilityCooldownRemaining - dt);
    }
    if (this.abilityActive) {
      this.abilityActiveRemaining -= dt;
      if (this.abilityActiveRemaining <= 0) {
        this.abilityActive = false;
        this.abilityActiveRemaining = 0;
        if (this.droneMesh) {
          this.scene.remove(this.droneMesh);
          this.disposeObject3D(this.droneMesh);
          this.droneMesh = null;
        }
      }
    }

    if (this.droneMesh) {
      this.droneMesh.position.x = this.playerPos.x + Math.cos(this.elapsedSeconds * 2) * 1.8;
      this.droneMesh.position.z = this.playerPos.z + Math.sin(this.elapsedSeconds * 2) * 1.8;
      this.droneMesh.position.y = this.playerPos.y + 2.1 + Math.sin(this.elapsedSeconds * 4) * 0.15;
      this.droneZapTimer -= dt;
      if (this.droneZapTimer <= 0) {
        this.droneZapTimer = 0.95;
        for (const enemy of this.enemies) {
          if (enemy.active && enemy.state !== 'DEAD' && enemy.position.distanceTo(this.droneMesh.position) < 12) {
            this.damageEnemy(enemy, 18, 'body', enemy.position.clone().add(new THREE.Vector3(0, 1, 0)));
            break;
          }
        }
      }
    }

    if (this.turretRefs) {
      this.turretRemaining = Math.max(0, this.turretRemaining - dt);
      this.turretFireCooldown = Math.max(0, this.turretFireCooldown - dt);
      if (this.turretFlashTimer > 0) {
        this.turretFlashTimer -= dt;
        this.turretRefs.muzzleFlash.visible = this.turretFlashTimer > 0;
      }

      // Target nearest living active enemy within 19m
      let nearestEnemy: EnemyEntity | null = null;
      let nearestSq = 19 * 19;
      for (const enemy of this.enemies) {
        if (!enemy.active || enemy.state === 'DEAD' || enemy.huskCollapsed) continue;
        const dSq = enemy.position.distanceToSquared(this.turretPos);
        if (dSq < nearestSq) {
          nearestSq = dSq;
          nearestEnemy = enemy;
        }
      }

      if (nearestEnemy) {
        const dx = nearestEnemy.position.x - this.turretPos.x;
        const dz = nearestEnemy.position.z - this.turretPos.z;
        const aimYaw = Math.atan2(dx, dz);
        let diff = aimYaw - this.turretRefs.headPivot.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.turretRefs.headPivot.rotation.y += diff * Math.min(1, dt * 10);

        if (this.turretFireCooldown <= 0 && Math.abs(diff) < 0.32) {
          this.turretFireCooldown = 0.28;
          this.turretFlashTimer = 0.05;
          this.turretRefs.muzzleFlash.visible = true;
          const muzzlePos = this.turretPos.clone().add(new THREE.Vector3(0, 0.78, 0));
          const hitPt = nearestEnemy.position.clone().add(new THREE.Vector3(0, nearestEnemy.isBoss ? 2.4 : 1.25, 0));
          this.spawnTracerBeam(muzzlePos, hitPt, 0xfb923c);
          this.audio.playTurretShot();
          this.damageEnemy(nearestEnemy, 20, 'body', hitPt);
        }
      } else {
        this.turretRefs.headPivot.rotation.y += dt * 0.85;
      }

      if (this.turretRemaining <= 0) {
        this.scene.remove(this.turretRefs.root);
        this.disposeObject3D(this.turretRefs.root);
        this.turretRefs = null;
      }
    }

    if (this.healingBeaconMesh) {
      this.healingBeaconTimer = Math.max(0, this.healingBeaconTimer - dt);
      this.healingBeaconMesh.rotation.y += dt * 1.4;
      if (this.playerPos.distanceTo(this.healingBeaconPos) <= 4.6) {
        this.health = Math.min(this.maxHealth, this.health + 6.5 * dt);
        this.bodyCondition.head = Math.min(100, this.bodyCondition.head + 6 * dt);
        this.bodyCondition.torso = Math.min(100, this.bodyCondition.torso + 6 * dt);
        this.bodyCondition.arms = Math.min(100, this.bodyCondition.arms + 6 * dt);
        this.bodyCondition.legs = Math.min(100, this.bodyCondition.legs + 6 * dt);
      }
      if (this.healingBeaconTimer <= 0) {
        this.scene.remove(this.healingBeaconMesh);
        this.disposeObject3D(this.healingBeaconMesh);
        this.healingBeaconMesh = null;
      }
    }

    // Dr. Zero scripted radio intercept milestones
    if (
      !this.drZeroSentMilestones.has(1) &&
      this.elapsedSeconds > 52 &&
      this.missionId !== 'mission_01' &&
      !this.radioBanner
    ) {
      this.drZeroSentMilestones.add(1);
      const line = STORY_NPC_LINES.dr_zero[0];
      this.showRadio(line.speaker, line.text);
      this.audio.playVoiceCadence(line.pitchHz, line.timbre, 5);
    }

    if (this.pulseRingMesh) {
      this.pulseRingLife -= dt;
      const s = 1 + (0.65 - this.pulseRingLife) * 24;
      this.pulseRingMesh.scale.set(s, s, 1);
      (this.pulseRingMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.pulseRingLife / 0.65);
      if (this.pulseRingLife <= 0) {
        this.scene.remove(this.pulseRingMesh);
        this.pulseRingMesh.geometry.dispose();
        (this.pulseRingMesh.material as THREE.Material).dispose();
        this.pulseRingMesh = null;
      }
    }

    // Dynamic Doors Animation across all levels
    if (this.world.dynamicDoors) {
      for (const door of this.world.dynamicDoors) {
        if (door.opened && door.currentOffsetY < door.openOffsetY) {
          door.currentOffsetY = Math.min(door.openOffsetY, door.currentOffsetY + dt * 3.8);
          door.mesh.position.y = door.mesh.userData.baseY
            ? (door.mesh.userData.baseY as number) + door.currentOffsetY
            : 2.1 + door.currentOffsetY;
        }
      }
    }

    // Drainable Water Planes (Level 07)
    if (this.world.waterSections) {
      for (const ws of this.world.waterSections) {
        if (Math.abs(ws.state.currentY - ws.state.targetY) > 0.01) {
          ws.state.currentY = THREE.MathUtils.damp(ws.state.currentY, ws.state.targetY, 2.2, dt);
          ws.mesh.position.y = ws.state.currentY;
          if (ws.state.currentY <= 0.08) {
            ws.mesh.visible = false;
          }
        }
      }
    }

    if (this.horrorPass?.uniforms?.uTime) {
      this.horrorPass.uniforms.uTime.value = this.elapsedSeconds;
    }
    this.updateDynamicVolumetricFog(dt);

    // Animated Environmental Props (Earth rotation, holo rings, water shimmer, turbine fans, bio-veins)
    if (this.world.animatedProps) {
      for (let i = 0; i < this.world.animatedProps.length; i++) {
        const ap = this.world.animatedProps[i];
        if (ap.kind === 'spinY' && ap.object) {
          ap.object.rotation.y += ap.speed * dt;
        } else if (ap.kind === 'hoverSpin' && ap.object) {
          ap.object.rotation.y += ap.speed * dt;
          ap.object.position.y =
            (ap.baseY ?? 0) + Math.sin(this.elapsedSeconds * 1.4 + (ap.phase ?? 0)) * (ap.amplitude ?? 0.25);
        } else if (ap.kind === 'bobY' && ap.object) {
          ap.object.position.y =
            (ap.baseY ?? 0) + Math.sin(this.elapsedSeconds * ap.speed + (ap.phase ?? 0)) * (ap.amplitude ?? 0.3);
        } else if (ap.kind === 'uvScroll' && ap.texture) {
          ap.texture.offset.x = (ap.texture.offset.x + ap.speed * dt) % 1;
          ap.texture.offset.y = (ap.texture.offset.y + (ap.speed2 ?? 0) * dt) % 1;
        } else if (ap.kind === 'pulseEmissive' && ap.material) {
          ap.material.emissiveIntensity =
            1.35 + Math.sin(this.elapsedSeconds * ap.speed + (ap.phase ?? 0)) * (ap.amplitude ?? 0.55);
        }
      }
    }

    if (this.world.alienFungus) {
      this.camera.getWorldDirection(this.tmpFungusForward);
      updateAlienFungusSystem(
        this.world.alienFungus,
        dt,
        this.elapsedSeconds,
        this.playerPos,
        this.tmpFungusForward,
        this.flashlightOn && this.flashlightBattery > 0
      );
    }

    if (this.world.onUpdate) {
      this.world.onUpdate(dt, this.elapsedSeconds, this.playerPos);
    }

    // Electrified Coolant Damage in Level 07 if Drowned Machine is alive & player is in flooded water
    if (this.waterShockCooldown > 0) this.waterShockCooldown -= dt;
    if (
      this.inWater &&
      this.waterShockCooldown <= 0 &&
      this.enemies.some((e) => e.type === 'drowned_machine' && e.state !== 'DEAD')
    ) {
      this.waterShockCooldown = 2.6;
      this.damagePlayer(5);
    }

    // APC & Checkpoint Gate Door animations
    if (this.apcOpenAnim > 0 && this.apcOpenAnim < 1) {
      this.apcOpenAnim = Math.min(1, this.apcOpenAnim + dt * this.introDoorSpeed);
      const ease = 1 - Math.pow(1 - this.apcOpenAnim, 2);
      if (this.world.apcDoorLeft && this.world.apcDoorRight) {
        this.world.apcDoorLeft.rotation.y = THREE.MathUtils.lerp(0, 1.52, ease);
        this.world.apcDoorRight.rotation.y = THREE.MathUtils.lerp(0, -1.52, ease);
      } else if (this.world.apcHatchDoor) {
        this.world.apcHatchDoor.position.y = THREE.MathUtils.lerp(1.5, 4.3, ease);
      }
    }
    if (this.gateOpenAnim > 0 && this.gateOpenAnim < 1 && this.world.checkpointGateLeft && this.world.checkpointGateRight) {
      this.gateOpenAnim = Math.min(1, this.gateOpenAnim + dt * 0.9);
      this.world.checkpointGateLeft.position.x = THREE.MathUtils.lerp(-3.0, -8.5, this.gateOpenAnim);
      this.world.checkpointGateRight.position.x = THREE.MathUtils.lerp(3.0, 8.5, this.gateOpenAnim);
    }

    this.updateFluctuatingPower(dt);

    this.world.flickerLights.forEach((fl, i) => {
      if (fl.light.position.distanceToSquared(this.playerPos) > 3800) return;
      const n = Math.sin(this.elapsedSeconds * fl.speed + i * 2.1);
      fl.light.intensity = fl.base * (n > 0.85 ? 0.25 : 0.85 + 0.15 * n);
    });

    if (this.world.smokePoints) {
      const pos = this.world.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let py = pos.getY(i) - dt * 0.45;
        if (py < 0.1) py = 15;
        pos.setY(i, py);
      }
      pos.needsUpdate = true;
    }

    this.fireSystem.update(dt, this.elapsedSeconds, this.camera.position);

    if (this.world.destructibleFireEvents) {
      for (const ev of this.world.destructibleFireEvents) {
        if (ev.kind === 'falling_sign') {
          if (!ev.triggered && this.playerPos.distanceTo(ev.position) < 13.5) {
            ev.triggered = true;
            this.fireSystem.spawnBurst(ev.position, true, 20);
            this.fireSystem.spawnBurst(ev.position, false, 14);
            this.audio.playArmorShatter(ev.position.distanceTo(this.playerPos), 0);
          }
          if (ev.triggered && ev.fallProgress < 1) {
            ev.fallProgress = Math.min(1, ev.fallProgress + dt * 1.8);
            const ease = ev.fallProgress * ev.fallProgress;
            ev.mesh.position.y = THREE.MathUtils.lerp(4.35, 0.55, ease);
            ev.mesh.position.x = THREE.MathUtils.lerp(15.65, 14.9, ease);
            ev.mesh.rotation.z = ease * 1.35;
          }
        } else if (ev.kind === 'fuel_wreck') {
          if (!ev.triggered && this.playerPos.distanceTo(ev.position) < 6.2) {
            this.triggerFuelWreckExplosion(ev);
          }
        }
      }
    }

    if (this.fireHazardCooldown > 0) this.fireHazardCooldown -= dt;
    if (!this.isDead && !this.missionEnded && this.fireHazardCooldown <= 0) {
      for (let i = 0; i < this.world.fireEmitters.length; i++) {
        const em = this.world.fireEmitters[i];
        if (em.isStructural || em.position.y > 2.2) continue;
        if (this.playerPos.distanceTo(em.position) < 1.55) {
          this.fireHazardCooldown = 0.9;
          this.damagePlayer(6);
          this.showRadio('THERMAL HAZARD', 'Extreme heat — step back from open flames!');
          break;
        }
      }
    }

    if (this.world.horizonColossus) {
      this.world.horizonColossus.position.x = -55 + Math.sin(this.elapsedSeconds * 0.08) * 18;
      if (this.world.horizonColossusRefs && this.colossusTentacles) {
        updateTitanforgedNeckAnimation(this.world.horizonColossusRefs, this.colossusNeckState, {
          dt,
          time: this.elapsedSeconds,
          ownerPos: this.world.horizonColossus.position,
          ownerYaw: this.world.horizonColossus.rotation.y,
          targetPos: this.playerPos,
          lastKnownPos: this.playerPos,
          targetOccluded: false,
          aiState: 'PATROL',
          hollowExposed: false,
          bossPhase: 1,
        });
        updateMonsterTentacles(this.world.horizonColossusRefs, this.colossusTentacles, {
          dt,
          time: this.elapsedSeconds,
          enemyType: 'titanforged',
          aiState: 'PATROL',
          moveSpeed: 1.5,
          turnRate: 0,
          distToCam: 90,
        });
      }
    }

    if (this.finaleTimer > 0) {
      this.finaleTimer -= dt;
      if (this.world.distantTitan) {
        this.world.distantTitan.group.position.x += dt * 7.2;
        updateTitanforgedNeckAnimation(this.world.distantTitan, this.distantNeckState, {
          dt,
          time: this.elapsedSeconds,
          ownerPos: this.world.distantTitan.group.position,
          ownerYaw: this.world.distantTitan.group.rotation.y,
          targetPos: this.playerPos,
          lastKnownPos: this.playerPos,
          targetOccluded: false,
          aiState: 'CHASE',
          hollowExposed: false,
          bossPhase: 1,
        });
        if (this.distantTentacles) {
          updateMonsterTentacles(this.world.distantTitan, this.distantTentacles, {
            dt,
            time: this.elapsedSeconds,
            enemyType: 'titanforged',
            aiState: 'CHASE',
            moveSpeed: 7.2,
            turnRate: 0,
            distToCam: 45,
          });
        }
      }
      if (this.finaleTimer <= 0 && !this.missionEnded) {
        this.missionEnded = true;
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock();
        }
        this.completeCurrentMissionInCampaign();
        this.callbacks.onMissionComplete(
          'THE WORLD HAS ROTTEN',
          'HELIOS is transmitting into deep space. Something colossal is already moving through the ash of New Eden.',
          this.buildChapterStats()
        );
      }
    }
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 50) return;
    this.lastHudPush = now;

    const closestWorld = this.findClosestInteractable();
    const closestNpc = this.findClosestTransformableNpc();
    const useNpcPrompt =
      Boolean(closestNpc) &&
      (!closestWorld ||
        closestNpc!.position.distanceTo(this.playerPos) <=
          closestWorld.position.distanceTo(this.playerPos) + 0.35);
    const blips: MinimapBlip[] = [];
    for (const e of this.enemies) {
      if (!e.active || e.state === 'DEAD' || e.huskCollapsed) continue;
      blips.push({
        x: e.position.x,
        z: e.position.z,
        kind: e.isBoss ? 'boss' : e.faction === 'infected_ally' ? 'objective' : 'enemy',
      });
    }
    if (this.objectiveTarget) {
      blips.push({ x: this.objectiveTarget.x, z: this.objectiveTarget.z, kind: 'objective' });
    }

    const dwellerEntity = this.enemies.find((e) => e.type === 'hollow_dweller' && e.active && e.state !== 'DEAD');
    const activeBossEntity =
      dwellerEntity ??
      this.enemies.find(
        (e) =>
          e.isBoss &&
          e.active &&
          e.state !== 'DEAD' &&
          !e.huskCollapsed &&
          (e.state === 'CHASE' ||
            e.state === 'ATTACK' ||
            e.position.distanceTo(this.playerPos) < 42 ||
            e.health < e.maxHealth)
      );

    const heading = (((-this.playerYaw * 180) / Math.PI) % 360 + 360) % 360;

    let objectiveDistance: number | null = null;
    let objectiveBearingDeg: number | null = null;
    if (this.objectiveTarget) {
      const dx = this.objectiveTarget.x - this.playerPos.x;
      const dz = this.objectiveTarget.z - this.playerPos.z;
      objectiveDistance = Math.round(Math.hypot(dx, dz));
      const worldYaw = Math.atan2(-dx, -dz);
      let rel = ((worldYaw - this.playerYaw) * 180) / Math.PI;
      while (rel > 180) rel -= 360;
      while (rel < -180) rel += 360;
      objectiveBearingDeg = Math.round(-rel);
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const activeWepDef = this.getActiveWeaponDef();
    const isSniperAds = activeWepDef.id === 'sniper_rifle' && this.mouseDownRight && !this.isReloading;

    const bossLabel = activeBossEntity ? BOSS_DISPLAY_NAMES[activeBossEntity.type] : undefined;
    const bossSubtitle =
      activeBossEntity?.type === 'hollow_dweller'
        ? 'PHASE 4+ — DETACHED BIOLOGICAL CORE'
        : activeBossEntity?.type === 'titanforged' && activeBossEntity.hollowExposed
          ? 'PHASE 3 — THE HOLLOW BREACHED'
          : activeBossEntity && activeBossEntity.bossPhase >= 2
            ? `${bossLabel?.subtitle ?? 'BOSS'} · PHASE ${activeBossEntity.bossPhase}`
            : bossLabel?.subtitle ?? 'APEX BIOMECHANICAL THREAT';

    let interactScreenPos: { x: number; y: number } | null = null;
    const promptWorldPos = useNpcPrompt && closestNpc
      ? closestNpc.position.clone().add(new THREE.Vector3(0, 1.35, 0))
      : closestWorld
        ? closestWorld.position.clone().add(new THREE.Vector3(0, 0.45, 0))
        : null;
    if (promptWorldPos) {
      _vec3A.copy(promptWorldPos);
      _vec3A.project(this.camera);
      if (_vec3A.z > -1 && _vec3A.z < 1) {
        let sx = THREE.MathUtils.clamp((_vec3A.x + 1) * 0.5, 0.14, 0.86);
        let sy = THREE.MathUtils.clamp((1 - _vec3A.y) * 0.5, 0.16, 0.80);
        if (Math.abs(sx - 0.5) < 0.09 && Math.abs(sy - 0.5) < 0.08) {
          sy = Math.min(0.80, sy + 0.11);
        }
        interactScreenPos = { x: sx, y: sy };
      }
    }

    const resolvedInteractPrompt = useNpcPrompt && closestNpc
      ? `[E] INFECT ${getNpcRoleLabel(closestNpc.type)}`
      : closestWorld
        ? `[E] ${closestWorld.label}`
        : null;

    this.callbacks.onHudUpdate({
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      armor: Math.ceil(this.armor),
      maxArmor: this.maxArmor,
      stamina: Math.round(this.stamina),
      flashlightOn: this.flashlightOn,
      flashlightBattery: Math.round(this.flashlightBattery),
      activeSlot: this.activeSlot,
      weapons: [{ ...this.weaponStates[0] }, { ...this.weaponStates[1] }],
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / this.reloadDuration : 0,
      isAiming: this.mouseDownRight,
      isCrouching:
        !this.isCrawling &&
        Boolean(this.keys['ControlLeft'] || this.keys['ControlRight'] || this.keys['KeyC'] || this.touchCrouch),
      isCrawling: this.isCrawling,
      isVaulting: this.vaultTimer > 0,
      isSprinting:
        Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint) &&
        !this.isCrawling &&
        this.stamina > 5,
      abilityActive: this.abilityActive,
      abilityActiveRemaining: this.abilityActiveRemaining,
      abilityCooldownRemaining: this.abilityCooldownRemaining,
      abilityCooldownTotal: CHARACTERS[this.characterId].ability.cooldown,
      medkits: this.medkits,
      salvageCores: this.campaign.salvageCores,
      keycards: [...this.keycards],
      powerRestored: this.powerRestored,
      objectiveTitle: this.objectiveTitle,
      objectiveDetail: this.objectiveDetail,
      subObjectiveProgress: this.subObjectiveProgress,
      objectiveTarget: this.objectiveTarget,
      objectiveDistance,
      objectiveBearingDeg,
      compassHeading: Math.round(heading),
      interactPrompt: resolvedInteractPrompt,
      interactScreenPos,
      interactEducationId: useNpcPrompt ? null : closestWorld?.educationId ?? null,
      monstersFrozen: this.educationFrozen,
      radioBanner: this.radioBanner,
      operativeQuip: this.operativeQuip,
      missionBanner: this.missionBanner,
      chapterIntro: this.chapterIntro,
      secretToast: this.secretToast,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerCrit: this.hitMarkerCrit,
      isSniperAds,
      moveSpread: Math.min(1, horizSpeed / 7.5 + this.recoilOffset * 4),
      damageFlash: this.damageFlash,
      hurtDirectionDeg: this.hurtDirectionDeg,
      knockdownTimer: Number(this.knockdownTimer.toFixed(2)),
      playerWear: Number(this.playerWear.toFixed(2)),
      turretActive: Boolean(this.turretRefs),
      turretRemaining: Number(this.turretRemaining.toFixed(1)),
      pointerLocked: this.pointerLocked,
      checkpointSavedTimer: this.checkpointSavedTimer,
      boss: activeBossEntity
        ? {
            active: true,
            name: bossLabel?.name ?? activeBossEntity.type.toUpperCase(),
            subtitle: bossSubtitle,
            phase: activeBossEntity.bossPhase,
            health: activeBossEntity.health,
            maxHealth: activeBossEntity.maxHealth,
            hollowExposed: activeBossEntity.hollowExposed,
            activeWarning: this.bossWarningText,
            isEnraged: activeBossEntity.bossPhase >= 5 || (activeBossEntity.type === 'titanforged' && activeBossEntity.bossPhase >= 3),
          }
        : {
            active: false,
            name: '',
            subtitle: '',
            phase: 0,
            health: 0,
            maxHealth: 1,
            hollowExposed: false,
            activeWarning: null,
            isEnraged: false,
          },
      minimapPlayer: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.playerYaw },
      minimapBlips: blips,
      collectedLoreIds: [...this.collectedLoreIds],
      secretsFoundInLevel: this.levelSecretsFound,
      secretsTotalInLevel: this.missionDef.secretCount,
      inZeroG: this.inZeroG,
      inWater: this.inWater,
      activePuzzleId: this.activePuzzleId,
      workbenchOpen: this.workbenchOpen,
      endingChoiceOpen: this.endingChoiceOpen,
      inventory: [...this.inventory],
      enemiesDefeated: this.enemiesDefeated,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      heartbeatBpm: this.isDead ? 0 : Math.round(this.heartbeatBpm),
      heartbeatIntensity: this.isDead ? 0 : Number(this.heartbeatIntensity.toFixed(3)),
      heartbeatPulse: this.isDead ? 0 : Number(this.heartbeatPulse.toFixed(3)),
      lastHeartbeatAt: this.lastHeartbeatAt,
      heartbeatHealthStress: this.isDead ? 0 : Number(this.heartbeatHealthStress.toFixed(3)),
      heartbeatThreatStress: this.isDead ? 0 : Number(this.heartbeatThreatStress.toFixed(3)),
      nearestThreatDistance:
        this.nearestThreatDistance !== null ? Math.round(this.nearestThreatDistance * 10) / 10 : null,
      proximityThreatDetected: this.proximityThreatDetected,
      proximityThreatIntensity: Number(this.proximityThreatIntensity.toFixed(3)),
      proximityThreatCount: this.proximityThreatCount,
      suitIntegrity: (() => {
        const armorRatio = this.maxArmor > 0 ? this.armor / this.maxArmor : 1;
        const avgBody =
          (this.bodyCondition.head +
            this.bodyCondition.torso +
            this.bodyCondition.arms +
            this.bodyCondition.legs) /
          4;
        return Math.max(0, Math.min(100, Math.round(armorRatio * 40 + avgBody * 0.6)));
      })(),
      bodyCondition: {
        head: Math.round(this.bodyCondition.head),
        torso: Math.round(this.bodyCondition.torso),
        arms: Math.round(this.bodyCondition.arms),
        legs: Math.round(this.bodyCondition.legs),
      },
      radiationLevel: Number(this.radiationLevel.toFixed(3)),
      radiationMsv: Number(this.radiationMsv.toFixed(2)),
      radiationCpm: Math.round(this.radiationCpm),
      radiationSourceLabel: this.radiationSourceLabel,
      lastGeigerClickAt: this.lastGeigerClickAt,
      geigerMuted: this.geigerMuted,
      formerAlert: this.formerAlert,
      armourPieces: buildArmourHudSnapshot(this.armourState),
      armourBanner: this.armourBanner,
      bodyArmourLost: this.bodyArmourLost,
      thirdPersonView: this.thirdPersonView,
      isPatientZeroMode: this.isPatientZeroMode,
      infectedCount: this.pzInfectedCount,
      infectedQuota: this.pzInfectedQuota,
      alliedHordeCount: this.pzAlliedHordeCount,
      stealthState: this.pzStealthState,
      stealthVisibility: Math.round(this.pzStealthVisibility),
      ambushReady: this.pzAmbushReady,
      sporeCharges: this.pzSporeCharges,
      sporeMaxCharges: this.pzSporeMaxCharges,
      sporeCooldownRemaining: Number(this.pzSporeRechargeTimer.toFixed(1)),
      sporeCooldownTotal: this.pzSporeRechargeTotal,
      predatorSenseActive: this.pzPredatorSenseTimer > 0,
      biomassCores: this.campaign.pzBiomassCores ?? 0,
      mutationStage: this.pzMutationStage,
      pzChapterNumber: this.isPatientZeroMode ? getPatientZeroChapterNumber(this.missionId) : undefined,
      pzAssimilationPercent: this.isPatientZeroMode ? getChapterInfectionMetrics(getPatientZeroChapterNumber(this.missionId)).assimilationPercent : undefined,
      pzTierTitle: this.isPatientZeroMode ? getChapterInfectionMetrics(getPatientZeroChapterNumber(this.missionId)).tierTitle : undefined,
      pzTierSubtitle: this.isPatientZeroMode ? getChapterInfectionMetrics(getPatientZeroChapterNumber(this.missionId)).tierSubtitle : undefined,
      pzHudVeinAlpha: this.isPatientZeroMode ? getChapterInfectionMetrics(getPatientZeroChapterNumber(this.missionId)).hudVeinVignetteAlpha : undefined,
    });
  }

  private updateRadiationAndGeiger(dt: number): void {
    let targetMsv = 0.08 + Math.random() * 0.05;
    let strongestContrib = 0;
    let strongestLabel: string | null = null;

    // 1. Named level radiation hot zones (craters, reactors, crucibles, breaches)
    for (const rz of this.radiationZones) {
      const dist = Math.hypot(
        this.playerPos.x - rz.position.x,
        this.playerPos.z - rz.position.z
      );
      if (dist < rz.radius) {
        const norm = 1 - dist / rz.radius;
        const msv = Math.pow(norm, 1.45) * rz.peakMsv;
        targetMsv += msv;
        if (msv > strongestContrib) {
          strongestContrib = msv;
          strongestLabel = rz.label;
        }
      }
    }

    // 2. Mature / large alien fungus colonies emit localized spore radiation
    if (this.world.alienFungus && this.world.alienFungus.colonies.length > 0) {
      for (const col of this.world.alienFungus.colonies) {
        const radius = col.kind === 'mature' ? 11 : col.kind === 'large' ? 8 : 5;
        const dist = this.playerPos.distanceTo(col.position);
        if (dist < radius) {
          const peak = col.kind === 'mature' ? 48 : col.kind === 'large' ? 32 : 18;
          const msv = Math.pow(1 - dist / radius, 1.5) * peak;
          targetMsv += msv;
          if (msv > strongestContrib) {
            strongestContrib = msv;
            strongestLabel = 'FUNGAL SPORE CLUSTER';
          }
        }
      }
    }

    // 3. Irradiated heavy anomalies / bosses / mechanical cores
    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.state === 'DEAD') continue;
      const isIrradiated =
        enemy.isBoss ||
        enemy.type === 'titanforged' ||
        enemy.type === 'hollow_dweller' ||
        enemy.type === 'forgemaster' ||
        enemy.type === 'sentinel' ||
        enemy.type === 'void_walker' ||
        enemy.type === 'origin';
      if (!isIrradiated) continue;
      const radRange = enemy.isBoss ? 18 : 11;
      const dist = enemy.position.distanceTo(this.playerPos);
      if (dist < radRange) {
        const msv = Math.pow(1 - dist / radRange, 1.6) * (enemy.isBoss ? 42 : 24);
        targetMsv += msv;
        if (msv > strongestContrib) {
          strongestContrib = msv;
          strongestLabel = 'HOSTILE ISOTOPE TRACE';
        }
      }
    }

    this.radiationMsv = THREE.MathUtils.damp(this.radiationMsv, targetMsv, 5.5, dt);
    this.radiationLevel = THREE.MathUtils.clamp((this.radiationMsv - 0.15) / 110, 0, 1);
    this.radiationSourceLabel = strongestContrib >= 6 ? strongestLabel : null;

    const baseCpm = 16 + Math.pow(this.radiationLevel, 0.86) * 1880;
    const jitter = (Math.random() - 0.5) * (6 + this.radiationLevel * 45);
    this.radiationCpm = Math.max(12, baseCpm + jitter);

    // Stochastic Poisson-like Geiger click scheduler
    const clickRateHz =
      this.radiationLevel < 0.06
        ? 0.22
        : 0.4 + Math.pow(this.radiationLevel, 1.08) * 25.0;

    this.geigerClickTimer -= dt;
    if (this.geigerClickTimer <= 0) {
      const nextMean = 1 / Math.max(0.15, clickRateHz);
      // Exponential waiting time clipped so bursts feel crisp without hanging
      const expSample = -Math.log(Math.max(0.08, Math.random())) * nextMean;
      this.geigerClickTimer = THREE.MathUtils.clamp(expSample, 0.028, 3.2);

      if (this.radiationLevel > 0.06 || Math.random() < 0.45) {
        this.lastGeigerClickAt = performance.now();
        if (!this.geigerMuted) {
          this.audio.playGeigerClick(Math.max(0.08, this.radiationLevel));
        }
        if (this.radiationLevel > 0.14) {
          this.pushHud(true);
        }
      }
    }

    // Extreme radiation exposure causes gradual suit/HP chip hazard
    if (this.radiationLevel >= 0.62) {
      this.triggerQuip('hazard', 26);
    }
    if (this.radiationLevel >= 0.84) {
      this.radiationBurnTimer += dt;
      if (this.radiationBurnTimer >= 1.9) {
        this.radiationBurnTimer = 0;
        const dose = 2.2;
        this.health = Math.max(1, this.health - dose);
        this.bodyCondition.torso = Math.max(0, Math.round(this.bodyCondition.torso - 1));
        this.damageFlash = Math.max(this.damageFlash, 0.22);
      }
    } else {
      this.radiationBurnTimer = 0;
    }
  }

  private updateHeartbeat(dt: number): void {
    const hpRatio = this.health / Math.max(1, this.maxHealth);
    // Smooth two-stage health stress: gentle rise below 88% HP, sharp adrenaline escalation below 55% HP
    const mildHealthStress =
      hpRatio < 0.88 ? ((0.88 - hpRatio) / 0.88) * 0.28 : 0;
    const criticalHealthStress =
      hpRatio < 0.58 ? Math.pow((0.58 - hpRatio) / 0.58, 0.88) * 0.92 : 0;
    const hitAdrenaline = this.damageFlash > 0.04 ? Math.min(0.32, this.damageFlash * 0.42) : 0;
    const lowHealthStress = Math.min(
      1,
      Math.max(mildHealthStress + hitAdrenaline * 0.65, criticalHealthStress + hitAdrenaline * 0.35)
    );

    const CRITICAL_RADIUS = 5.0;
    const CRITICAL_RADIUS_SQ = 25.0;
    const px = this.playerPos.x;
    const py = this.playerPos.y;
    const pz = this.playerPos.z;

    let nearestDistSq: number | null = null;
    let nearestInCritical: number | null = null;
    let criticalCount = 0;
    let maxThreatStress = 0;

    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!enemy.active || enemy.state === 'DEAD' || enemy.huskCollapsed) continue;
      if (enemy.faction === 'infected_ally') continue;
      if (this.isPatientZeroMode && !this.pzExposed) continue;
      const dx = enemy.position.x - px;
      const dy = enemy.position.y - py;
      const dz = enemy.position.z - pz;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (nearestDistSq === null || distSq < nearestDistSq) {
        nearestDistSq = distSq;
      }

      const isElite =
        enemy.type === 'brute_enemy' ||
        enemy.type === 'hunter' ||
        enemy.type === 'watcher' ||
        enemy.type === 'screamer' ||
        enemy.type === 'titanforged' ||
        enemy.type === 'hollow_dweller' ||
        enemy.type === 'void_walker';

      const isAggressive = enemy.state === 'CHASE' || enemy.state === 'ATTACK';
      let radius = 14;
      let weight = 0.48;
      if (enemy.isBoss) {
        radius = 34;
        weight = 1.0;
      } else if (isElite) {
        radius = 24;
        weight = isAggressive ? 0.96 : 0.8;
      } else if (isAggressive) {
        radius = 18;
        weight = 0.82;
      }

      // Skip sqrt when outside both heartbeat radius and critical 5m detection zone
      const maxCheckSq = radius * radius;
      if (distSq >= maxCheckSq && distSq > CRITICAL_RADIUS_SQ) continue;

      const dist = Math.sqrt(distSq);
      if (distSq <= CRITICAL_RADIUS_SQ) {
        criticalCount += 1;
        if (nearestInCritical === null || dist < nearestInCritical) {
          nearestInCritical = dist;
        }
        weight = Math.max(weight, 0.95);
      }

      if (dist < radius) {
        const proximity = 1 - dist / radius;
        const stress = Math.pow(proximity, 0.78) * weight;
        if (stress > maxThreatStress) {
          maxThreatStress = stress;
        }
      }
    }

    const nearestDist = nearestDistSq !== null ? Math.sqrt(nearestDistSq) : null;
    this.nearestThreatDistance = nearestDist;

    // 5m Critical Proximity Threat State + Multi-Enemy Escalation
    const prevDetected = this.proximityThreatDetected;
    this.proximityThreatCount = criticalCount;
    this.proximityThreatDetected = criticalCount > 0;

    let targetProximity = 0;
    if (criticalCount > 0 && nearestInCritical !== null) {
      const closeness = 1.0 - Math.min(1.0, nearestInCritical / CRITICAL_RADIUS);
      const baseUrgency = 0.28 + 0.72 * Math.pow(closeness, 0.85);
      const multiBonus = criticalCount > 1 ? Math.min(0.42, (criticalCount - 1) * 0.2) : 0;
      targetProximity = Math.min(1, baseUrgency + multiBonus);
    }

    const proxSmooth = targetProximity > this.proximityThreatIntensity ? 8.5 : 3.2;
    this.proximityThreatIntensity +=
      (targetProximity - this.proximityThreatIntensity) * Math.min(1, dt * proxSmooth);
    if (!this.proximityThreatDetected && this.proximityThreatIntensity < 0.008) {
      this.proximityThreatIntensity = 0;
    }

    if (this.proximityAlertTimer > 0) {
      this.proximityAlertTimer = Math.max(0, this.proximityAlertTimer - dt);
    }
    if (this.proximityThreatDetected) {
      if (!prevDetected && this.proximityAlertTimer <= 0) {
        this.audio.playProximityThreatAlert(targetProximity, criticalCount);
        this.proximityAlertTimer = Math.max(0.58, 1.35 - targetProximity * 0.72);
        this.triggerQuip('threat_close', 20);
        this.pushHud(true);
      } else if (this.proximityAlertTimer <= 0) {
        this.audio.playProximityThreatAlert(this.proximityThreatIntensity, criticalCount);
        this.proximityAlertTimer = Math.max(0.55, 1.42 - this.proximityThreatIntensity * 0.82);
      }
    } else if (prevDetected) {
      this.pushHud(true);
    }

    const criticalHeartbeatFloor =
      criticalCount > 0 ? 0.56 + targetProximity * 0.44 : 0;
    const threatStressCombined = Math.max(maxThreatStress, criticalHeartbeatFloor);

    const healthSmooth = lowHealthStress > this.heartbeatHealthStress ? 6.0 : 2.5;
    this.heartbeatHealthStress +=
      (lowHealthStress - this.heartbeatHealthStress) * Math.min(1, dt * healthSmooth);
    const threatSmooth = threatStressCombined > this.heartbeatThreatStress ? 6.2 : 2.6;
    this.heartbeatThreatStress +=
      (threatStressCombined - this.heartbeatThreatStress) * Math.min(1, dt * threatSmooth);

    const targetIntensity = Math.min(
      1,
      Math.max(
        lowHealthStress,
        threatStressCombined,
        lowHealthStress * 0.68 + maxThreatStress * 0.56
      )
    );
    const smoothRate = targetIntensity > this.heartbeatIntensity ? 5.8 : 2.4;
    this.heartbeatIntensity += (targetIntensity - this.heartbeatIntensity) * Math.min(1, dt * smoothRate);
    const crowdBpmBonus = criticalCount > 1 ? Math.min(18, (criticalCount - 1) * 7) : 0;
    this.heartbeatBpm = 68 + this.heartbeatIntensity * 98 + crowdBpmBonus;
    this.heartbeatPulse = Math.max(0, this.heartbeatPulse - dt * 3.8);

    this.heartbeatPhase += dt * (this.heartbeatBpm / 60);
    if (this.heartbeatPhase >= 1.0) {
      this.heartbeatPhase -= Math.floor(this.heartbeatPhase);
      this.heartbeatPulse = 1.0;
      this.lastHeartbeatAt = performance.now();
      if (this.heartbeatIntensity > 0.14) {
        this.audio.playHeartbeatPulse(this.heartbeatIntensity);
        this.pushHud(true);
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.paused) {
      this.elapsedSeconds += dt;
      if (this.radioBannerTimer > 0) {
        this.radioBannerTimer -= dt;
        if (this.radioBannerTimer <= 0) this.radioBanner = null;
      }
      if (this.operativeQuipTimer > 0) {
        this.operativeQuipTimer -= dt;
        if (this.operativeQuipTimer <= 0) this.operativeQuip = null;
      }
      if (this.killStreakTimer > 0) {
        this.killStreakTimer = Math.max(0, this.killStreakTimer - dt);
        if (this.killStreakTimer <= 0) this.killStreakCount = 0;
      }
      if (this.missionBanner) {
        this.missionBanner.timer -= dt;
        if (this.missionBanner.timer <= 0) this.missionBanner = null;
      }
      if (this.chapterIntro) {
        this.chapterIntro.timer -= dt;
        if (this.chapterIntro.timer <= 0) this.chapterIntro = null;
      }
      if (this.secretToast) {
        this.secretToast.timer -= dt;
        if (this.secretToast.timer <= 0) this.secretToast = null;
      }
      if (this.formerAlert) {
        this.formerAlert.timer -= dt;
        if (this.formerAlert.timer <= 0) this.formerAlert = null;
      }
      if (this.armourBanner) {
        this.armourBanner.timer -= dt;
        if (this.armourBanner.timer <= 0) this.armourBanner = null;
      }
      if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
      if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.4);
      if (this.checkpointSavedTimer > 0) this.checkpointSavedTimer = Math.max(0, this.checkpointSavedTimer - dt);

      if (!this.isDead && !this.missionEnded && !this.educationOpenId) {
        this.updatePlayer(dt);
        this.ambientCreakTimer -= dt;
        if (this.ambientCreakTimer <= 0) {
          this.ambientCreakTimer = 10 + Math.random() * 8;
          this.audio.playAmbientCreak((Math.random() - 0.5) * 1.6);
        }
        this.horrorAmbientTimer -= dt;
        if (this.horrorAmbientTimer <= 0) {
          if (this.missionId === 'mission_03') {
            this.horrorAmbientTimer = 4.6 + Math.random() * 5.2;
            const pan = (Math.random() - 0.5) * 1.6;
            const inAtrium = Math.abs(this.playerPos.x) < 12 && this.playerPos.z < 4 && this.playerPos.z > -66;
            const nearFountain = Math.hypot(this.playerPos.x, this.playerPos.z + 50) < 18;
            const inShops = Math.abs(this.playerPos.x) >= 11 && this.playerPos.z < 18 && this.playerPos.z > -64;
            const onUpperDeck = this.playerPos.y > 3.2;
            const roll = Math.random();

            if (roll < 0.16) {
              this.audio.playMallPAAnnouncement(pan * 0.6, 18 + Math.random() * 14);
            } else if ((nearFountain && roll < 0.48) || roll < 0.34) {
              this.audio.playWaterDrip(pan, nearFountain ? 6 + Math.random() * 6 : 12 + Math.random() * 10);
            } else if ((inAtrium || onUpperDeck) && roll < 0.64) {
              this.audio.playSkylightWind(onUpperDeck ? 0.95 : 0.72, pan);
            } else if (inShops && roll < 0.78) {
              this.audio.playNeonHumBurst(pan, 7 + Math.random() * 6);
            } else if (roll < 0.88) {
              this.audio.playAmbientCreak(pan);
            } else {
              const distEvents = ['corridor_steps', 'distant_shriek', 'elec_buzz', 'machinery_hum'] as const;
              const evKind = distEvents[Math.floor(Math.random() * distEvents.length)];
              this.audio.playAmbientHorrorEvent(evKind, pan, 22 + Math.random() * 20);
            }
          } else if (this.missionId === 'mission_04') {
            this.horrorAmbientTimer = 4.8 + Math.random() * 5.6;
            const pan = (Math.random() - 0.5) * 1.7;
            const onScaffolding = this.playerPos.y > 2.6;
            const roll = Math.random();
            if (roll < 0.34) {
              this.audio.playConstructionWindGroan(pan, onScaffolding ? 0.92 : 0.65);
            } else if (roll < 0.58) {
              this.audio.playSteelBeamClang(pan, 18 + Math.random() * 22);
            } else if (roll < 0.74) {
              this.audio.playAmbientCreak(pan);
            } else {
              const siteEvents = ['elec_buzz', 'machinery_hum', 'distant_shriek', 'distant_impact'] as const;
              const evKind = siteEvents[Math.floor(Math.random() * siteEvents.length)];
              this.audio.playAmbientHorrorEvent(evKind, pan, 22 + Math.random() * 22);
            }
          } else {
            this.horrorAmbientTimer = 6.5 + Math.random() * 7.5;
            const events = [
              'distant_shriek',
              'corridor_steps',
              'metal_creak',
              'elec_buzz',
              'machinery_hum',
              'heavy_breath',
              'wind_gust',
              'distant_impact',
            ] as const;
            const evKind = events[Math.floor(Math.random() * events.length)];
            this.audio.playAmbientHorrorEvent(
              evKind,
              (Math.random() - 0.5) * 1.8,
              20 + Math.random() * 24
            );
          }
        }

        // Spatial organic audio for nearby Black & Blood-Red Alien Fungus colonies
        if (this.world.alienFungus && this.world.alienFungus.colonies.length > 0) {
          this.fungusAudioTimer -= dt;
          if (this.fungusAudioTimer <= 0) {
            this.camera.getWorldDirection(this.tmpFungusForward);
            this.tmpFungusRight.crossVectors(this.tmpFungusForward, THREE.Object3D.DEFAULT_UP).normalize();
            const near = queryClosestFungusForAudio(
              this.world.alienFungus,
              this.playerPos,
              this.tmpFungusRight,
              24
            );
            if (near) {
              const closeScale = near.kind === 'mature' ? 1.25 : near.kind === 'large' ? 1.05 : 0.85;
              const roll = Math.random();
              if (near.distance < 9.5) {
                // Intimate close-range organic sounds: wet fleshy shift, membrane creak, faint crust crack
                this.fungusAudioTimer = 2.6 + Math.random() * 3.4;
                if (roll < 0.36) {
                  this.audio.playFungusWetShift(near.pan, near.yOffset, near.distance, closeScale);
                } else if (roll < 0.68) {
                  this.audio.playFungusCreak(near.pan, near.yOffset, near.distance, closeScale);
                } else if (roll < 0.86) {
                  this.audio.playFungusCrustCrack(near.pan, near.yOffset, near.distance);
                } else if (near.isLargeOrMature) {
                  this.audio.playFungusColonyAmbience(
                    near.pan,
                    near.yOffset,
                    near.distance,
                    near.kind === 'mature'
                  );
                }
              } else {
                // Distant formations: muffled low-frequency colony ambience or faint organic creak
                this.fungusAudioTimer = 4.5 + Math.random() * 5.0;
                if (near.isLargeOrMature && roll < 0.62) {
                  this.audio.playFungusColonyAmbience(
                    near.pan,
                    near.yOffset,
                    near.distance,
                    near.kind === 'mature'
                  );
                } else {
                  this.audio.playFungusCreak(near.pan, near.yOffset, near.distance, closeScale * 0.85);
                }
              }
            } else {
              this.fungusAudioTimer = 2.5;
            }
          }
        }
      } else if (this.isDead) {
        this.deathAnimTimer = Math.min(1, this.deathAnimTimer + dt * 1.75);
        const startEye = this.playerPos.y + this.currentEyeHeight;
        const endGround = this.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y) + 0.28;
        this.camera.position.y = THREE.MathUtils.lerp(startEye, endGround, this.deathAnimTimer);
        this.camera.rotation.z = THREE.MathUtils.lerp(this.hurtRoll, 0.78, this.deathAnimTimer);
        this.camera.rotation.x = THREE.MathUtils.lerp(this.playerPitch, -0.32, this.deathAnimTimer);
      }

      this.updateFormerCorpses(dt);
      this.updateRemotePlayers(dt);
      if (this.armourFragments.length > 0) {
        updateArmourFragments(this.scene, this.armourFragments, dt, {
          groundHeightAt: (x, z, curY, maxStep) => this.groundHeightAt(x, z, curY, maxStep),
          resolveHorizontalCollision: (x, z, y, r, h) => {
            const res = this.resolveHorizontalCollision(x, z, y, r, h);
            return {
              x: res.x,
              z: res.z,
              hit: Math.abs(res.x - x) > 0.0005 || Math.abs(res.z - z) > 0.0005,
            };
          },
          onSurfaceImpact: (pos, speed) => {
            const d = pos.distanceTo(this.playerPos);
            if (d < 22) {
              const pan = THREE.MathUtils.clamp(
                ((pos.x - this.playerPos.x) * Math.cos(this.playerYaw) -
                  (pos.z - this.playerPos.z) * Math.sin(this.playerYaw)) /
                  Math.max(1, d),
                -1,
                1
              );
              this.audio.playArmorFragmentClink(speed, d, pan);
            }
            if (speed > 2.6) {
              this.spawnImpactParticles(pos, 0xfbbf24, 2);
            }
          },
        });
      }
      this.updateEnemies(dt);
      if (!(this.educationFrozen && !this.isCoopSession)) {
        this.updateProjectilesAndParticles(dt);
        this.updateAbilitiesAndWorld(dt);
      }
      this.updateObjectiveBeacons(dt);
      if (!this.isDead && !this.missionEnded && !this.educationOpenId) {
        this.updateHeartbeat(dt);
        this.updateRadiationAndGeiger(dt);
      }
      this.pushHud();
    } else if (this.activePuzzleId && !this.isDead && !this.missionEnded) {
      this.elapsedSeconds += dt;
      this.updateFluctuatingPower(dt);
    }

    if (!this.contextLost) {
      if (!this.isSoftwareGl && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private initObjectiveBeacons(): void {
    for (const b of this.beaconPool) {
      this.scene.remove(b.group);
      b.beamMat.dispose();
      b.ringMat.dispose();
      b.markerMat.dispose();
    }
    this.beaconPool = [];

    if (!this.beaconGeoBeam) {
      this.beaconGeoBeam = new THREE.CylinderGeometry(0.12, 0.32, 6.2, 12, 1, true);
      this.beaconGeoRing = new THREE.RingGeometry(0.55, 0.85, 24);
      this.beaconGeoMarker = new THREE.OctahedronGeometry(0.22, 0);
    }

    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group();
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
      });
      const markerMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        depthTest: true,
      });

      const beam = new THREE.Mesh(this.beaconGeoBeam ?? undefined, beamMat);
      beam.position.y = 3.2;
      beam.renderOrder = 2;

      const ring = new THREE.Mesh(this.beaconGeoRing ?? undefined, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.09;
      ring.renderOrder = 2;

      const marker = new THREE.Mesh(this.beaconGeoMarker ?? undefined, markerMat);
      marker.position.y = 2.0;
      marker.renderOrder = 2;

      group.add(beam, ring, marker);
      group.visible = false;
      this.scene.add(group);
      this.beaconPool.push({ group, beam, ring, marker, beamMat, ringMat, markerMat });
    }
  }

  private updateObjectiveBeacons(dt: number): void {
    if (this.beaconPool.length === 0) return;

    const desired: { x: number; y: number; z: number; color: number; scale: number }[] = [];

    // 1. Main Objective Beacon (Blue)
    if (this.objectiveTarget) {
      const gy = this.groundHeightAt(this.objectiveTarget.x, this.objectiveTarget.z);
      desired.push({
        x: this.objectiveTarget.x,
        y: gy,
        z: this.objectiveTarget.z,
        color: 0x38bdf8,
        scale: 1.0,
      });
    }

    // 2. Active Boss / Danger Beacon (Red)
    const activeBoss = this.enemies.find(
      (e) => e.isBoss && e.active && e.state !== 'DEAD' && !e.huskCollapsed
    );
    if (activeBoss) {
      desired.push({
        x: activeBoss.position.x,
        y: activeBoss.position.y,
        z: activeBoss.position.z,
        color: 0xef4444,
        scale: 1.35,
      });
    }

    // 3. Nearest Collectibles / Lore / Unscanned Educational Stations (Yellow)
    const yellowCandidates: { x: number; y: number; z: number; distSq: number }[] = [];
    for (const item of this.world.interactables) {
      if (item.consumed || !item.mesh.visible) continue;
      const isEdu = item.kind === 'educational_scan' && !item.scannedOnce;
      const isHighlight =
        isEdu || item.kind === 'secret_cache' || item.kind === 'lore' || item.kind === 'keycard';
      if (!isHighlight) continue;
      const dx = item.position.x - this.playerPos.x;
      const dz = item.position.z - this.playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 55 * 55) continue;
      yellowCandidates.push({
        x: item.position.x,
        y: Math.max(0, item.position.y - 0.5),
        z: item.position.z,
        distSq: dSq,
      });
    }
    yellowCandidates.sort((a, b) => a.distSq - b.distSq);
    for (let i = 0; i < Math.min(4, yellowCandidates.length); i++) {
      const c = yellowCandidates[i];
      desired.push({ x: c.x, y: c.y, z: c.z, color: 0xfbbf24, scale: 0.72 });
    }

    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * 3.2);
    for (let i = 0; i < this.beaconPool.length; i++) {
      const slot = this.beaconPool[i];
      const target = desired[i];
      if (!target) {
        slot.group.visible = false;
        continue;
      }

      // Occlusion check so objective beams never visually clip through solid walls
      _vec3A.set(target.x, target.y + 1.4, target.z);
      _dir.copy(_vec3A).sub(this.camera.position);
      const dist = _dir.length();
      if (dist > 1.8) {
        _dir.divideScalar(dist);
        const wallHit = this.raycastWorldColliders(this.camera.position, _dir, dist - 0.9);
        if (wallHit) {
          slot.group.visible = false;
          continue;
        }
      }

      slot.group.visible = true;
      slot.group.position.set(target.x, target.y, target.z);
      slot.group.scale.setScalar(target.scale);
      slot.beamMat.color.setHex(target.color);
      slot.ringMat.color.setHex(target.color);
      slot.markerMat.color.setHex(target.color);

      const distFade = dist < 2.2 ? THREE.MathUtils.clamp((dist - 1.0) / 1.2, 0.15, 1) : 1;
      slot.beamMat.opacity = (0.14 + pulse * 0.08) * distFade;
      slot.ringMat.opacity = (0.34 + pulse * 0.22) * distFade;
      slot.markerMat.opacity = 0.8 * distFade;

      const ringScale = 0.88 + pulse * 0.28;
      slot.ring.scale.set(ringScale, ringScale, 1);
      slot.marker.position.y = 1.9 + Math.sin(this.elapsedSeconds * 2.5 + i) * 0.22;
      slot.marker.rotation.y += dt * 1.8;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.monsterNetSync.dispose();
    this.playerNetSync.dispose();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }

    for (const b of this.beaconPool) {
      this.scene.remove(b.group);
      b.beamMat.dispose();
      b.ringMat.dispose();
      b.markerMat.dispose();
    }
    this.beaconPool = [];
    this.beaconGeoBeam?.dispose();
    this.beaconGeoRing?.dispose();
    this.beaconGeoMarker?.dispose();

    disposeArmourFragments(this.scene, this.armourFragments);
    if (this.playerBodyRig) {
      this.scene.remove(this.playerBodyRig);
      this.disposeObject3D(this.playerBodyRig);
      this.playerBodyRig = null;
    }
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.group);
      this.disposeObject3D(rp.group);
    }
    this.remotePlayers.clear();
    this.pzNpcTransformations.clear();

    if (this.turretRefs) {
      this.scene.remove(this.turretRefs.root);
      this.disposeObject3D(this.turretRefs.root);
      this.turretRefs = null;
    }
    if (this.healingBeaconMesh) {
      this.scene.remove(this.healingBeaconMesh);
      this.disposeObject3D(this.healingBeaconMesh);
      this.healingBeaconMesh = null;
    }
    for (const grp of this.storyNpcGroups) {
      this.scene.remove(grp);
      this.disposeObject3D(grp);
    }
    this.storyNpcGroups = [];

    for (const fc of this.formerCorpses) {
      this.scene.remove(fc.refs.group);
      this.disposeObject3D(fc.refs.group);
    }
    this.formerCorpses = [];

    for (const bp of this.bloodPools) {
      this.scene.remove(bp.mesh);
      bp.mat.dispose();
    }
    this.bloodPools = [];
    this.bloodPoolGeo.dispose();
    this.sharedBloodGeo.dispose();

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.mat.dispose();
    }
    this.shockwaves = [];
    this.sharedParticleGeo.dispose();
    this.sharedProjectileGeo.dispose();
    this.volumetricFog?.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
