import React, { useEffect, useRef, useState } from 'react';
import { HorrorAudioEngine } from '../game/audio';
import {
  BODY_INFECTED_DURATION,
  BodyInfectedCutsceneEngine,
  BodyInfectedOverlayState,
} from '../game/bodyInfectedCutscene';
import { CharacterId } from '../game/types';
import { CinemaHudDock } from './CinemaHudDock';

interface Props {
  characterId: CharacterId;
  audio: HorrorAudioEngine;
  subtitleSize?: 'small' | 'medium' | 'large';
  onComplete: () => void;
  onSkip: () => void;
}

export const BodyInfectedCutscene: React.FC<Props> = ({
  characterId,
  audio,
  subtitleSize = 'medium',
  onComplete,
  onSkip,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BodyInfectedCutsceneEngine | null>(null);
  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const [audioUnlocked, setAudioUnlocked] = useState(() => audio.isUnlocked());
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [state, setState] = useState<BodyInfectedOverlayState>({
    elapsed: 0,
    totalDuration: BODY_INFECTED_DURATION,
    progressPct: 0,
    stageNumber: 1,
    stageLabel: 'STAGE I // VASCULAR CONTAMINATION',
    fadeOpacity: 1,
    infectionFlash: 0,
    titleCard: {
      heading: 'BODY INFECTED',
      subheading: 'BIOLOGICAL CONTAINMENT LOST',
    },
    activeDialogue: null,
    statement: null,
    secondaryStatement: null,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const unlock = () => {
      audio.unlock();
      if (audio.isUnlocked()) setAudioUnlocked(true);
    };
    unlock();

    const engine = new BodyInfectedCutsceneEngine(
      el,
      characterId,
      audio,
      (next) => setState(next),
      () => onCompleteRef.current()
    );
    engineRef.current = engine;

    const onKeyDown = (e: KeyboardEvent) => {
      unlock();
      if (e.code === 'Space' || e.code === 'Escape') {
        e.preventDefault();
        audio.playClick(true);
        audio.setCutsceneDrone('normal');
        engine.skip();
        onSkipRef.current();
      }
    };

    const onPointerDown = () => unlock();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      engine.dispose();
      engineRef.current = null;
    };
  }, [characterId, audio]);

  return (
    <div className="fixed inset-0 z-50 bg-[#040307] overflow-hidden select-none">
      {/* Full-bleed 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Crimson Infection Vignette */}
      {state.infectionFlash > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            opacity: state.infectionFlash,
            boxShadow: 'inset 0 0 140px 55px rgba(220, 38, 38, 0.85)',
          }}
        />
      )}

      {/* Smooth Black Transition Fade */}
      {state.fadeOpacity > 0.01 && (
        <div
          className="absolute inset-0 bg-black pointer-events-none"
          style={{ opacity: state.fadeOpacity }}
        />
      )}

      {/* Minimal Center Title & Final Statement Overlays */}
      {state.titleCard && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6 text-center">
          <p className="text-[11px] sm:text-xs font-mono-tech tracking-[0.3em] text-red-500 uppercase">
            {state.titleCard.subheading}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-black tracking-[0.24em] text-zinc-100 mt-1.5">
            {state.titleCard.heading}
          </h1>
        </div>
      )}

      {state.statement && (
        <div className="absolute inset-x-0 top-1/4 z-20 flex flex-col items-center pointer-events-none px-6 text-center">
          <div className="max-w-2xl bg-[#07050a]/85 border-y border-red-800/80 px-8 py-4 space-y-1.5">
            <h2 className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.2em] text-zinc-100">
              {state.statement}
            </h2>
            {state.secondaryStatement && (
              <p className="text-xs sm:text-sm font-mono-tech tracking-[0.22em] text-red-400">
                {state.secondaryStatement}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Unified Collapsible Cinema HUD Dock */}
      <CinemaHudDock
        chapterTag={`BODY INFECTED · ${state.stageLabel}`}
        progressPct={state.progressPct}
        elapsedSec={state.elapsed}
        totalSec={state.totalDuration}
        accentColor="#dc2626"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        audioUnlocked={audioUnlocked}
        onUnlockAudio={() => {
          audio.unlock();
          setAudioUnlocked(audio.isUnlocked());
        }}
        onSkip={() => {
          audio.playClick(true);
          audio.setCutsceneDrone('normal');
          engineRef.current?.skip();
          onSkip();
        }}
        skipLabel="SKIP SEQUENCE [SPACE]"
        dialogue={state.activeDialogue}
        subtitleSize={subtitleSize}
      />
    </div>
  );
};
