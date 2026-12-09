export interface InfectionSubjectCase {
  id: string;
  subjectCode: string;
  name: string;
  humanRole: string;
  threatTier: 'HOST' | 'COMBATANT' | 'HEAVY' | 'COMMANDER' | 'ORIGIN';
  firstEncounterMissionId: string;
  firstEncounterLocation: string;
  sporeVector: string;
  biometricVitals: {
    baseHeartRateBpm: number;
    infectedHeartRateBpm: number;
    bodyTempCelsius: number;
    sporeSaturationPercent: number;
    neuralSyncHz: number;
    muscleDensityMult: number;
  };
  transformationPhases: {
    phase: string;
    duration: string;
    physiologicalSymptoms: string;
    neurologicalChanges: string;
  }[];
  physicalProcess: string;
  psychologicalProcess: string;
  tacticalNotes: string;
  audioLogTranscript: string;
  diagramVisual: 'technician' | 'civilian' | 'scientist' | 'guard' | 'heavy' | 'commander';
}

export const INFECTION_SUBJECT_CASES: InfectionSubjectCase[] = [
  {
    id: 'inf_daniel_vance',
    subjectCode: 'CASE FILE PZ-001',
    name: 'DANIEL VANCE (PATIENT ZERO)',
    humanRole: 'Senior Cryo-Maintenance Technician // Sector Zero',
    threatTier: 'ORIGIN',
    firstEncounterMissionId: 'pz_01',
    firstEncounterLocation: 'Sector Zero Containment Bay A',
    sporeVector: 'Direct primary aerosol inhalation upon meteoric specimen containment breach',
    biometricVitals: {
      baseHeartRateBpm: 68,
      infectedHeartRateBpm: 142,
      bodyTempCelsius: 41.8,
      sporeSaturationPercent: 100,
      neuralSyncHz: 4.18,
      muscleDensityMult: 3.4,
    },
    transformationPhases: [
      {
        phase: 'Stage I: Primary Inhalation (0 – 12 seconds)',
        duration: '12 sec',
        physiologicalSymptoms:
          'Amber-crimson spores coat respiratory alveoli; hyper-accelerated capillary vasodilation turns skin flushed violet.',
        neurologicalChanges:
          'Acoustic resonance at 4.18 Hz overrides auditory cortex; sensory disorientation and instant severance of human panic reflexes.',
      },
      {
        phase: 'Stage II: Vascular Mycelium (12 – 45 seconds)',
        duration: '33 sec',
        physiologicalSymptoms:
          'Bioluminescent fungal mycelium expands through arterial network; dorsal spinal vertebrae fuse with obsidian chitin.',
        neurologicalChanges:
          'Prefrontal cortex merges with planetary hive telemetry; perception shifts from isolated human to swarm conductor.',
      },
      {
        phase: 'Stage III: Osteochondral Mutation (45 – 90 seconds)',
        duration: '45 sec',
        physiologicalSymptoms:
          'Distal phalanges fracture and reconstruct into 14cm razor calcified talons; carpal spore ejection gland forms at wrist.',
        neurologicalChanges:
          'Individual identity dissolves into the Primordial Hive Chorus; Daniel Vance becomes the conscious apex harbinger.',
      },
    ],
    physicalProcess:
      'Subject Daniel Vance represents the primary biological incubator. Unlike secondary victims who succumb to violent necrotic degradation, Patient Zero’s cellular matrix actively synthesizes alien mycelium, forming reinforced obsidian arm carapaces, aerosol dispersal sacs, and predatory tendon springs capable of 12-meter lunge attacks.',
    psychologicalProcess:
      'The human mind did not die—it was elevated. Vance reports the sensation of "a billion minds breathing in unison." Prior memories of his sister and daily maintenance shifts remain intact, but are re-contextualized as prelude to planetary biological unification.',
    tacticalNotes:
      'Wields symbiotic bone claws, pressurized spore bursts that corrode automated defenses, and predator sense telemetry to track human pulses through solid concrete.',
    audioLogTranscript:
      '"My hands... the bone broke through the knuckles without pain. It felt like cold water after a lifetime of thirst. I can hear every guard in Sector Zero breathing. They think they are defending a gate; they are defending an empty cage."',
    diagramVisual: 'technician',
  },
  {
    id: 'inf_civilian_logistics',
    subjectCode: 'CASE FILE PZ-002',
    name: 'LOGISTICS WORKERS & RESIDENTS',
    humanRole: 'Sub-level Cargo Handlers & Habitat Civilians',
    threatTier: 'HOST',
    firstEncounterMissionId: 'pz_01',
    firstEncounterLocation: 'Sector Zero Transit Corridors & Habitation Blocks',
    sporeVector: 'Secondary airborne transmission via air filtration shafts and spore cloud exposure',
    biometricVitals: {
      baseHeartRateBpm: 72,
      infectedHeartRateBpm: 156,
      bodyTempCelsius: 39.4,
      sporeSaturationPercent: 78,
      neuralSyncHz: 8.36,
      muscleDensityMult: 1.8,
    },
    transformationPhases: [
      {
        phase: 'Stage I: Respiratory Choke (0 – 8 seconds)',
        duration: '8 sec',
        physiologicalSymptoms:
          'Spasmatic bronchial coughing, rapid corneal clouding, and erratic limb tremors.',
        neurologicalChanges:
          'Adrenal flood; flight response peaks and collapses as synaptic transmission is co-opted.',
      },
      {
        phase: 'Stage II: Seizure Convulsion (8 – 20 seconds)',
        duration: '12 sec',
        physiologicalSymptoms:
          'Violent thoracic arching, tendon contraction, and epidermal necrosis with crimson vein fissures.',
        neurologicalChanges:
          'Human fear center deactivated; involuntary vocal chords emit subharmonic resonance rasps.',
      },
      {
        phase: 'Stage III: Hive Awakening (20+ seconds)',
        duration: 'Immediate',
        physiologicalSymptoms:
          'Limb claws sprout from nail beds; posture shifts into hunched feral pursuit stance.',
        neurologicalChanges:
          'Synchronized swarm follower; responds instantly to Patient Zero’s proximity and target selections.',
      },
    ],
    physicalProcess:
      'Unarmored civilians undergo the fastest biological metamorphosis due to lack of filtration equipment. Within twenty seconds of spore latching, epidermal layers desiccate into tough leathery hide while limb flexor muscles double in explosive torque.',
    psychologicalProcess:
      'Complete erasure of mortal dread. Subjects transition from screaming panic into eerie, disciplined predatory focus, abandoning individual self-preservation to swarm designated defensive positions in packs.',
    tacticalNotes:
      'Converted civilian allies sprint at 6.2 m/s, flanking armed guards and drawing enemy gunfire away from Patient Zero.',
    audioLogTranscript:
      '"Subject 14-C ceased screaming at timestamp 03:14:02. Pupils expanded to fill the iris with deep rose luminesence. When approached, subject did not bite its former coworker—it turned toward the security corridor and snarled in cadence with Patient Zero."',
    diagramVisual: 'civilian',
  },
  {
    id: 'inf_containment_scientist',
    subjectCode: 'CASE FILE PZ-003',
    name: 'BIO-CONTAINMENT SCIENTISTS',
    humanRole: 'Sector Zero Specimen Analysts & Cryo-Virologists',
    threatTier: 'HOST',
    firstEncounterMissionId: 'pz_02',
    firstEncounterLocation: 'Biosafety Sublevels & Cryo Laboratories',
    sporeVector: 'Canister rupture aerosols penetrating Class-IV hazmat seals and respirator cartridges',
    biometricVitals: {
      baseHeartRateBpm: 65,
      infectedHeartRateBpm: 138,
      bodyTempCelsius: 40.2,
      sporeSaturationPercent: 86,
      neuralSyncHz: 6.24,
      muscleDensityMult: 2.1,
    },
    transformationPhases: [
      {
        phase: 'Stage I: Filter Saturation (0 – 10 seconds)',
        duration: '10 sec',
        physiologicalSymptoms:
          'Hazmat visor fogs with crimson condensate; epistaxis (nosebleeds) and disorientation.',
        neurologicalChanges:
          'Analytical cognitive processes loop recursively; acoustic auditory hallucinations of crystalline structures.',
      },
      {
        phase: 'Stage II: Optical Mycelium (10 – 30 seconds)',
        duration: '20 sec',
        physiologicalSymptoms:
          'Optical nerves invaded by fungal filaments; eyes emit high-intensity crimson-cyan luminesence through goggles.',
        neurologicalChanges:
          'Cognitive dissonance resolves into absolute clarity; the scientist perceives humanity as an incomplete larval form.',
      },
      {
        phase: 'Stage III: Carapace Growth (30+ seconds)',
        duration: 'Immediate',
        physiologicalSymptoms:
          'Lab coats shred as back spine nodules form; fingers elongate into needle-sharp bone scalpels.',
        neurologicalChanges:
          'Intellect retained and repurposed: operates access consoles and overrides lockdown doors for Patient Zero.',
      },
    ],
    physicalProcess:
      'Scientists display enhanced cranial nerve infection. Fungal tendrils directly wrap the optic chiasm, producing heightened nocturnal vision and the ability to detect electrical conduits and bio-signatures behind walls.',
    psychologicalProcess:
      'Unlike panicked civilians, scientists report a transcendent intellectual rapture before assimilation. Dr. Vane recorded his own infection as "the definitive solution to entropy."',
    tacticalNotes:
      'Converted scientists emit disorienting bio-acoustic shrieks that stagger human defenders, exposing flanks for claw strikes.',
    audioLogTranscript:
      '"Audio memo 402: The spores are not destroying cellular membranes—they are re-architecting them. Protein synthesis is operating at 400% efficiency. It feels... magnificent. Why did we ever try to build glass cages?"',
    diagramVisual: 'scientist',
  },
  {
    id: 'inf_perimeter_guard',
    subjectCode: 'CASE FILE PZ-004',
    name: 'TACTICAL SECURITY OFFICERS',
    humanRole: 'Vanguard Perimeter Sentinels & Gate Garrisons',
    threatTier: 'COMBATANT',
    firstEncounterMissionId: 'pz_03',
    firstEncounterLocation: 'Quarantine Checkpoints & Armory Bulkheads',
    sporeVector: 'Close-quarters claw puncture lacerations and ballistic armor seam infiltration',
    biometricVitals: {
      baseHeartRateBpm: 88,
      infectedHeartRateBpm: 168,
      bodyTempCelsius: 41.0,
      sporeSaturationPercent: 82,
      neuralSyncHz: 5.84,
      muscleDensityMult: 2.8,
    },
    transformationPhases: [
      {
        phase: 'Stage I: Armor Penetration (0 – 10 seconds)',
        duration: '10 sec',
        physiologicalSymptoms:
          'Claw puncture sites bubble with coagulated black bile; tactical HUDs malfunction from electromagnetic spore pulse.',
        neurologicalChanges:
          'Tactical discipline shatters into primal disorientation; combat radio chatter degenerates into choking gasps.',
      },
      {
        phase: 'Stage II: Muscular Hypertrophy (10 – 25 seconds)',
        duration: '15 sec',
        physiologicalSymptoms:
          'Biceps and pectoral musculature expand rapidly, rupturing ballistic vest straps; skin hardens to kevlar density.',
        neurologicalChanges:
          'Perimeter defense instinct inverted: Vanguard operatives become the primary hostiles to be neutralized.',
      },
      {
        phase: 'Stage III: Feral Combatant (25+ seconds)',
        duration: 'Immediate',
        physiologicalSymptoms:
          'Tactical rifle sling fuses with forearm bone tissue; hands become heavy bludgeoning claws.',
        neurologicalChanges:
          'Combat reflexes remain intact: utilizes cover, coordinates pincer movements, and intercepts fleeing scientists.',
      },
    ],
    physicalProcess:
      'Armed security forces possess existing physical conditioning that the infection exploits. Rapid muscle engorgement bursts tactical armor seams, while chitinous plates fuse directly onto exposed ceramic strike plates.',
    psychologicalProcess:
      'Military squad camaraderie is instantly replaced by Hive pack loyalty. Converted guards will willingly take incoming fire to shield Patient Zero or a transforming civilian.',
    tacticalNotes:
      'Highest base durability among standard hosts. Absorbs heavy bullet impact and executes lethal lunging claw combinations.',
    audioLogTranscript:
      '"Sector Gate 3 command, this is Officer Karr—we have breach in Corridor C! Target is Daniel... he isn’t using a gun, he’s... [screaming, bone snapping]... Officer Karr reporting. Gate 3 is secure. For the Hive."',
    diagramVisual: 'guard',
  },
  {
    id: 'inf_ares_heavy',
    subjectCode: 'CASE FILE PZ-005',
    name: 'ARES-IX HEAVY PURIFIERS',
    humanRole: 'Heavy Industrial Flamethrower & Exoskeleton Operators',
    threatTier: 'HEAVY',
    firstEncounterMissionId: 'pz_05',
    firstEncounterLocation: 'Heavy Smelter Catwalks & Foundry Gates',
    sporeVector: 'Pressurized ventilation breach through industrial heat-sink exchangers into powered exoskeleton cabin',
    biometricVitals: {
      baseHeartRateBpm: 92,
      infectedHeartRateBpm: 148,
      bodyTempCelsius: 43.5,
      sporeSaturationPercent: 92,
      neuralSyncHz: 3.82,
      muscleDensityMult: 4.6,
    },
    transformationPhases: [
      {
        phase: 'Stage I: Exosuit Infiltration (0 – 15 seconds)',
        duration: '15 sec',
        physiologicalSymptoms:
          'Spores enter hydraulic fluid lines, causing pneumatic actuators to spasm and lock up.',
        neurologicalChanges:
          'Operator experiences severe claustrophobia as exoskeleton telemetry is overridden by alien bio-signals.',
      },
      {
        phase: 'Stage II: Biomechanical Fusion (15 – 40 seconds)',
        duration: '25 sec',
        physiologicalSymptoms:
          'Tendons erupt through the pilot’s dermis, fusing flesh with titanium chassis struts and fuel lines.',
        neurologicalChanges:
          'Operator consciousness is subordinated beneath the cybernetic hive node; pilot feels the machine as living skin.',
      },
      {
        phase: 'Stage III: Colossus Metamorphosis (40+ seconds)',
        duration: 'Immediate',
        physiologicalSymptoms:
          'Exoskeleton shoulders sprout armored obsidian chitin thorns; hydraulic limbs strike with 40-kilonewton force.',
        neurologicalChanges:
          'Becomes a devastating frontline battering ram capable of smashing concrete barricades and clearing corridors.',
      },
    ],
    physicalProcess:
      'The most terrifying synthesis of human technology and alien biology. The Ares-IX powered suit is not discarded—it is digested and bio-mechanically rewired. Muscle tissue acts as hydraulic fluid, making the unit impervious to heat and conventional ballistics.',
    psychologicalProcess:
      'The pilot’s agony is extinguished as sensory feedback fuses directly with the suit’s reactor core. The operator perceives themselves as an unstoppable mountain of steel and living sinew.',
    tacticalNotes:
      'Immense health pool. Requires prior stagger or spore burst to weaken armor integrity before Patient Zero can latch and convert.',
    audioLogTranscript:
      '"Chassis alarm sounding. Fuel lines ruptured. The fluid isn’t leaking—it’s turning into blood. The machine is growing teeth in the ventilation intake. God help us, it’s alive."',
    diagramVisual: 'heavy',
  },
  {
    id: 'inf_sector_commander',
    subjectCode: 'CASE FILE PZ-006',
    name: 'HIGH COMMAND ENFORCERS',
    humanRole: 'Sector Overseers & Planetary Defense Wardens',
    threatTier: 'COMMANDER',
    firstEncounterMissionId: 'pz_08',
    firstEncounterLocation: 'High Command Gatehouses & Orbital Relays',
    sporeVector: 'Direct ambush assimilation by Patient Zero at the sector defense apex',
    biometricVitals: {
      baseHeartRateBpm: 75,
      infectedHeartRateBpm: 125,
      bodyTempCelsius: 42.1,
      sporeSaturationPercent: 96,
      neuralSyncHz: 2.14,
      muscleDensityMult: 3.8,
    },
    transformationPhases: [
      {
        phase: 'Stage I: Command Severance (0 – 12 seconds)',
        duration: '12 sec',
        physiologicalSymptoms:
          'Cranial spore injection through helmet seals; biometric link to planetary defense grid severed.',
        neurologicalChanges:
          'Military tactical database accessed and extracted by the Hive network; tactical authorization codes acquired.',
      },
      {
        phase: 'Stage II: Acoustic Resonance (12 – 35 seconds)',
        duration: '23 sec',
        physiologicalSymptoms:
          'Sternum splits open into an amplified subharmonic acoustic chamber emitting the Hive ascension call.',
        neurologicalChanges:
          'Commander’s strategic intellect elevated: organizes multi-sector horde migration routes toward HELIOS dishes.',
      },
      {
        phase: 'Stage III: Sovereign Assimilation (35+ seconds)',
        duration: 'Immediate',
        physiologicalSymptoms:
          'Spine elongates into a ceremonial bio-spire; shoulder pauldrons mutate into glowing spore relays.',
        neurologicalChanges:
          'Acts as an autonomous sub-node of Patient Zero, commanding dozens of transformed hosts across entire sectors.',
      },
    ],
    physicalProcess:
      'High Command subjects undergo a majestic, horrifying metamorphosis. Their bodies do not devolve into feral beasts—they stand upright as regal biomechanical heralds, crowned with chitin crests and bio-luminescent communication filaments.',
    psychologicalProcess:
      'Absolute ideological inversion. The commander views their prior career in the military as a primitive defense of planetary illness, recognizing the Crimson Plague as the true, immortal order of the cosmos.',
    tacticalNotes:
      'Assimilating a Commander grants bonus Biomass Cores (+2) and instantly demoralizes remaining human defenders in the sector.',
    audioLogTranscript:
      '"I spent twenty years locking gates to keep humanity pure. But purity is sterile. Purity is death. Look upon New Eden tonight—not a city dying in ash, but a planetary organism drawing its first true breath."',
    diagramVisual: 'commander',
  },
];

export const INFECTION_CASES_BY_ID = Object.fromEntries(
  INFECTION_SUBJECT_CASES.map((c) => [c.id, c])
);
