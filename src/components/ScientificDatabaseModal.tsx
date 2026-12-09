import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  X,
  Lock,
  CheckCircle2,
  Biohazard,
  Activity,
  Brain,
  Dna,
  ShieldAlert,
  ChevronRight,
  Flame,
  Radio,
} from 'lucide-react';
import { EDUCATIONAL_CATEGORIES, EDUCATIONAL_ENTRIES } from '../game/educationData';
import { EducationalCategory } from '../game/types';
import {
  INFECTION_SUBJECT_CASES,
  InfectionSubjectCase,
} from '../game/infectionData';

interface ScientificDatabaseModalProps {
  discoveredIds: string[];
  discoveredInfectionIds?: string[];
  onSelectEntry: (entryId: string) => void;
  onClose: () => void;
}

export const ScientificDatabaseModal: React.FC<ScientificDatabaseModalProps> = ({
  discoveredIds,
  discoveredInfectionIds = ['inf_daniel_vance'],
  onSelectEntry,
  onClose,
}) => {
  const [databaseTab, setDatabaseTab] = useState<'SCIENCE' | 'INFECTION'>('SCIENCE');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | EducationalCategory>('ALL');
  const [infectionFilter, setInfectionFilter] = useState<'ALL' | 'ORIGIN' | 'HOST' | 'COMBATANT' | 'HEAVY' | 'COMMANDER'>('ALL');
  const [query, setQuery] = useState('');
  const [activeCase, setActiveCase] = useState<InfectionSubjectCase | null>(null);

  const unlockedEduSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);
  const unlockedInfSet = useMemo(
    () => new Set(discoveredInfectionIds),
    [discoveredInfectionIds]
  );

  const filteredEduEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EDUCATIONAL_ENTRIES.filter((entry) => {
      if (selectedCategory !== 'ALL' && entry.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        entry.subjectName.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.whatIsIt.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, query]);

  const filteredInfectionCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INFECTION_SUBJECT_CASES.filter((c) => {
      if (infectionFilter !== 'ALL' && c.threatTier !== infectionFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.humanRole.toLowerCase().includes(q) ||
        c.threatTier.toLowerCase().includes(q) ||
        c.firstEncounterLocation.toLowerCase().includes(q)
      );
    });
  }, [infectionFilter, query]);

  return (
    <div
      data-testid="scientific-database-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Permanent Scientific Knowledge Database"
    >
      <div className="w-full max-w-5xl h-[90vh] flex flex-col rounded-xl border border-sky-500/40 bg-[#090d14] text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-[#0d131d]">
          <div className="flex items-center gap-3">
            {databaseTab === 'SCIENCE' ? (
              <BookOpen className="w-5 h-5 text-sky-400" />
            ) : (
              <Biohazard className="w-5 h-5 text-rose-500 animate-pulse" />
            )}
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-wide text-white flex items-center gap-2">
                <span>SCIENTIFIC DATABASE</span>
                <span className="text-xs px-2 py-0.5 rounded font-mono-tech border border-slate-700 bg-slate-900 text-slate-300">
                  {databaseTab === 'SCIENCE' ? 'PHYSICAL SCIENCES' : 'PATHOLOGY & MUTATION'}
                </span>
              </h2>
              <p className="text-[11px] font-mono-tech text-slate-400">
                {databaseTab === 'SCIENCE'
                  ? `13 SCIENTIFIC DISCIPLINES • DISCOVERED ${discoveredIds.length} / ${EDUCATIONAL_ENTRIES.length} ENTRIES`
                  : `PATIENT ZERO ARCHIVE • ANALYZED ${discoveredInfectionIds.length} / ${INFECTION_SUBJECT_CASES.length} SUBJECTS`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  databaseTab === 'SCIENCE'
                    ? 'Search science subjects...'
                    : 'Search subjects, roles, vectors...'
                }
                className="pl-8 pr-3 py-1.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100 focus:outline-none focus:border-sky-400 w-44 sm:w-56"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-red-600/90 hover:bg-red-500 text-white text-xs font-mono-tech font-bold"
            >
              <X className="w-3.5 h-3.5" />
              CLOSE
            </button>
          </div>
        </div>

        {/* Primary Tab Switcher */}
        <div className="px-5 py-2 border-b border-slate-800 bg-[#0b1019] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDatabaseTab('SCIENCE');
                setActiveCase(null);
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-mono-tech font-bold flex items-center gap-2 transition-all ${
                databaseTab === 'SCIENCE'
                  ? 'bg-sky-500 text-slate-950 shadow-md'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-sky-500/40 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              SCIENTIFIC DISCIPLINES ({EDUCATIONAL_ENTRIES.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setDatabaseTab('INFECTION');
                setActiveCase(null);
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-mono-tech font-bold flex items-center gap-2 transition-all ${
                databaseTab === 'INFECTION'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-950'
                  : 'bg-slate-900 text-rose-300 border border-rose-900/60 hover:border-rose-500/60 hover:text-white'
              }`}
            >
              <Biohazard className="w-3.5 h-3.5" />
              INFECTION DATABASE ({INFECTION_SUBJECT_CASES.length})
              <span className="text-[10px] px-1 py-0.2 rounded bg-rose-950/80 text-rose-300 border border-rose-800/40">
                PATIENT ZERO
              </span>
            </button>
          </div>

          {databaseTab === 'INFECTION' && activeCase && (
            <button
              type="button"
              onClick={() => setActiveCase(null)}
              className="text-xs font-mono-tech text-rose-400 hover:text-rose-200 flex items-center gap-1"
            >
              ← BACK TO SUBJECT FILES
            </button>
          )}
        </div>

        {/* Category Filters for Active Tab */}
        {databaseTab === 'SCIENCE' ? (
          <div className="px-5 py-2 border-b border-slate-800 bg-[#0a0f17] flex flex-wrap gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-2.5 py-1 rounded text-[11px] font-mono-tech transition-colors ${
                selectedCategory === 'ALL'
                  ? 'bg-sky-500 text-slate-950 font-bold'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
              }`}
            >
              ALL ({EDUCATIONAL_ENTRIES.length})
            </button>
            {EDUCATIONAL_CATEGORIES.map((cat) => {
              const count = EDUCATIONAL_ENTRIES.filter((e) => e.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono-tech transition-colors ${
                    selectedCategory === cat
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        ) : (
          !activeCase && (
            <div className="px-5 py-2 border-b border-slate-800 bg-[#0a0812] flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono-tech uppercase text-rose-400 mr-2">
                SUBJECT TIER:
              </span>
              {(['ALL', 'ORIGIN', 'HOST', 'COMBATANT', 'HEAVY', 'COMMANDER'] as const).map((tier) => {
                const count =
                  tier === 'ALL'
                    ? INFECTION_SUBJECT_CASES.length
                    : INFECTION_SUBJECT_CASES.filter((c) => c.threatTier === tier).length;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setInfectionFilter(tier)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono-tech transition-colors ${
                      infectionFilter === tier
                        ? 'bg-rose-600 text-white font-bold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-rose-700/60'
                    }`}
                  >
                    {tier} ({count})
                  </button>
                );
              })}
            </div>
          )
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {databaseTab === 'SCIENCE' ? (
            /* Science Entries Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredEduEntries.map((entry) => {
                const discovered = unlockedEduSet.has(entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectEntry(entry.id)}
                    className={`text-left rounded-lg border p-4 transition-all flex flex-col justify-between ${
                      discovered
                        ? 'border-sky-500/40 bg-slate-900/65 hover:border-sky-400 hover:bg-slate-900'
                        : 'border-slate-800 bg-slate-950/60 hover:border-amber-500/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="px-2 py-0.5 text-[10px] font-mono-tech uppercase tracking-wider rounded bg-sky-950 text-sky-300 border border-sky-500/30">
                          {entry.category}
                        </span>
                        {discovered ? (
                          <span className="flex items-center gap-1 text-[10px] font-mono-tech text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" />
                            RECORDED
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[10px] font-mono-tech text-amber-400">
                            <Lock className="w-3 h-3" />
                            ARCHIVE STUDY
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white mb-1">{entry.subjectName}</h3>
                      <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                        {entry.whatIsIt}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono-tech text-sky-400">
                      <span>{entry.mainParts.length} DIAGRAM PARTS</span>
                      <span>OPEN BRIEFING →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : activeCase ? (
            /* Dedicated Infection Subject Deep Case Study Inspector */
            <div className="space-y-5 animate-in fade-in duration-200">
              {/* Header Box */}
              <div className="p-4 sm:p-5 rounded-lg border border-rose-500/40 bg-gradient-to-r from-rose-950/40 via-purple-950/20 to-slate-950 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono-tech text-rose-400 mb-1">
                    <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-800/60 font-bold">
                      {activeCase.subjectCode}
                    </span>
                    <span>·</span>
                    <span className="text-zinc-400 font-semibold">{activeCase.threatTier} CLASSIFICATION</span>
                    <span>·</span>
                    <span className="text-zinc-500">ENCOUNTERED: {activeCase.firstEncounterLocation}</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-white tracking-wide">
                    {activeCase.name}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">{activeCase.humanRole}</p>
                </div>

                <div className="flex items-center gap-3 bg-slate-900/90 border border-slate-800 p-2.5 rounded">
                  <div className="text-center px-3 border-r border-slate-800">
                    <div className="text-[10px] font-mono-tech text-slate-400">RESTING HR</div>
                    <div className="text-sm font-bold font-mono-tech text-slate-200">
                      {activeCase.biometricVitals.baseHeartRateBpm} BPM
                    </div>
                  </div>
                  <div className="text-center px-3 border-r border-slate-800">
                    <div className="text-[10px] font-mono-tech text-rose-400">INFECTED HR</div>
                    <div className="text-sm font-bold font-mono-tech text-rose-300 flex items-center gap-1 justify-center">
                      <Activity className="w-3.5 h-3.5 text-rose-500" />
                      {activeCase.biometricVitals.infectedHeartRateBpm} BPM
                    </div>
                  </div>
                  <div className="text-center px-3">
                    <div className="text-[10px] font-mono-tech text-purple-400">SPORE LOAD</div>
                    <div className="text-sm font-bold font-mono-tech text-purple-300">
                      {activeCase.biometricVitals.sporeSaturationPercent}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Grid: Physical Transformation vs Psychological Transformation */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Physical Breakdown */}
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 sm:p-5 flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold font-mono-tech text-rose-300 flex items-center gap-2 mb-3 pb-2 border-b border-slate-800">
                      <Dna className="w-4 h-4 text-rose-500" />
                      PHYSICAL TRANSFORMATION PROCESS
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed mb-4">
                      {activeCase.physicalProcess}
                    </p>

                    <h5 className="text-[11px] font-mono-tech uppercase text-slate-400 tracking-wider mb-2.5">
                      PHYSIOLOGICAL PHASES
                    </h5>
                    <div className="space-y-2.5">
                      {activeCase.transformationPhases.map((phase, pIdx) => (
                        <div
                          key={phase.phase}
                          className="p-2.5 rounded bg-slate-950/80 border border-slate-800/80"
                        >
                          <div className="flex items-center justify-between text-xs font-mono-tech text-rose-300 mb-1">
                            <span className="font-bold">{phase.phase}</span>
                            <span className="text-[10px] text-zinc-500">{phase.duration}</span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-normal">
                            {phase.physiologicalSymptoms}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono-tech text-slate-400">
                    <span>BODY TEMP: {activeCase.biometricVitals.bodyTempCelsius}°C</span>
                    <span>MUSCLE TORQUE: {activeCase.biometricVitals.muscleDensityMult}x HUMAN</span>
                  </div>
                </div>

                {/* Psychological Breakdown */}
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 sm:p-5 flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold font-mono-tech text-purple-300 flex items-center gap-2 mb-3 pb-2 border-b border-slate-800">
                      <Brain className="w-4 h-4 text-purple-400" />
                      PSYCHOLOGICAL METAMORPHOSIS PROCESS
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed mb-4">
                      {activeCase.psychologicalProcess}
                    </p>

                    <h5 className="text-[11px] font-mono-tech uppercase text-slate-400 tracking-wider mb-2.5">
                      NEUROLOGICAL CHANGES
                    </h5>
                    <div className="space-y-2.5">
                      {activeCase.transformationPhases.map((phase) => (
                        <div
                          key={`neuro_${phase.phase}`}
                          className="p-2.5 rounded bg-slate-950/80 border border-slate-800/80"
                        >
                          <div className="text-xs font-mono-tech text-purple-300 font-bold mb-1">
                            {phase.phase}
                          </div>
                          <p className="text-[11px] text-slate-300 leading-normal">
                            {phase.neurologicalChanges}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono-tech text-slate-400">
                    <span>HIVE SYNC FREQUENCY: {activeCase.biometricVitals.neuralSyncHz} HZ</span>
                    <span className="text-emerald-400 font-semibold">ALLIED PACK READY</span>
                  </div>
                </div>
              </div>

              {/* Tactical Notes & Audio Log */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-800 bg-slate-950/80">
                  <h5 className="text-xs font-bold font-mono-tech text-amber-300 flex items-center gap-2 mb-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                    TACTICAL PACK BEHAVIOR & INTERACTION
                  </h5>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeCase.tacticalNotes}
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-rose-950 bg-rose-950/30">
                  <h5 className="text-xs font-bold font-mono-tech text-rose-300 flex items-center gap-2 mb-2">
                    <Radio className="w-3.5 h-3.5 text-rose-400" />
                    RECOVERED FIELD AUDIO LOG
                  </h5>
                  <p className="text-xs text-rose-200/90 italic leading-relaxed">
                    {activeCase.audioLogTranscript}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Infection Subject Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredInfectionCases.map((c) => {
                const isUnlocked = unlockedInfSet.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveCase(c)}
                    className={`text-left rounded-lg border p-4 transition-all flex flex-col justify-between ${
                      isUnlocked
                        ? 'border-rose-500/40 bg-slate-900/70 hover:border-rose-400 hover:bg-slate-900 shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 hover:border-rose-900/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="px-2 py-0.5 text-[10px] font-mono-tech uppercase tracking-wider rounded bg-rose-950 text-rose-300 border border-rose-800/40 font-bold">
                          {c.threatTier}
                        </span>
                        {isUnlocked ? (
                          <span className="flex items-center gap-1 text-[10px] font-mono-tech text-rose-400 font-bold">
                            <CheckCircle2 className="w-3 h-3 text-rose-500" />
                            ANALYZED
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[10px] font-mono-tech text-amber-400">
                            <Lock className="w-3 h-3" />
                            SECTOR LOG
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] font-mono-tech text-slate-400 mb-0.5">
                        {c.subjectCode}
                      </div>
                      <h3 className="text-sm font-bold text-white mb-1">{c.name}</h3>
                      <p className="text-xs text-rose-300/80 mb-2">{c.humanRole}</p>
                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                        {c.sporeVector}
                      </p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono-tech text-rose-400">
                      <span>LOCATION: {c.firstEncounterLocation.split('//')[0]}</span>
                      <span className="flex items-center gap-1 font-bold">
                        VIEW CASE FILE <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
