import React from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Radio,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface CinemaDialogue {
  speaker: string;
  text: string;
  disconnected?: boolean;
}

interface CinemaHudDockProps {
  chapterTag: string;
  progressPct: number;
  elapsedSec: number;
  totalSec: number;
  accentColor?: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  audioUnlocked: boolean;
  onUnlockAudio: () => void;
  onSkip: () => void;
  skipLabel?: string;
  dialogue?: CinemaDialogue | null;
  caption?: string | null;
  subtitleSize?: 'small' | 'medium' | 'large';
  briefingLabel?: string;
  briefingOpen?: boolean;
  onToggleBriefing?: () => void;
  isMultiplayer?: boolean;
  skipVotes?: number;
  partySize?: number;
  hasVotedSkip?: boolean;
}

export const CinemaHudDock: React.FC<CinemaHudDockProps> = ({
  chapterTag,
  progressPct,
  elapsedSec,
  totalSec,
  accentColor = '#dc2626',
  collapsed,
  onToggleCollapsed,
  audioUnlocked,
  onUnlockAudio,
  onSkip,
  skipLabel = 'SKIP [SPACE / ESC]',
  dialogue,
  caption,
  subtitleSize = 'medium',
  briefingLabel,
  briefingOpen = false,
  onToggleBriefing,
  isMultiplayer = false,
  skipVotes = 0,
  partySize = 1,
  hasVotedSkip = false,
}) => {
  const clampedPct = Math.max(0, Math.min(100, progressPct));
  const subtitleTextSize =
    subtitleSize === 'large'
      ? 'text-sm sm:text-base'
      : subtitleSize === 'small'
        ? 'text-[11px] sm:text-xs'
        : 'text-xs sm:text-sm';

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex flex-col items-center px-3 sm:px-6 pb-3 sm:pb-4">
      <div className="w-full max-w-4xl pointer-events-auto bg-[#07090e]/95 border border-zinc-800 shadow-2xl">
        {/* Progress hairline at top edge of dock */}
        <div className="w-full h-1 bg-zinc-900 overflow-hidden">
          <div
            className="h-full transition-[width] duration-75"
            style={{ width: `${clampedPct}%`, backgroundColor: accentColor }}
          />
        </div>

        {/* Expanded Dialogue / Caption Region */}
        {!collapsed && (dialogue || caption) && (
          <div className="px-4 py-2.5 border-b border-zinc-800/80 bg-[#05070b]">
            {dialogue ? (
              <div className="flex items-start gap-3">
                <div
                  className={`p-1.5 border mt-0.5 shrink-0 ${
                    dialogue.disconnected
                      ? 'bg-[#1a0608] border-red-600 text-red-400'
                      : 'bg-[#12090b] border-red-900/80 text-red-400'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-mono-tech font-bold tracking-[0.2em] text-red-400">
                    {dialogue.speaker}
                  </div>
                  <p className={`${subtitleTextSize} text-zinc-100 font-mono-tech leading-snug mt-0.5`}>
                    {dialogue.text}
                  </p>
                </div>
              </div>
            ) : (
              <p className={`${subtitleTextSize} text-zinc-200 font-mono-tech text-center leading-snug`}>
                {caption}
              </p>
            )}
          </div>
        )}

        {/* Primary Compact Control Strip */}
        <div className="px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono-tech">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="flex items-center gap-1 px-2 py-1 bg-[#0d1119] hover:bg-zinc-800 border border-zinc-700 text-zinc-300 cursor-pointer transition-colors shrink-0"
              title={collapsed ? 'Expand Cinema HUD' : 'Collapse Cinema HUD'}
            >
              {collapsed ? (
                <ChevronUp className="w-3.5 h-3.5 text-zinc-300" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-zinc-300" />
              )}
              <span className="hidden sm:inline">{collapsed ? 'HUD' : 'HIDE HUD'}</span>
            </button>

            <span className="tracking-[0.18em] text-zinc-300 font-semibold truncate">
              {chapterTag}
            </span>

            {!collapsed && (
              <span className="text-zinc-500 tabular-nums hidden sm:inline shrink-0">
                {elapsedSec.toFixed(1)}s / {totalSec.toFixed(1)}s
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!collapsed && briefingLabel && onToggleBriefing && (
              <button
                type="button"
                onClick={onToggleBriefing}
                className={`flex items-center gap-1.5 px-2.5 py-1 border transition-colors cursor-pointer ${
                  briefingOpen
                    ? 'border-sky-500 bg-[#091c2c] text-sky-200'
                    : 'border-zinc-700 bg-[#0d1119] text-zinc-300 hover:border-sky-500/70'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden md:inline">{briefingLabel}</span>
              </button>
            )}

            {isMultiplayer && partySize > 1 && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0d1119] border border-zinc-800 text-zinc-400 tabular-nums">
                <Users className="w-3 h-3 text-sky-400" />
                <span>
                  {skipVotes}/{partySize}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onUnlockAudio}
              className={`flex items-center gap-1 px-2 py-1 border cursor-pointer transition-colors ${
                audioUnlocked
                  ? 'border-zinc-800 bg-[#0d1119] text-zinc-400 hover:text-zinc-200'
                  : 'border-amber-600/80 bg-[#1a1306] text-amber-300 hover:bg-[#241b08]'
              }`}
              title={audioUnlocked ? 'Audio Active' : 'Enable Cutscene Audio'}
            >
              {audioUnlocked ? (
                <Volume2 className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-amber-400" />
              )}
              {!audioUnlocked && <span className="hidden sm:inline">ENABLE AUDIO</span>}
            </button>

            <button
              type="button"
              onClick={onSkip}
              className={`flex items-center gap-1.5 px-3 py-1 border font-semibold tracking-wider transition-colors cursor-pointer ${
                hasVotedSkip
                  ? 'border-sky-500 bg-[#091c2c] text-sky-200'
                  : 'border-zinc-600 bg-[#11151f] hover:bg-red-900 hover:border-red-500 text-zinc-100'
              }`}
            >
              <span>{hasVotedSkip ? 'VOTED SKIP' : skipLabel}</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
