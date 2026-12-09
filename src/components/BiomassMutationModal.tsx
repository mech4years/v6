import React from 'react';
import { Check, Dna, Lock, X } from 'lucide-react';
import { HorrorAudioEngine } from '../game/audio';
import { PZ_MUTATION_DEFS, PatientZeroMutationKey } from '../game/patientZeroData';
import { CampaignState } from '../game/types';

interface Props {
  campaign: CampaignState;
  audio: HorrorAudioEngine | null;
  onUpdateCampaign: (next: CampaignState) => void;
  onClose: () => void;
}

export const BiomassMutationModal: React.FC<Props> = ({
  campaign,
  audio,
  onUpdateCampaign,
  onClose,
}) => {
  const cores = campaign.pzBiomassCores ?? 0;
  const totalInfected = campaign.pzTotalInfected ?? 0;
  const mutations = campaign.pzMutations ?? {
    clawLevel: 0,
    sporeLevel: 0,
    stealthLevel: 0,
    hordeLevel: 0,
  };

  const handleUpgrade = (key: PatientZeroMutationKey, cost: number) => {
    const cur = mutations[key] ?? 0;
    if (cur >= 3 || cores < cost) return;
    audio?.playPuzzleSolve();
    const next: CampaignState = {
      ...campaign,
      pzBiomassCores: cores - cost,
      pzMutations: {
        ...mutations,
        [key]: cur + 1,
      },
    };
    onUpdateCampaign(next);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0a070b] border border-rose-900/75 flex flex-col shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between px-6 py-4 border-b border-rose-950/90 bg-[#070407]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-950/80 border border-rose-700/80 text-rose-400">
              <Dna className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono-tech tracking-[0.24em] text-rose-400">
                SUBJECT 01 // VIRAL EVOLUTION
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wider text-zinc-100">
                BIOMASS MUTATION CHAMBER
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right font-mono-tech tabular-nums">
              <div className="text-[10px] text-zinc-400">BIOMASS CORES</div>
              <div className="text-base font-bold text-rose-400">{cores} CORES</div>
            </div>
            <button
              onClick={onClose}
              className="p-2 border border-zinc-800 hover:border-rose-600 text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="px-6 py-3 bg-[#10080e] border-b border-rose-950/70 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-tech tabular-nums">
          <span className="text-zinc-300">
            TOTAL HOSTS INFECTED: <strong className="text-rose-300">{totalInfected}</strong>
          </span>
          <span className="text-zinc-400">
            Absorb Biomass Nodes in-world and assimilate hosts to evolve your strain.
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {PZ_MUTATION_DEFS.map((def) => {
            const level = mutations[def.key] ?? 0;
            const maxed = level >= def.maxLevel;
            const cost = maxed ? 0 : def.costs[level];
            const canAfford = !maxed && cores >= cost;

            return (
              <div
                key={def.key}
                className="border border-zinc-800 bg-[#0d0a10] p-4 flex flex-col justify-between space-y-4"
                style={{ borderTopWidth: '2px', borderTopColor: def.accentColor }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono-tech">
                    <span style={{ color: def.accentColor }}>{def.subtitle}</span>
                    <span className="text-zinc-300 font-bold tabular-nums">
                      RANK {level} / {def.maxLevel}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-zinc-100 tracking-wide">
                    {def.name}
                  </h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">{def.description}</p>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="h-2 border border-zinc-800"
                        style={{
                          backgroundColor: idx < level ? def.accentColor : 'rgba(18,16,22,0.9)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                {maxed ? (
                  <div className="w-full py-2 px-3 border border-emerald-700/70 bg-emerald-950/35 text-xs font-mono-tech font-semibold text-emerald-300 flex items-center justify-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>APEX STRAIN EVOLVED</span>
                  </div>
                ) : (
                  <button
                    disabled={!canAfford}
                    onClick={() => handleUpgrade(def.key, cost)}
                    className={`w-full py-2.5 px-3 text-xs font-mono-tech font-semibold flex items-center justify-center gap-2 transition-colors ${
                      canAfford
                        ? 'bg-rose-700 hover:bg-rose-600 text-white cursor-pointer'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {!canAfford && <Lock className="w-3.5 h-3.5" />}
                    <span>
                      EVOLVE TO RANK {level + 1} · {cost} CORES
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <footer className="px-6 py-4 border-t border-rose-950/90 bg-[#070407] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 border border-zinc-700 hover:border-rose-500 text-xs font-mono-tech text-zinc-200 cursor-pointer"
          >
            CLOSE CHAMBER
          </button>
        </footer>
      </div>
    </div>
  );
};
