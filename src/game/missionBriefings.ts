import { CHARACTERS } from './data';
import { isPatientZeroMissionId } from './patientZeroData';
import { CharacterId, MissionDef } from './types';

export interface MissionBriefingScript {
  missionId: string;
  speaker: string;
  channelTag: string;
  voiceoverText: string;
  isPatientZero: boolean;
  pitch: number;
  rate: number;
}

const VANGUARD_BRIEFINGS: Record<string, { speaker: string; channelTag: string; text: string }> = {
  mission_01: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 01 // FALLEN CITY',
    text: 'Containment across the commercial district has collapsed. Sweep the burning boulevard, secure the HELIOS access key, and stay clear of the Scrapper.',
  },
  mission_02: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 02 // SILENT ESTATES',
    text: 'Emergency power across the residential ridge is offline. Restore the grid relays inside the darkened villas and watch the shadows for Crawlers.',
  },
  mission_03: {
    speaker: 'ARCHIVIST RELAY // ECHO-3',
    channelTag: 'ENC-CHANNEL 03 // DEAD MALL',
    text: 'Three uncorrupted research drives remain inside the ruined concourse. Move silently beneath the emergency lights—the Watcher tracks every beam.',
  },
  mission_04: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 04 // SKYLINE RIG',
    text: 'The unfinished towers are crawling with predators. Cross the crane gantries, salvage the military comms link, and do not let the Hunter flank you.',
  },
  mission_05: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 05 // SUB-METRO',
    text: 'Air scrubbers in the sunken metro have failed. Descend past the smelting crucible and bring down the Forgemaster before the tunnel collapses.',
  },
  mission_06: {
    speaker: 'VALKYRIE INTEL // CRYPT-6',
    channelTag: 'ENC-CHANNEL 06 // CRYO LABS',
    text: 'You are entering Sector Zero’s forgotten cryo wing. Expect rogue security mechs—neutralize the Sentinel and extract the origin telemetry.',
  },
  mission_07: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 07 // IRON GRAVEYARD',
    text: 'Half the proving grounds lie beneath toxic floodwater. Purge the drainage pumps and destroy the Drowned Machine lurking in the hull wrecks.',
  },
  mission_08: {
    speaker: 'ARCHIVIST RELAY // CRATER LINK',
    channelTag: 'ENC-CHANNEL 08 // GROUND ZERO',
    text: 'Ash storms are masking metallic root growths across the impact crater. Sever the root network and put the Guardian down.',
  },
  mission_09: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 09 // TITAN ARENA',
    text: 'Seismic sensors just redlined across Ares-Nine. Brace for colossal impact—the Titanforged siege construct is awake.',
  },
  mission_10: {
    speaker: 'VANGUARD COMMAND // DISPATCH',
    channelTag: 'ENC-CHANNEL 10 // FINAL SIGNAL',
    text: 'The storm-lashed uplink dish is broadcasting infection harmonics globally. Storm the bunker and silence the HELIOS Defence Unit.',
  },
  mission_11: {
    speaker: 'ORBITAL TELEMETRY // AETHER',
    channelTag: 'ENC-CHANNEL 11 // ZERO-G',
    text: 'Hull breaches detected across Orbital Ring B. Watch your propellant in low gravity, restore station power, and evade the Void Walker.',
  },
  mission_12: {
    speaker: 'LAST DEFENCE // ALL CHANNELS',
    channelTag: 'ENC-CHANNEL 12 // CHAMBER ZERO',
    text: 'You have reached the metallic heart beneath Earth’s crust. Confront the Origin and decide what remains of humanity at the master spire.',
  },
  mission_titanforged: {
    speaker: 'CRUCIBLE ARENA // OVERSEER',
    channelTag: 'BONUS PROTOCOL // CRUCIBLE',
    text: 'Heavy armor warnings across all quadrants. Survive the crucible onslaught and dismantle the Titanforged Colossus.',
  },
};

const PATIENT_ZERO_BRIEFINGS: Record<string, { speaker: string; channelTag: string; text: string }> = {
  pz_01: {
    speaker: 'SECTOR ZERO // SHIFT LOG 01',
    channelTag: 'CRYO WING // BAY A',
    text: 'Just another late shift in Sector Zero. Check the unstable meteoric cylinder in Bay A—something inside the glass is humming.',
  },
  pz_02: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'CELLULAR UPTAKE // CH.02',
    text: 'Every heartbeat behind these cryo walls rings in your blood. Crouch in the dark, ambush the fleeing staff, and wake your first pack.',
  },
  pz_03: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'ELEVATOR BAY // CH.03',
    text: 'Warden Hale sealed the surface shaft. Saturate the checkpoint with spore bursts, turn his garrison, and tear open the way above.',
  },
  pz_04: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'TRANSIT PLAZA // CH.04',
    text: 'Midnight rain covers the commuter plaza. Stalk the panicked platforms and infect the crowd before the evacuation shuttles launch.',
  },
  pz_05: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'SECTOR 7 // CH.05',
    text: 'Floodlights sweep the darkened estates. Slip past the curfew patrols, turn the hunter into the hunted, and claim the block.',
  },
  pz_06: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'ST. JUDE BIO-WARD // CH.06',
    text: 'Biohazard sirens echo down every triage corridor. Flood the ward with spores and break Captain Kerr’s containment team.',
  },
  pz_07: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'HIGHWAY 9 // CH.07',
    text: 'Vanguard floodlights guard the highway barricade. Flank through the shadows and let your growing horde shatter the line.',
  },
  pz_08: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'ARCHIVIST VAULT // CH.08',
    text: 'Director Solis is trying to purge your genetic record. Breach the ruined server concourse and silence the vault forever.',
  },
  pz_09: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'IRON QUARRY // CH.09',
    text: 'Molten steel illuminates heavy Vanguard purifiers below. Leap from high gantries and crack Major Vex’s shock armor.',
  },
  pz_10: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'HELIOS ARRAY // CH.10',
    text: 'Lightning splits the mountain relay tower. Infect the garrison and seize the parabolic dish to broadcast our pulse worldwide.',
  },
  pz_11: {
    speaker: 'HIVE SYNAPSE // SUBJECT 01',
    channelTag: 'ARES-IX PAD // CH.11',
    text: 'Colonel Vance prepares humanity’s final orbital escape. Overrun the launch apron and claim his elite troopers for the swarm.',
  },
  pz_12: {
    speaker: 'THE PLANETARY HIVE // ASCENSION',
    channelTag: 'CHAMBER ZERO // CH.12',
    text: 'The anchor spire pulses beneath the crust. Assimilate General Kane’s final council and unite every living nerve on Earth.',
  },
};

export function getMissionBriefingScript(
  mission: MissionDef,
  characterId: CharacterId
): MissionBriefingScript {
  const isPz = isPatientZeroMissionId(mission.id) || characterId === 'patient_zero';

  if (isPz) {
    const entry = PATIENT_ZERO_BRIEFINGS[mission.id];
    const text =
      entry?.text ??
      `Infiltrate ${mission.region.toLowerCase()} and assimilate ${mission.infectedQuota ?? 8} human hosts into the Crimson Hive.`;
    return {
      missionId: mission.id,
      speaker: entry?.speaker ?? 'HIVE SYNAPSE // SUBJECT 01',
      channelTag: entry?.channelTag ?? `${mission.region}`,
      voiceoverText: text,
      isPatientZero: true,
      pitch: mission.id === 'pz_01' ? 0.94 : 0.72,
      rate: mission.id === 'pz_01' ? 0.96 : 0.88,
    };
  }

  const charDef = CHARACTERS[characterId];
  const entry = VANGUARD_BRIEFINGS[mission.id];
  const text =
    entry?.text ??
    `${charDef.callsign}, deploy into ${mission.region.toLowerCase()}. Expect ${mission.primaryMonster.toLowerCase()} activity.`;

  return {
    missionId: mission.id,
    speaker: entry?.speaker ?? `VANGUARD COMMAND // ${charDef.callsign}`,
    channelTag: entry?.channelTag ?? `SECTOR ${String(mission.number).padStart(2, '0')} // ${mission.region}`,
    voiceoverText: text,
    isPatientZero: false,
    pitch: 0.84,
    rate: 0.94,
  };
}
