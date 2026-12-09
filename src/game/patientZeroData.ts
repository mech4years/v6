import { CharacterDef, MissionDef } from './types';

export type PatientZeroMutationKey = 'clawLevel' | 'sporeLevel' | 'stealthLevel' | 'hordeLevel';

export interface PatientZeroMutationDef {
  key: PatientZeroMutationKey;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  maxLevel: number;
  costs: [number, number, number];
}

export const PATIENT_ZERO_CHARACTER: CharacterDef = {
  id: 'patient_zero',
  callsign: 'PATIENT ZERO',
  classification: 'SUBJECT 01 // DANIEL VANCE',
  role: 'The First Infected',
  bio: 'An ordinary cryo-maintenance technician in Sector Zero whose arm shattered a meteoric spore vessel during a routine containment seal. Now the living origin vector of the Crimson Plague.',
  backstory:
    'Before the fall of New Eden, Daniel Vance worked double shifts to support his sister in Sector 7. Within minutes of inhaling the amber-red spore aerosol, his nervous system fused with the hive signal.',
  appearanceSummary:
    'Torn Sector Zero technician jacket over mutating obsidian chitin plates, pulsing crimson fungal veins, elongated bone-metal claws, and wrist spore sac.',
  primaryWeapon: 'pistol',
  equipmentList: [
    'Symbiotic Bone-Chitin Claws',
    'Aerosol Spore Infection Sac',
    'Shadow Stalk Camouflage Skin',
    'Hive Resonance Pheromone Node',
  ],
  stats: {
    health: 145,
    speed: 96,
    armor: 50,
    damage: 94,
    specialtyLabel: 'Viral Virulence',
    specialtyValue: 100,
  },
  ability: {
    name: 'SPORE BURST',
    description:
      'Erupts a pressurized crimson-violet spore cloud that chokes human defenders, infects clustered targets, and shorts security locks.',
    duration: 5,
    cooldown: 9,
    accentColor: '#e11d48',
  },
  voiceProfile: { pitchHz: 94, timbre: 'raspy', personalityTag: 'Patient Zero' },
  damageMult: 1.25,
  critMult: 1.5,
  damageResist: 0.12,
  isPrimaryRoster: false,
  armorColor: '#1f1318',
  trimColor: '#9f1239',
  visorColor: '#f43f5e',
};

export const PZ_MUTATION_DEFS: PatientZeroMutationDef[] = [
  {
    key: 'clawLevel',
    name: 'RAZOR CHITIN CLAWS',
    subtitle: 'MELEE LETHALITY & LUNGE',
    description: 'Increases Claw Slash damage, ambush infection buildup, and pounce reach against armored guards.',
    accentColor: '#f43f5e',
    maxLevel: 3,
    costs: [2, 4, 6],
  },
  {
    key: 'sporeLevel',
    name: 'VIRULENT SPORE SAC',
    subtitle: 'BLAST RADIUS & CHARGES',
    description: 'Expands Spore Burst radius, accelerates infection speed, and increases maximum stored spore charges.',
    accentColor: '#c084fc',
    maxLevel: 3,
    costs: [2, 4, 6],
  },
  {
    key: 'stealthLevel',
    name: 'CHAMELEON DERMIS',
    subtitle: 'SHADOW STALK & AMBUSH',
    description: 'Shrinks guard sight detection radius while crouched in stealth and speeds up silent predator movement.',
    accentColor: '#38bdf8',
    maxLevel: 3,
    costs: [2, 4, 6],
  },
  {
    key: 'hordeLevel',
    name: 'HIVE RESONANCE',
    subtitle: 'ALLIED HORDE CAP & BIOMASS',
    description: 'Increases the maximum active converted Infected Allies fighting beside you and boosts biomass healing per infection.',
    accentColor: '#34d399',
    maxLevel: 3,
    costs: [2, 4, 6],
  },
];

export const PATIENT_ZERO_MISSIONS: MissionDef[] = [
  {
    number: 1,
    id: 'pz_01',
    title: 'THE NORMAL LIFE',
    region: 'SECTOR ZERO LAB // PRE-BREACH WING',
    factionFocus: 'PATIENT ZERO // ORIGIN',
    summary:
      'Begin your shift as ordinary lab technician Daniel Vance. Inspect the unstable meteoric specimen in Bay A, suffer first exposure, and infect the locked quarantine wing staff.',
    playable: true,
    levelThreatMult: 0.85,
    primaryMonster: 'QUARANTINE LAB STAFF',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 6,
  },
  {
    number: 2,
    id: 'pz_02',
    title: 'FIRST HUNGER',
    region: 'SUBLEVEL CRYO CORRIDORS',
    factionFocus: 'PATIENT ZERO // STALKER',
    summary:
      'Stalk fleeing researchers and night-shift medics through flickering cryo corridors. Use crouched Stealth Ambush strikes before security seals the blast bulkheads.',
    playable: true,
    levelThreatMult: 0.96,
    primaryMonster: 'CRYO SCIENTISTS & NIGHT SECURITY',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 8,
  },
  {
    number: 3,
    id: 'pz_03',
    title: 'CONTAINMENT BREACH',
    region: 'BIOSAFETY ELEVATOR BAY',
    factionFocus: 'PATIENT ZERO // BREACH',
    summary:
      'Shatter internal quarantine checkpoints with Spore Bursts, convert Warden Hale’s garrison into your first pack, and force open the surface elevator shaft.',
    playable: true,
    isBossMission: true,
    bossName: 'CHIEF WARDEN HALE',
    levelThreatMult: 1.08,
    primaryMonster: 'CHIEF WARDEN HALE & SECURITY',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 9,
  },
  {
    number: 4,
    id: 'pz_04',
    title: 'SILENT STREETS',
    region: 'COMMUTER TRANSIT PLAZA',
    factionFocus: 'PATIENT ZERO // OUTBREAK',
    summary:
      'Emerge into rain-slick subway plazas at midnight. Hunt panicked commuters and transit guards across stalled railcars before evacuation shuttles depart.',
    playable: true,
    levelThreatMult: 1.18,
    primaryMonster: 'TRANSIT POLICE & CIVILIANS',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 11,
  },
  {
    number: 5,
    id: 'pz_05',
    title: 'APARTMENT BLACKOUT',
    region: 'SECTOR 7 RESIDENTIAL BLOCKS',
    factionFocus: 'PATIENT ZERO // AMBUSH',
    summary:
      'Return to the darkened luxury estates and residential blocks where curfew squads sweep with floodlights. Turn the neighborhood patrols into a hunting pack.',
    playable: true,
    levelThreatMult: 1.28,
    primaryMonster: 'CURFEW PATROLS & RESIDENTS',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 12,
  },
  {
    number: 6,
    id: 'pz_06',
    title: 'HOSPITAL OVERRUN',
    region: 'ST. JUDE BIO-WARD',
    factionFocus: 'PATIENT ZERO // CONTAGION',
    summary:
      'Infiltrate the emergency quarantine hospital, saturate triage halls with Spore Bursts, and assimilate Purge Captain Kerr’s biohazard team.',
    playable: true,
    isBossMission: true,
    bossName: 'PURGE CAPTAIN KERR',
    levelThreatMult: 1.4,
    primaryMonster: 'PURGE CAPTAIN KERR & MED-GUARD',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 12,
  },
  {
    number: 7,
    id: 'pz_07',
    title: 'THE CHECKPOINT FALLS',
    region: 'HIGHWAY 9 BARRICADE',
    factionFocus: 'PATIENT ZERO // SWARM',
    summary:
      'Assault a fortified military blockade with floodlit kill zones and barricades. Flank through shadows and unleash your converted horde on the defenders.',
    playable: true,
    levelThreatMult: 1.52,
    primaryMonster: 'VANGUARD BLOCKADE SQUADS',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 14,
  },
  {
    number: 8,
    id: 'pz_08',
    title: 'THE ARCHIVIST VAULT',
    region: 'DEAD MALL SERVER CONCOURSE',
    factionFocus: 'PATIENT ZERO // CORRUPTION',
    summary:
      'Breach the Archivist data concourse beneath shattered escalators and infect the research enclave before they purge biometric records of Patient Zero.',
    playable: true,
    isBossMission: true,
    bossName: 'ARCHIVIST DIRECTOR SOLIS',
    levelThreatMult: 1.64,
    primaryMonster: 'ARCHIVIST DIRECTOR SOLIS',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 14,
  },
  {
    number: 9,
    id: 'pz_09',
    title: 'IRON QUARRY PURGE',
    region: 'INDUSTRIAL REFINERY & SMELTER',
    factionFocus: 'PATIENT ZERO // APEX',
    summary:
      'Overpower armored Vanguard purifiers inside molten foundry lines. Use high-ground ambush pounces and spore clouds to crack Major Vex’s heavy shock armor.',
    playable: true,
    isBossMission: true,
    bossName: 'MAJOR VEX-ARMOR',
    levelThreatMult: 1.76,
    primaryMonster: 'MAJOR VEX-ARMOR & PURIFIERS',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 15,
  },
  {
    number: 10,
    id: 'pz_10',
    title: 'SILENCING THE DISH',
    region: 'HELIOS UPLINK ARRAY',
    factionFocus: 'PATIENT ZERO // SIGNAL',
    summary:
      'Climb the storm-swept mountain relay bunker, infect the orbital communications battalion, and hijack the 4.18 Hz dish to broadcast the hive pulse worldwide.',
    playable: true,
    isBossMission: true,
    bossName: 'SIGNAL COMMANDER',
    levelThreatMult: 1.88,
    primaryMonster: 'SIGNAL COMMANDER & HELIOS GARRISON',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 15,
  },
  {
    number: 11,
    id: 'pz_11',
    title: 'VANGUARD LAST STAND',
    region: 'ORBITAL DROP PAD ARES-IX',
    factionFocus: 'PATIENT ZERO // CONQUEST',
    summary:
      'Tear through Colonel Vance’s last fortified launch apron before emergency evacuation rockets lift off, turning elite shock troopers into apex brood.',
    playable: true,
    isBossMission: true,
    bossName: 'COLONEL VANCE',
    levelThreatMult: 2.02,
    primaryMonster: 'COLONEL VANCE & ELITE VANGUARD',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 16,
  },
  {
    number: 12,
    id: 'pz_12',
    title: 'HIVE ASCENSION',
    region: 'CHAMBER ZERO ANCHOR SPIRE',
    factionFocus: 'PATIENT ZERO // ASCENSION',
    summary:
      'Descend to the subterranean origin spire where it all began. Assimilate General Kane’s final command council and link every infected mind into the Planetary Hive.',
    playable: true,
    isBossMission: true,
    bossName: 'GENERAL KANE',
    levelThreatMult: 2.2,
    primaryMonster: 'GENERAL KANE & AEGIS COUNCIL',
    secretCount: 1,
    docCount: 2,
    campaignMode: 'patient_zero',
    infectedQuota: 18,
  },
];

export function isPatientZeroMissionId(missionId: string): boolean {
  return missionId.startsWith('pz_');
}

export function getPatientZeroMissionDef(missionId: string): MissionDef | undefined {
  return PATIENT_ZERO_MISSIONS.find((m) => m.id === missionId);
}

export function getPatientZeroChapterNumber(missionId: string): number {
  const m = getPatientZeroMissionDef(missionId);
  return m ? m.number : 1;
}

export interface ChapterInfectionMetrics {
  chapter: number;
  tierNumber: number;
  tierTitle: string;
  tierSubtitle: string;
  assimilationPercent: number;
  clawScale: number;
  veinIntensity: number;
  chitinCoverage: number;
  hordeCapBase: number;
  sporeRadiusBase: number;
  passiveBiomassRegen: number;
  hudVeinVignetteAlpha: number;
  mutationStage: 'HUMAN' | 'EARLY_MUTATION' | 'CARRIER' | 'APEX_HIVE';
}

export function getChapterInfectionMetrics(chapterNumber: number): ChapterInfectionMetrics {
  const ch = Math.max(1, Math.min(12, chapterNumber));
  const t = (ch - 1) / 11;

  let tierNumber = 1;
  let tierTitle = 'INCUBATION & BREACH';
  let tierSubtitle = 'Cellular uptake of primordial meteor spores in Bay A';
  let mutationStage: 'HUMAN' | 'EARLY_MUTATION' | 'CARRIER' | 'APEX_HIVE' = 'EARLY_MUTATION';

  if (ch === 1) {
    mutationStage = 'HUMAN';
    tierNumber = 1;
    tierTitle = 'INCUBATION & BREACH';
    tierSubtitle = 'Initial exposure in Sector Zero Bay A';
  } else if (ch <= 3) {
    mutationStage = 'EARLY_MUTATION';
    tierNumber = 2;
    tierTitle = 'VASCULAR MYCELIUM';
    tierSubtitle = 'Rapid arterial spread & early bone elongation';
  } else if (ch <= 6) {
    mutationStage = 'EARLY_MUTATION';
    tierNumber = 3;
    tierTitle = 'CHITIN METAMORPHOSIS';
    tierSubtitle = 'Hardened obsidian dermal plating & spore sac growth';
  } else if (ch <= 9) {
    mutationStage = 'CARRIER';
    tierNumber = 4;
    tierTitle = 'APEX PREDATOR VECTOR';
    tierSubtitle = 'Predatory tendon recoil & pack pheromone broadcast';
  } else if (ch <= 11) {
    mutationStage = 'CARRIER';
    tierNumber = 5;
    tierTitle = 'PLANETARY HARBINGER';
    tierSubtitle = 'Acoustic resonance across defense networks';
  } else {
    mutationStage = 'APEX_HIVE';
    tierNumber = 6;
    tierTitle = 'PRIMORDIAL HIVE SOVEREIGN';
    tierSubtitle = 'Full assimilation of Chamber Zero & planetary link';
  }

  const assimilationPercent = Math.round(8 + t * 92);
  const clawScale = Number((0.35 + t * 0.95).toFixed(3));
  const veinIntensity = Number((0.28 + t * 0.92).toFixed(3));
  const chitinCoverage = Number((0.15 + t * 0.85).toFixed(3));
  const hordeCapBase = 4 + Math.floor((ch - 1) / 2);
  const sporeRadiusBase = Number((6.4 + t * 4.2).toFixed(2));
  const passiveBiomassRegen = Number((t * 1.5).toFixed(2));
  const hudVeinVignetteAlpha = Number((0.08 + t * 0.45).toFixed(3));

  return {
    chapter: ch,
    tierNumber,
    tierTitle,
    tierSubtitle,
    assimilationPercent,
    clawScale,
    veinIntensity,
    chitinCoverage,
    hordeCapBase,
    sporeRadiusBase,
    passiveBiomassRegen,
    hudVeinVignetteAlpha,
    mutationStage,
  };
}
