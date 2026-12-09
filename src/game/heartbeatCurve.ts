/**
 * Shared lub-dub cardiac pulse envelope locked to FirstPersonGameEngine timestamps
 * and WebAudioEngine.playHeartbeatPulse (lub at +0ms, dub at +145ms).
 */
export function computeLubDubPulse(
  nowMs: number,
  lastHeartbeatAtMs: number,
  heartbeatBpm: number,
  heartbeatIntensity: number
): number {
  if (heartbeatIntensity <= 0.04) return 0;

  const beatPeriodMs = 60000 / Math.max(55, heartbeatBpm || 70);
  // Fall back to deterministic modulo phase if no beat timestamp yet
  const elapsedMs =
    lastHeartbeatAtMs > 0
      ? Math.max(0, (nowMs - lastHeartbeatAtMs) % beatPeriodMs)
      : nowMs % beatPeriodMs;

  // Primary "lub" peak centered near 35ms (matches 0..120ms audio envelope)
  const lub = Math.exp(-Math.pow((elapsedMs - 34) / 38, 2));
  // Secondary "dub" peak centered near 172ms (matches +145ms audio onset)
  const dub = 0.72 * Math.exp(-Math.pow((elapsedMs - 172) / 42, 2));

  const raw = Math.min(1, Math.max(lub, dub));
  return raw * Math.min(1, 0.25 + heartbeatIntensity * 0.85);
}

/**
 * Generates an authentic P-QRS-T cardiac waveform sample in [-0.35, 1.0]
 * given normalized beat phase in [0, 1), stress intensity in [0, 1], and flatline flag.
 */
export function sampleEcgWaveform(
  phase01: number,
  intensity: number,
  isFlatline: boolean,
  timeSec = 0,
  includeTremor = true
): number {
  if (isFlatline) return 0;

  const p = ((phase01 % 1) + 1) % 1;
  // Offset so phase 0.0 sits squarely on the R-peak trigger
  const u = (p + 0.14) % 1;

  // Atrial P-wave
  const pWave = 0.14 * Math.exp(-Math.pow((u - 0.055) / 0.024, 2));
  // Septal Q-dip
  const qDip = -0.17 * Math.exp(-Math.pow((u - 0.118) / 0.011, 2));
  // Ventricular R-spike (sharp primary peak at u = 0.14 => phase = 0.0)
  const rSpike = 1.0 * Math.exp(-Math.pow((u - 0.14) / 0.0095, 2));
  // S-dip
  const sDip = -0.29 * Math.exp(-Math.pow((u - 0.165) / 0.012, 2));
  // Ventricular repolarization T-wave (aligns near secondary dub onset)
  const tWave = 0.25 * Math.exp(-Math.pow((u - 0.285) / 0.04, 2));

  const amplitudeGain = 0.78 + Math.min(1, Math.max(0, intensity)) * 0.24;
  let signal = (pWave + qDip + rSpike + sDip + tWave) * amplitudeGain;

  // Subtle sympathetic somatic tremor under elevated/critical stress
  if (includeTremor && intensity > 0.42) {
    const tremorStrength = (intensity - 0.42) * 0.055;
    signal +=
      (Math.sin(timeSec * 47.0) * 0.6 + Math.sin(timeSec * 83.0) * 0.4) * tremorStrength;
  }

  return Math.max(-0.36, Math.min(1.05, signal));
}
