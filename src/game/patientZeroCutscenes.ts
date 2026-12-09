import * as THREE from 'three';
import type { CutsceneDefinition } from './levelCutscenes';
import { getChapterInfectionMetrics, PATIENT_ZERO_MISSIONS } from './patientZeroData';
import { applyPostConversionAllyAppearance, attachNpcMutationRig } from './npcTransformation';
import { buildHumanNpcModel, buildPatientZeroThirdPersonModel } from './patientZeroModels';
import { ProceduralTextureSet } from './textures';
import { CutsceneTargetId } from './types';

function createChapterIntroDef(num: number): CutsceneDefinition {
  const m = PATIENT_ZERO_MISSIONS[num - 1];
  const padded = String(num).padStart(2, '0');
  const isHumanStart = num === 1;

  const introLines: Record<number, { a: string; b: string; c: string; spkA: string; spkB: string }> = {
    1: {
      spkA: 'DANIEL VANCE (HUMAN TECH)',
      a: 'Just another double shift in Sector Zero. Check the cryo pressure seals, log the new meteoric sample, go home to Mara.',
      spkB: 'LAB OVERSEER',
      b: 'Tech Vance, seal pressure inside Bay A just spiked red. Step up to the containment tube and verify the gasket.',
      c: 'Micro-fractures spiderweb across the cylinder glass. Crimson aerosol hisses directly into your sleeve...',
    },
    2: {
      spkA: 'DANIEL VANCE // SUBJECT 01',
      a: 'The human staff are barricading the cryo corridors. My heartbeat feels like a war drum—and I can smell every pulse behind these walls.',
      spkB: 'CRYO MEDIC',
      b: 'Lock the blast doors! Something tore through Bay A—wait, is that Daniel?! Stay back!',
      c: 'Crouch low in the flickering cold vapor. Strike unseen from behind before the garrison alarms lock the stairwell.',
    },
    3: {
      spkA: 'CHIEF WARDEN HALE',
      a: 'All units form a perimeter at the Biosafety Elevator! Shoot anything breathing spores on sight!',
      spkB: 'HIVE WHISPER',
      b: 'They locked you inside a cage of steel and fluorescent light. Break their formation with a Spore Burst and claim your pack.',
      c: 'Warden Hale raises his tactical carbine as your wrist spore sacs swell with violet pressure.',
    },
    4: {
      spkA: 'TRANSIT DISPATCH',
      a: 'Midnight express halted at Central Plaza. Sublevel elevator seals just blew outward—civilians, clear the concourse!',
      spkB: 'SUBJECT 01',
      b: 'Rain washes the streetlamp glare across stalled subway cars. For the first time, the city feels small and fragile.',
      c: 'Fan out into the transit shadows. Turn commuters and riot officers into the vanguard of the surface outbreak.',
    },
    5: {
      spkA: 'SECTOR 7 CURFEW SQUAD',
      a: 'Sweep the courtyard balconies with floodlights! No unauthorized movement after 2300 hours!',
      spkB: 'DANIEL VANCE',
      b: 'I used to pay rent on this street. Now the patrols hunt their own shadows while our hive spreads block by block.',
      c: 'Evade the sweeping searchlights and collapse the neighborhood garrison from behind the garden walls.',
    },
    6: {
      spkA: 'PURGE CAPTAIN KERR',
      a: 'Seal the St. Jude Bio-Ward! Incinerate every contaminated stretcher and hold the triage atrium!',
      spkB: 'SUBJECT 01',
      b: 'Inside these sterile triage wards lie dozens of trapped hosts—and Captain Kerr’s armored flamethrower detail.',
      c: 'Saturate the hospital atrium in crimson spores and turn Kerr’s biohazard team against their commander.',
    },
    7: {
      spkA: 'HIGHWAY 9 COMMAND',
      a: 'Hold the concrete Jersey barriers! Heavy armor and floodlights are online—nothing crosses Highway 9 alive!',
      spkB: 'SUBJECT 01',
      b: 'My converted pack waits in the dark behind the wrecked haulers. One howl—and the blockade breaks.',
      c: 'Flank the floodlit kill zone and overwhelm the fortified highway checkpoint.',
    },
    8: {
      spkA: 'ARCHIVIST DIRECTOR SOLIS',
      a: 'Wipe biometric file Vance-01 from the Dead Mall servers immediately! If the hive reaches the core, we lose everything!',
      spkB: 'SUBJECT 01',
      b: 'They kept my old ID badge on a cold server rack while they planned an orbital cleanse. Let them face what they created.',
      c: 'Infiltrate the holographic retail concourse and convert Solis’s data enclave.',
    },
    9: {
      spkA: 'MAJOR VEX-ARMOR',
      a: 'Smelter Foundry online! Purifiers, lock molten slag lines and roast the carrier in its tracks!',
      spkB: 'SUBJECT 01',
      b: 'Obsidian chitin hardens across my shoulders in the foundry heat. Armor melts when the swarm strikes as one.',
      c: 'Crack Major Vex’s heavy purifier squad amidst the roaring quarry smelters.',
    },
    10: {
      spkA: 'HELIOS RELAY COMMANDER',
      a: '4.18 Hz jamming dish is locked! Do not let Patient Zero hijack the orbital broadcast transponder!',
      spkB: 'HIVE CHORUS',
      b: 'Every converted voice now sings in our blood. Reach the mountain dish and broadcast the awakening to every skyline.',
      c: 'Storm the rain-lashed relay plateau and silence the HELIOS defense battalion.',
    },
    11: {
      spkA: 'COLONEL VANCE',
      a: 'Ares-IX evacuation rockets ignite in ninety seconds! Hold the launch apron against the swarm!',
      spkB: 'SUBJECT 01',
      b: 'No one escapes this rock while the hive remains divided. Tear down the launch gantries.',
      c: 'Assimilate Colonel Vance’s elite shock division across the scorching Ares-IX drop pad.',
    },
    12: {
      spkA: 'GENERAL KANE',
      a: 'This is Chamber Zero—four kilometers beneath New Eden. Activate the Spire purge charges now!',
      spkB: 'PATIENT ZERO // APEX',
      b: 'Four kilometers down, where the first meteor fragment slept... the last human council stands between us and eternity.',
      c: 'Assimilate General Kane and crown the Chamber Zero Anchor Spire in crimson sporelight.',
    },
  };

  const L = introLines[num] ?? introLines[1];
  return {
    id: `pz_${padded}_intro` as CutsceneTargetId,
    kind: 'intro',
    levelNumber: num,
    missionId: m.id,
    chapterTag: `PATIENT ZERO · CHAPTER ${padded} // INTRO`,
    title: m.title,
    subtitle: m.region,
    nextLevelTitle: `INFECT QUOTA: ${m.infectedQuota ?? 8} HOSTS`,
    nextLocation: m.primaryMonster,
    finalStatement: isHumanStart
      ? 'APPROACH THE METEOR SAMPLE POD TO BEGIN.'
      : `OBJECTIVE: INFECT ${m.infectedQuota ?? 8} HUMANS & GROW YOUR HORDE.`,
    secondaryStatement: isHumanStart
      ? 'HOLD [C] TO STEALTH · [LMB] CLAWS · [Q] SPORE BURST'
      : `THREAT PROFILE: ${m.primaryMonster}`,
    audioDrone: num === 1 || num === 2 || num === 6 || num === 8 ? 'lab' : num >= 10 ? 'signal' : 'ruins',
    totalDuration: 12.5,
    dialogue: [
      { time: 0.9, duration: 3.6, speaker: L.spkA, text: L.a, sfx: num <= 3 ? 'lab_flicker' : 'radio_squelch' },
      { time: 4.8, duration: 3.6, speaker: L.spkB, text: L.b, sfx: 'signal_pulse' },
      { time: 8.6, duration: 3.4, speaker: 'HIVE TELEMETRY', text: L.c, sfx: 'stinger' },
    ],
  };
}

function createChapterOutroDef(num: number): CutsceneDefinition {
  const m = PATIENT_ZERO_MISSIONS[num - 1];
  const padded = String(num).padStart(2, '0');
  const nextM = PATIENT_ZERO_MISSIONS[num];
  return {
    id: `pz_${padded}_outro` as CutsceneTargetId,
    kind: 'outro',
    levelNumber: num,
    missionId: m.id,
    chapterTag: `PATIENT ZERO · CHAPTER ${padded} // CONVERSION COMPLETE`,
    title: `${m.title} FALLEN`,
    subtitle: `${m.region} ASSIMILATED`,
    nextLevelTitle: nextM ? `CH ${String(num + 1).padStart(2, '0')}: ${nextM.title}` : 'FINALE: HIVE ASCENSION',
    nextLocation: nextM ? nextM.region : 'PLANETARY CONVERGENCE',
    finalStatement:
      num === 12
        ? 'CHAMBER ZERO BELONGS TO THE HIVE.'
        : 'THE PACK GROWS. THE CITY TREMBLES.',
    secondaryStatement: `ALLIED HOSTS CONVERTED · BIOMASS +2 CORES`,
    audioDrone: num >= 10 ? 'space' : 'lab',
    totalDuration: 10.5,
    dialogue: [
      {
        time: 0.8,
        duration: 3.5,
        speaker: 'SUBJECT 01 // DANIEL VANCE',
        text:
          num === 1
            ? 'The quarantine sirens fade beneath a hundred new heartbeats echoing through my skull. There is no going back.'
            : `${m.region} is silent—every defender now breathes our crimson spores.`,
        sfx: 'creak',
      },
      {
        time: 4.6,
        duration: 4.2,
        speaker: 'HIVE CHORUS',
        text:
          num === 12
            ? 'The final human council kneels. The Anchor Spire blooms skyward into orbital range.'
            : 'Chitin plates thicken along our spine. The next sector waits in the dark.',
        sfx: 'alien_shriek',
      },
    ],
  };
}

export const PZ_CUTSCENE_DEFS: Record<string, CutsceneDefinition> = (() => {
  const map: Record<string, CutsceneDefinition> = {
    pz_prologue: {
      id: 'pz_prologue',
      kind: 'prologue',
      levelNumber: 0,
      missionId: 'pz_01',
      chapterTag: 'PATIENT ZERO // HUMAN ORIGIN STORY',
      title: 'BEFORE THE END',
      subtitle: 'DANIEL VANCE · SECTOR ZERO CRYOGENICS',
      nextLevelTitle: 'CHAPTER 01: THE NORMAL LIFE',
      nextLocation: 'SECTOR ZERO LAB // PRE-BREACH WING',
      finalStatement: 'ONE BREATH CHANGED THE HUMAN RACE FOREVER.',
      secondaryStatement: 'SUBJECT DESIGNATION: PATIENT ZERO',
      audioDrone: 'lab',
      totalDuration: 15.0,
      dialogue: [
        {
          time: 1.0,
          duration: 3.8,
          speaker: 'DANIEL VANCE (HUMAN)',
          text: 'October 14th. I clocked into Sector Zero like any other Tuesday—coffee thermos in one hand, torque wrench in the other.',
          sfx: 'lab_flicker',
        },
        {
          time: 5.0,
          duration: 4.2,
          speaker: 'CONTAINMENT LOG',
          text: 'Recovered meteoric fragment from Impact Trench 9 exhibited resonant crimson crystallization at 4.18 Hz.',
          sfx: 'signal_pulse',
        },
        {
          time: 9.5,
          duration: 4.5,
          speaker: 'MEDICAL TELEMETRY',
          text: 'Vessel seal ruptured at 22:14. Spore inhalation confirmed. Subject Daniel Vance ceased being merely human.',
          sfx: 'stinger',
        },
      ],
    },
    pz_ending: {
      id: 'pz_ending',
      kind: 'ending',
      levelNumber: 12,
      missionId: 'pz_12',
      chapterTag: 'PATIENT ZERO // HIVE ASCENSION FINALE',
      title: 'HIVE ASCENSION',
      subtitle: 'EARTH REBORN IN CRIMSON SPORES',
      nextLevelTitle: 'PLANETARY HIVE COMPLETE',
      nextLocation: 'ORBITAL CORONA · NEW EDEN',
      finalStatement: 'WE WERE NEVER ALONE. WE BECAME ONE.',
      secondaryStatement: 'PATIENT ZERO CAMPAIGN COMPLETED',
      audioDrone: 'space',
      totalDuration: 16.5,
      dialogue: [
        {
          time: 1.0,
          duration: 4.0,
          speaker: 'DANIEL VANCE // THE FIRST INFECTED',
          text: 'I still remember the quiet hum of a human apartment. Now I hear seven billion pulses beating across one luminous canopy.',
          sfx: 'signal_pulse',
        },
        {
          time: 5.4,
          duration: 4.5,
          speaker: 'ORBITAL TELEMETRY',
          text: 'Crimson-violet bioluminescent veins span every continent—weaving steel ruins and living minds into a single planetary shield.',
          sfx: 'creak',
        },
        {
          time: 10.3,
          duration: 5.2,
          speaker: 'THE PLANETARY HIVE',
          text: 'When the deeper stars look down upon Earth tonight, they will not find prey. They will find us.',
          sfx: 'alien_shriek',
        },
      ],
    },
  };

  for (let i = 1; i <= 12; i++) {
    const padded = String(i).padStart(2, '0');
    const intro = createChapterIntroDef(i);
    const outro = createChapterOutroDef(i);
    map[intro.id] = intro;
    map[outro.id] = outro;
    map[`pz_${padded}`] = { ...outro, id: `pz_${padded}` as CutsceneTargetId };
  }

  return map;
})();

export interface PzCutsceneSceneHandles {
  animatedMeshes: { mesh: THREE.Object3D; rotSpeed?: THREE.Vector3; floatSpeed?: number; baseY?: number }[];
  dynamicLights: { light: THREE.Light; base: number; speed: number; pulse?: boolean }[];
  createParticles: (count: number, colorHex: number, center: THREE.Vector3, range: number) => void;
  createAtmosphericMist: (count: number, colorHex: number, center: THREE.Vector3, spread: number) => void;
  addStudioLighting: (
    keyHex: number,
    keyIntensity: number,
    skyHex: number,
    groundHex: number,
    rimHex: number,
    rimPos: [number, number, number]
  ) => void;
}

export function buildPatientZeroCutsceneScene(
  scene: THREE.Scene,
  targetId: CutsceneTargetId,
  textures: ProceduralTextureSet,
  handles: PzCutsceneSceneHandles
): void {
  const str = String(targetId);

  if (str === 'pz_prologue') {
    scene.background = new THREE.Color(0x050912);
    scene.fog = new THREE.FogExp2(0x0a101d, 0.022);
    handles.addStudioLighting(0x93c5fd, 1.85, 0x38bdf8, 0x1e0912, 0xf43f5e, [0, 4.5, -10]);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        map: textures.concreteMap,
        normalMap: textures.concreteNormal,
        roughness: 0.72,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Human technician Daniel Vance before mutation
    const daniel = buildPatientZeroThirdPersonModel(textures, 'HUMAN');
    daniel.position.set(-1.8, 0, -6.5);
    daniel.rotation.y = 0.45;
    scene.add(daniel);

    // Observing Scientist beside the glowing meteor spore vessel
    const sci = buildHumanNpcModel('human_scientist', textures);
    sci.group.position.set(2.4, 0, -8.2);
    sci.group.rotation.y = -0.6;
    scene.add(sci.group);

    // Central glowing meteor sample pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 1.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 })
    );
    ped.position.set(0, 0.55, -8.5);
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xff1e4d,
        emissiveIntensity: 2.6,
        roughness: 0.18,
      })
    );
    orb.position.set(0, 1.85, -8.5);
    scene.add(ped, orb);
    handles.animatedMeshes.push({ mesh: orb, rotSpeed: new THREE.Vector3(0.4, 0.7, 0.2), floatSpeed: 2.4 });

    const podLight = new THREE.PointLight(0xf43f5e, 7.5, 20, 1.6);
    podLight.position.set(0, 2.2, -8.0);
    scene.add(podLight);
    handles.dynamicLights.push({ light: podLight, base: 7.5, speed: 4.2, pulse: true });

    handles.createParticles(140, 0xf43f5e, new THREE.Vector3(0, 2.2, -8.5), 16);
    handles.createAtmosphericMist(16, 0x3b0764, new THREE.Vector3(0, 1.2, -8), 20);
    return;
  }

  if (str === 'pz_ending') {
    scene.background = new THREE.Color(0x040108);
    scene.fog = new THREE.FogExp2(0x13041c, 0.008);
    handles.addStudioLighting(0xf43f5e, 2.4, 0x9333ea, 0x1a040c, 0xf43f5e, [0, 8, -14]);

    // Infected luminous Earth below/ahead
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(20, 40, 32),
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0xe11d48,
        emissiveIntensity: 0.85,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    earth.position.set(0, -14, -34);
    scene.add(earth);
    handles.animatedMeshes.push({ mesh: earth, rotSpeed: new THREE.Vector3(0, 0.06, 0) });

    // Crowned Chamber Zero obsidian & crimson spire
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 3.4, 24, 6),
      new THREE.MeshStandardMaterial({
        color: 0x140812,
        emissive: 0x9f1239,
        emissiveIntensity: 0.85,
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    spire.position.set(0, 8, -15);
    scene.add(spire);

    const apex = buildPatientZeroThirdPersonModel(textures, 'APEX_HIVE');
    apex.position.set(0, 0, -9.2);
    apex.rotation.y = Math.PI;
    scene.add(apex);

    handles.createParticles(240, 0xf43f5e, new THREE.Vector3(0, 4, -18), 46);
    handles.createAtmosphericMist(22, 0x6b21a8, new THREE.Vector3(0, 2, -16), 34);
    return;
  }

  // Chapter 01..12 intro / outro diorama
  const match = str.match(/pz_(\d+)/);
  const num = match ? Math.max(1, Math.min(12, parseInt(match[1], 10))) : 1;
  const isIntro = str.includes('_intro');
  const pzMetrics = getChapterInfectionMetrics(num);
  const stage: 'HUMAN' | 'EARLY_MUTATION' | 'CARRIER' | 'APEX_HIVE' =
    num === 1 && isIntro ? 'HUMAN' : pzMetrics.mutationStage;

  scene.background = new THREE.Color(num >= 10 ? 0x06030d : num >= 6 ? 0x0a0410 : 0x07080f);
  scene.fog = new THREE.FogExp2(num >= 10 ? 0x12061c : 0x0d0914, isIntro ? 0.022 : 0.018);
  handles.addStudioLighting(
    num === 1 && isIntro ? 0x93c5fd : 0xf43f5e,
    1.9 * (num === 1 && isIntro ? 1.0 : pzMetrics.veinIntensity),
    num >= 9 ? 0x7e22ce : 0x38bdf8,
    0x1b070e,
    0xe11d48,
    [0, 5.5, -12]
  );

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({
      color: 0x171a24,
      map: num >= 4 && num <= 7 ? textures.asphaltMap : textures.concreteMap,
      normalMap: num >= 4 && num <= 7 ? textures.asphaltNormal : textures.concreteNormal,
      roughness: 0.72,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Flanking architectural columns
  const colMat = new THREE.MeshStandardMaterial({
    color: 0x222938,
    map: textures.metalPlateMap,
    normalMap: textures.metalNormal,
    metalness: 0.65,
    roughness: 0.4,
  });
  for (let i = 0; i < 4; i++) {
    [-6.5, 6.5].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), colMat);
      col.position.set(cx, 4.25, -4 - i * 6.5);
      scene.add(col);
    });
  }

  // Patient Zero protagonist figure
  const pzHero = buildPatientZeroThirdPersonModel(textures, stage);
  pzHero.position.set(isIntro ? -1.8 : 0, 0, -7.8);
  pzHero.rotation.y = isIntro ? 0.35 : 0;
  scene.add(pzHero);

  // Surrounding NPCs: frightened scientists/guards on intro, or converted infected allies on outro
  const foeType: 'human_scientist' | 'human_guard' | 'human_heavy' | 'human_commander' =
    num <= 2
      ? 'human_scientist'
      : num === 3 || num === 6 || num === 8 || num >= 10
        ? 'human_commander'
        : num >= 7
          ? 'human_heavy'
          : 'human_guard';

  const foe = buildHumanNpcModel(foeType, textures);
  foe.group.position.set(isIntro ? 2.4 : -2.6, 0, -11.5);
  foe.group.rotation.y = isIntro ? -0.45 : 0.4;
  scene.add(foe.group);

  const guard2Type = num >= 6 ? 'human_guard' : 'human_civilian';
  const guard2 = buildHumanNpcModel(guard2Type, textures);
  guard2.group.position.set(isIntro ? -3.4 : 2.8, 0, -13.2);
  guard2.group.rotation.y = isIntro ? 0.35 : -0.35;
  scene.add(guard2.group);

  // On victory outro cutscenes, display allies post-conversion with glowing crimson eyes and fungal veins
  if (!isIntro) {
    const foeRig = attachNpcMutationRig(foe);
    const guard2Rig = attachNpcMutationRig(guard2);
    applyPostConversionAllyAppearance(foe, foeRig, 1.5);
    applyPostConversionAllyAppearance(guard2, guard2Rig, 1.8);
  }

  // Glowing spore cloud / beacon node
  const beaconOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65 + pzMetrics.clawScale * 0.2, 1),
    new THREE.MeshStandardMaterial({
      color: isIntro && num === 1 ? 0x38bdf8 : 0xf43f5e,
      emissive: isIntro && num === 1 ? 0x0ea5e9 : 0xe11d48,
      emissiveIntensity: 2.1 * pzMetrics.veinIntensity,
      roughness: 0.2,
    })
  );
  beaconOrb.position.set(0, 2.3, -14.5);
  scene.add(beaconOrb);
  handles.animatedMeshes.push({ mesh: beaconOrb, rotSpeed: new THREE.Vector3(0.3, 0.5, 0.15), floatSpeed: 2.1 });

  const sporeCount = Math.round(110 + pzMetrics.assimilationPercent * 1.8);
  handles.createParticles(sporeCount, isIntro && num === 1 ? 0x38bdf8 : 0xf43f5e, new THREE.Vector3(0, 2.5, -11), 24);
  handles.createAtmosphericMist(Math.round(14 + num * 2), isIntro && num === 1 ? 0x1e293b : 0x4c0519, new THREE.Vector3(0, 1.4, -12), 26);
}
