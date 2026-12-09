import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import { HorrorAudioEngine } from '../game/audio';
import { getMissionBriefingScript } from '../game/missionBriefings';
import { CharacterId, GameSettings, MissionDef } from '../game/types';

interface Props {
  mission: MissionDef;
  characterId: CharacterId;
  audio: HorrorAudioEngine;
  settings: GameSettings;
  onComplete: () => void;
}

export const MissionBriefingNarration: React.FC<Props> = ({
  mission,
  characterId,
  audio,
  settings,
  onComplete,
}) => {
  const briefing = useMemo(
    () => getMissionBriefingScript(mission, characterId),
    [mission, characterId]
  );

  const [fadingOut, setFadingOut] = useState(false);
  const [speechActive, setSpeechActive] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishBriefing = useCallback(
    (playOutro: boolean) => {
      if (completedRef.current) return;
      completedRef.current = true;
      setSpeechActive(false);
      setFadingOut(true);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }

      if (playOutro) {
        audio.playMissionBriefingOutro(briefing.isPatientZero);
      } else {
        audio.stopMissionBriefingBed();
      }

      window.setTimeout(() => {
        onCompleteRef.current();
      }, 360);
    },
    [audio, briefing.isPatientZero]
  );

  useEffect(() => {
    completedRef.current = false;
    setFadingOut(false);

    if (settings.narrationEnabled === false || settings.masterVolume <= 0.01) {
      onCompleteRef.current();
      return;
    }

    audio.unlock();
    audio.applySettings(settings);
    audio.playMissionBriefingIntro(briefing.isPatientZero, Boolean(mission.isBossMission));

    // Synthesize atmospheric comms voice cadence on the audio engine right as transmission opens
    const cadenceTimer = window.setTimeout(() => {
      if (completedRef.current) return;
      audio.playVoiceCadence(
        briefing.isPatientZero ? 94 : 112,
        briefing.isPatientZero ? 'raspy' : 'gravel',
        5
      );
    }, 260);

    const estimatedMs = Math.max(6200, Math.min(11500, briefing.voiceoverText.length * 64 + 1400));
    let fallbackTimer = window.setTimeout(() => {
      finishBriefing(true);
    }, estimatedMs);

    let cadenceFollowTimer: number | null = null;
    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

    if (hasSpeech) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(briefing.voiceoverText);
        utter.rate = briefing.rate;
        utter.pitch = briefing.pitch;
        utter.volume = Math.max(0.15, Math.min(1, settings.masterVolume));

        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const preferred =
            voices.find(
              (v) =>
                v.lang.startsWith('en') &&
                /daniel|david|ryan|mark|george|arthur|alex|google uk english male/i.test(v.name)
            ) ||
            voices.find((v) => v.lang.startsWith('en'));
          if (preferred) {
            utter.voice = preferred;
          }
        }

        utter.onstart = () => {
          if (!completedRef.current) {
            setSpeechActive(true);
          }
        };
        utter.onend = () => {
          window.clearTimeout(fallbackTimer);
          finishBriefing(true);
        };
        utter.onerror = () => {
          // Keep atmospheric audio bed + subtitle alive briefly if TTS fails in restricted browsers
          setSpeechActive(false);
        };

        window.speechSynthesis.speak(utter);
        setSpeechActive(true);
      } catch {
        setSpeechActive(false);
      }
    } else {
      // Pure Web Audio cadence texture fallback when SpeechSynthesis is unavailable
      cadenceFollowTimer = window.setTimeout(() => {
        if (!completedRef.current) {
          audio.playVoiceCadence(
            briefing.isPatientZero ? 88 : 106,
            briefing.isPatientZero ? 'whisper' : 'calm',
            4
          );
        }
      }, 1900);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyN') {
        finishBriefing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(cadenceTimer);
      window.clearTimeout(fallbackTimer);
      if (cadenceFollowTimer !== null) window.clearTimeout(cadenceFollowTimer);
      window.removeEventListener('keydown', onKeyDown);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      audio.stopMissionBriefingBed();
    };
  }, [
    audio,
    briefing,
    finishBriefing,
    mission.isBossMission,
    settings,
  ]);

  const accentBorder = briefing.isPatientZero
    ? 'border-rose-500/80 border-l-rose-500'
    : 'border-sky-500/75 border-l-sky-400';
  const accentText = briefing.isPatientZero ? 'text-rose-300' : 'text-sky-300';
  const barColor = briefing.isPatientZero ? 'bg-rose-400' : 'bg-sky-400';

  return (
    <div
      className={`fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,36rem)] pointer-events-auto transition-all duration-300 ${
        fadingOut ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
      }`}
      role="region"
      aria-label="Mission briefing voiceover"
    >
      <div
        className={`bg-[#07090e]/92 border border-zinc-800 border-l-4 ${accentBorder} px-4 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.75)]`}
      >
        <div className="flex items-center justify-between gap-3 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
            <span className={`text-[10px] font-mono-tech font-bold tracking-[0.18em] truncate ${accentText}`}>
              {briefing.speaker}
            </span>
            <span className="hidden sm:inline text-zinc-600">·</span>
            <span className="hidden sm:inline text-[10px] font-mono-tech text-zinc-400 truncate">
              {briefing.channelTag}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Voiceover Waveform */}
            <div className="flex items-end gap-0.5 h-3" aria-hidden="true">
              {[0.55, 0.95, 0.7, 1.0, 0.45].map((h, idx) => (
                <span
                  key={idx}
                  className={`w-0.5 ${barColor} ${
                    !settings.reducedMotion && (speechActive || !fadingOut)
                      ? 'animate-pulse'
                      : ''
                  }`}
                  style={{
                    height: `${Math.round(h * 100)}%`,
                    animationDelay: `${idx * 110}ms`,
                  }}
                />
              ))}
            </div>
            <Volume2 className={`w-3.5 h-3.5 ${accentText}`} />
            <button
              type="button"
              onClick={() => finishBriefing(false)}
              className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-mono-tech text-zinc-300 flex items-center gap-1 cursor-pointer"
              title="Skip briefing voiceover [N]"
            >
              <VolumeX className="w-3 h-3" />
              <span>SKIP [N]</span>
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-zinc-100 leading-relaxed font-sans">
          “{briefing.voiceoverText}”
        </p>
      </div>
    </div>
  );
};
