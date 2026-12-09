import React, { useEffect, useRef } from 'react';
import { HeartPulse } from 'lucide-react';
import { computeLubDubPulse, sampleEcgWaveform } from '../game/heartbeatCurve';
import { HudSnapshot } from '../game/types';

interface Props {
  hud: HudSnapshot;
  reducedMotion?: boolean;
  largeText?: boolean;
}

interface StressTier {
  label: string;
  glyph: string;
  textClass: string;
  borderClass: string;
  barClass: string;
  strokeHex: string;
  glowHex: string;
}

function getStressTier(
  intensity: number,
  bpm: number,
  isDead: boolean
): StressTier {
  if (isDead || bpm <= 0) {
    return {
      label: 'FLATLINE',
      glyph: '✖',
      textClass: 'text-red-500',
      borderClass: 'border-red-600/80',
      barClass: 'bg-red-600',
      strokeHex: '#ef4444',
      glowHex: 'rgba(239, 68, 68, 0.25)',
    };
  }
  if (intensity >= 0.72 || bpm >= 145) {
    return {
      label: 'CRITICAL',
      glyph: '✖',
      textClass: 'text-red-400',
      borderClass: 'border-red-500/80',
      barClass: 'bg-red-500',
      strokeHex: '#f87171',
      glowHex: 'rgba(248, 113, 113, 0.28)',
    };
  }
  if (intensity >= 0.45 || bpm >= 115) {
    return {
      label: 'STRAINED',
      glyph: '▲',
      textClass: 'text-orange-400',
      borderClass: 'border-orange-500/75',
      barClass: 'bg-orange-400',
      strokeHex: '#fb923c',
      glowHex: 'rgba(251, 146, 60, 0.22)',
    };
  }
  if (intensity >= 0.2 || bpm >= 88) {
    return {
      label: 'ELEVATED',
      glyph: '▲',
      textClass: 'text-amber-300',
      borderClass: 'border-amber-500/65',
      barClass: 'bg-amber-400',
      strokeHex: '#fbbf24',
      glowHex: 'rgba(251, 191, 36, 0.16)',
    };
  }
  return {
    label: 'NOMINAL',
    glyph: '●',
    textClass: 'text-emerald-400',
    borderClass: 'border-zinc-800/90',
    barClass: 'bg-emerald-400',
    strokeHex: '#34d399',
    glowHex: 'rgba(52, 211, 153, 0.12)',
  };
}

const TRACE_SAMPLES = 168;
const SAMPLE_RATE_HZ = 68;

export const HeartbeatMonitor: React.FC<Props> = ({
  hud,
  reducedMotion = false,
  largeText = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heartIconRef = useRef<HTMLSpanElement>(null);
  const traceRef = useRef<Float32Array>(new Float32Array(TRACE_SAMPLES));
  const phaseRef = useRef(0);
  const sampleCarryRef = useRef(0);
  const timeSecRef = useRef(0);
  const seededRef = useRef(false);

  const hudRef = useRef(hud);
  hudRef.current = hud;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const isDead = hud.health <= 0;
  const displayBpm = isDead ? 0 : Math.max(0, hud.heartbeatBpm);
  const stressPct = isDead ? 0 : Math.round(Math.min(1, Math.max(0, hud.heartbeatIntensity)) * 100);
  const tier = getStressTier(hud.heartbeatIntensity, displayBpm, isDead);

  const healthStress = hud.heartbeatHealthStress ?? (hud.health / Math.max(1, hud.maxHealth) < 0.7 ? 0.35 : 0);
  const threatStress = hud.heartbeatThreatStress ?? hud.proximityThreatIntensity;
  const hasThreatDist = hud.nearestThreatDistance !== null;

  let driverLabel = 'BASELINE';
  if (isDead) {
    driverLabel = 'SIGNAL LOST';
  } else if (hasThreatDist && threatStress >= 0.18 && healthStress >= 0.25) {
    driverLabel = `HP + HOSTILE ${hud.nearestThreatDistance!.toFixed(1)}M`;
  } else if (hasThreatDist && threatStress >= 0.18) {
    driverLabel = `HOSTILE ${hud.nearestThreatDistance!.toFixed(1)}M`;
  } else if (healthStress >= 0.25) {
    driverLabel = 'LOW VITALS';
  } else if (hasThreatDist && hud.nearestThreatDistance! < 28) {
    driverLabel = `CONTACT ${hud.nearestThreatDistance!.toFixed(1)}M`;
  }

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();

    const seedStaticTrace = (bpm: number, intensity: number, dead: boolean) => {
      const buf = traceRef.current;
      const beatsVisible = (TRACE_SAMPLES / SAMPLE_RATE_HZ) * (Math.max(40, bpm || 68) / 60);
      for (let i = 0; i < TRACE_SAMPLES; i++) {
        const p = (i / TRACE_SAMPLES) * beatsVisible;
        buf[i] = sampleEcgWaveform(p, intensity, dead, i / SAMPLE_RATE_HZ, false);
      }
    };

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;

      const h = hudRef.current;
      const reduced = reducedMotionRef.current;
      const dead = h.health <= 0;
      const bpm = dead ? 0 : Math.max(45, h.heartbeatBpm || 68);
      const intensity = dead ? 0 : Math.min(1, Math.max(0, h.heartbeatIntensity));
      const t = getStressTier(intensity, dead ? 0 : bpm, dead);

      // Update synced lub-dub heart icon scale via compositor transform
      if (heartIconRef.current) {
        if (reduced || dead) {
          heartIconRef.current.style.transform = 'scale(1)';
        } else {
          const pulse = computeLubDubPulse(
            now,
            h.lastHeartbeatAt,
            bpm,
            Math.max(0.22, intensity)
          );
          const scale = 1 + pulse * (0.15 + intensity * 0.25);
          heartIconRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        }
      }

      const buf = traceRef.current;

      if (reduced) {
        seedStaticTrace(bpm, intensity, dead);
        seededRef.current = true;
      } else {
        if (!seededRef.current) {
          seedStaticTrace(bpm, intensity, dead);
          seededRef.current = true;
        }

        // Advance scrolling ECG buffer with peak-preserving sub-sampling
        sampleCarryRef.current += dt * SAMPLE_RATE_HZ;
        const steps = Math.min(12, Math.floor(sampleCarryRef.current));
        if (steps > 0) {
          sampleCarryRef.current -= steps;
          const stepSec = 1 / SAMPLE_RATE_HZ;
          const phaseStep = (bpm / 60) * stepSec;

          for (let s = 0; s < steps; s++) {
            for (let i = 0; i < TRACE_SAMPLES - 1; i++) {
              buf[i] = buf[i + 1];
            }

            // Evaluate 3 sub-points within this sample step so sharp R-peaks are never skipped
            let chosen = 0;
            let bestAbs = -1;
            for (let sub = 0; sub < 3; sub++) {
              const subPhase = phaseRef.current + (phaseStep * sub) / 3;
              const subVal = sampleEcgWaveform(
                subPhase,
                intensity,
                dead,
                timeSecRef.current + (stepSec * sub) / 3,
                true
              );
              const absVal = Math.abs(subVal);
              if (absVal > bestAbs) {
                bestAbs = absVal;
                chosen = subVal;
              }
            }

            buf[TRACE_SAMPLES - 1] = chosen;
            phaseRef.current = (phaseRef.current + phaseStep) % 1;
            timeSecRef.current += stepSec;
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const ch = canvas.height;
          ctx.clearRect(0, 0, w, ch);

          const baseLineY = Math.round(ch * 0.68);
          const ampScale = ch * 0.54;

          // Clinical micro-grid lines
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, baseLineY);
          ctx.lineTo(w, baseLineY);
          for (let gx = 40; gx < w; gx += 40) {
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, ch);
          }
          ctx.stroke();

          // Phosphor ECG polyline drawn in fading segments for clean sweep readability
          const xStep = (w - 6) / (TRACE_SAMPLES - 1);
          const segments = 6;
          const segLen = Math.floor((TRACE_SAMPLES - 1) / segments);

          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 1.65;

          for (let seg = 0; seg < segments; seg++) {
            const startIdx = seg * segLen;
            const endIdx = seg === segments - 1 ? TRACE_SAMPLES - 1 : (seg + 1) * segLen;
            const alpha = reduced ? 0.85 : 0.16 + ((seg + 1) / segments) * 0.84;

            ctx.strokeStyle = t.strokeHex;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            for (let i = startIdx; i <= endIdx; i++) {
              const x = i * xStep;
              const y = baseLineY - buf[i] * ampScale;
              if (i === startIdx) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }

          // Live phosphor lead cursor at right edge
          const headX = (TRACE_SAMPLES - 1) * xStep;
          const headY = baseLineY - buf[TRACE_SAMPLES - 1] * ampScale;
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = t.strokeHex;
          ctx.beginPath();
          ctx.arc(headX, headY, 4.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(headX, headY, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`w-56 sm:w-64 bg-[#07090d]/85 border ${tier.borderClass} px-2.5 py-2 transition-colors tabular-nums`}
      style={{
        boxShadow:
          !isDead && hud.heartbeatIntensity >= 0.45
            ? `0 0 16px ${tier.glowHex}`
            : undefined,
      }}
      aria-label={`Biometric heartbeat monitor: ${displayBpm} BPM, status ${tier.label}`}
    >
      {/* Top Row: Heart Icon + Explicit Stress Label + Tabular BPM Readout */}
      <div className="flex items-center justify-between gap-2 font-mono-tech">
        <div className="flex items-center gap-1.5 min-w-0">
          <span ref={heartIconRef} className="inline-flex shrink-0 will-change-transform">
            <HeartPulse className={`w-3.5 h-3.5 ${tier.textClass}`} />
          </span>
          <span className="text-[10px] text-zinc-400 tracking-wider">ECG</span>
          <span aria-hidden="true" className="text-zinc-600 text-[10px]">
            ·
          </span>
          <span className={`text-[10px] font-semibold tracking-wider truncate ${tier.textClass}`}>
            {tier.glyph} {tier.label}
          </span>
        </div>
        <div className="flex items-baseline shrink-0">
          <span
            className={`font-bold leading-none ${tier.textClass} ${
              largeText ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
            }`}
          >
            {displayBpm}
          </span>
          <span className="text-[9px] text-zinc-400 uppercase ml-1">BPM</span>
        </div>
      </div>

      {/* Live Phosphor ECG Oscilloscope Trace */}
      <div className="mt-1.5 bg-[#040609]/90 border border-zinc-800/90 px-1 py-0.5">
        <canvas ref={canvasRef} width={236} height={36} className="w-full h-9 block" />
      </div>

      {/* Stress Index Meter & Driver Telemetry */}
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[9px] font-mono-tech tracking-wider">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-zinc-400">STRESS</span>
          <span className={`${tier.textClass} font-semibold`}>{stressPct}%</span>
          <div className="w-10 h-1 bg-black/60 overflow-hidden">
            <div
              className={`h-full origin-left transition-transform duration-150 ${tier.barClass}`}
              style={{ transform: `scaleX(${Math.max(0.04, stressPct / 100)})` }}
            />
          </div>
        </div>
        <span className={`${threatStress >= 0.18 && !isDead ? tier.textClass : 'text-zinc-400'} truncate`}>
          {driverLabel}
        </span>
      </div>
    </div>
  );
};
