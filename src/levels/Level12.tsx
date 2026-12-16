import { useState, useEffect, type CSSProperties } from 'react';
import { AnimatePresence } from 'motion/react';
import { Globe, Droplets, CloudSun, Landmark, Megaphone, Zap, AlertTriangle, Minus, Plus, ArrowRight } from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import LevelHeader from '../components/LevelHeader';
import LevelShell from '../components/LevelShell';
import MissionWorkspace from '../components/MissionWorkspace';
import ActionButton from '../components/ActionButton';
import LevelSuccessCard from '../components/LevelSuccessCard';
import StationCommandButton from '../v2/components/StationCommandButton';
import { soundManager } from '../utils/soundManager';
import { useErrorFeedback } from '../utils/useErrorFeedback';

const WATER_BUDGET_MAX = 100;
const POWER_BUDGET_MAX_MW = 108;

const POWER_FACTOR = {
  climate: 1.2,
  water: 0.8,
  citizen: 1.5,
  ads: 2.5,
} as const;

export default function Level12({ onComplete, onScoreUpdate, onMistake, diegeticMode = false, onSolvedStateChange }: { onComplete: () => void; onScoreUpdate: (points: number, water: number) => void; onMistake?: () => void; diegeticMode?: boolean; onSolvedStateChange?: (solved: boolean) => void; key?: string }) {
  const [allocations, setAllocations] = useState({
    climate: 25,
    water: 25,
    citizen: 25,
    ads: 25
  });

  const { errorMsg: feedbackError, isErrorFlash: showErrorAnim, triggerError: showFeedbackError, clearError } = useErrorFeedback();
  const [hasScored, setHasScored] = useState(false);

  const totalWaterUsed = allocations.climate + allocations.water + allocations.citizen + allocations.ads;
  const totalPowerMw = Math.round(
    (allocations.climate * POWER_FACTOR.climate +
      allocations.water * POWER_FACTOR.water +
      allocations.citizen * POWER_FACTOR.citizen +
      allocations.ads * POWER_FACTOR.ads) * 10
  ) / 10;

  const isOverWater = totalWaterUsed > WATER_BUDGET_MAX;
  const isOverPower = totalPowerMw > POWER_BUDGET_MAX_MW;
  const isOverLimit = isOverWater || isOverPower;

  const handleSliderChange = (category: keyof typeof allocations, value: number) => {
    const clamped = Math.max(0, Math.min(100, value));
    setAllocations(prev => ({ ...prev, [category]: clamped }));
    clearError();
  };

  const stepAllocation = (category: keyof typeof allocations, delta: number) => {
    if (isSuccess) return;
    soundManager.playClick();
    handleSliderChange(category, allocations[category] + delta);
  };

  const triggerError = (msg: string) => {
    showFeedbackError(msg);
    onMistake?.();
  };

  const checkAnswer = () => {
    if (isOverWater) {
      triggerError("Budget eau dépassé : le volume total alloué excède 100 U.");
      return;
    }

    if (isOverPower) {
      triggerError("Surcharge électrique : la puissance appelée dépasse la capacité de 115 MW.");
      return;
    }

    if (allocations.citizen < 10) {
      triggerError("Rupture de service public : les écoles, mairies et plateformes citoyennes manquent de ressources.");
      return;
    }

    if (allocations.citizen > 15) {
      triggerError("Surconsommation numérique : les services citoyens dépassent le cadre sobre (évitez le streaming superflu).");
      return;
    }

    if (allocations.ads > 0) {
      triggerError("Gaspillage publicitaire : le ciblage publicitaire consomme encore de la puissance et de l'eau.");
      return;
    }

    if (allocations.climate < 35 || allocations.water < 40) {
      triggerError("Seuils vitaux non atteints : le Climat ou les Réseaux d'eau restent sous leur minimum requis.");
      return;
    }

    if (allocations.climate + allocations.water < 85) {
      triggerError("Impact planétaire insuffisant : le cumul Climat + Réseaux d'eau reste sous les 85 U requis.");
      return;
    }

    clearError();
    soundManager.playSuccess();
    if (!hasScored) {
      setHasScored(true);
      onScoreUpdate(250, 94);
    }
  };

  const isSuccess = hasScored;

  useEffect(() => {
    onSolvedStateChange?.(isSuccess);
  }, [isSuccess, onSolvedStateChange]);

  const content = (
    <>
      {!diegeticMode && <LevelHeader level={12} icon={Globe} compact />}

      <div className={diegeticMode ? '' : 'mb-3 sm:mb-3.5'}>
        <NaiaDialogue
          variant={diegeticMode ? 'minimal' : 'default'}
          message={
            <>
              Tout est prêt pour calibrer le répartiteur maître d'HYDRA ! Mais attention : chaque unité allouée consomme aussi de l'électricité (en <strong className="text-white">MW</strong>) et vous ne pouvez pas couper les services publics des habitants.
            </>
          }
          reaction={feedbackError ? { message: feedbackError, emotion: 'alert' } : null}
          successFeedback={
            diegeticMode && isSuccess
              ? {
                  title: 'ÉQUILIBRE RESTAURÉ : RÉPARTITEUR VERROUILLÉ',
                  message: (
                    <>
                      Arbitrage validé ({totalWaterUsed} U d'eau, {totalPowerMw.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} MW) : les calculs publicitaires énergivores sont coupés et les usages vitaux financés !
                    </>
                  ),
                }
              : null
          }
          onDismissReaction={clearError}
          emotion={isSuccess ? 'happy' : 'neutral'}
        />
      </div>

      <MissionWorkspace
        compact
        minimal={diegeticMode}
        solved={diegeticMode && isSuccess}
        hydra={
          diegeticMode
            ? null
            : {
                status: 'synced',
                label: 'HYDRA · RÉPARTITEUR',
                message: "Module AQUA-FARM intégré. Répartiteur maître ouvert pour l'arbitrage Eau / Énergie / Utilité.",
              }
        }
        objective="Équilibrez le répartiteur maître en respectant les 5 seuils :"
        objectiveChips={
          <>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.09] text-[11px] text-slate-200 font-semibold font-mono tabular-nums">
              ≤ {WATER_BUDGET_MAX} U
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.09] text-[11px] text-slate-200 font-semibold font-mono tabular-nums">
              ≤ {POWER_BUDGET_MAX_MW} MW
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.09] text-[11px] text-slate-200 font-semibold font-mono tabular-nums">
              Citoyens 10–15 U
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.09] text-[11px] text-slate-200 font-semibold font-mono tabular-nums">
              Climat + Réseaux ≥ 85 U
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.09] text-[11px] text-slate-200 font-semibold font-mono tabular-nums">
              Pub 0 U
            </span>
          </>
        }
      >
      <div className={`${diegeticMode ? 'space-y-2.5' : 'space-y-3.5'} text-slate-300`}>
        {/* Double jauge Eau + Puissance Électrique */}
        <div className={`grid grid-cols-1 md:grid-cols-2 ${diegeticMode ? 'gap-2.5' : 'gap-3'}`}>
          <div className={`bg-slate-950 ${diegeticMode ? 'px-3 py-2.5 space-y-1.5' : 'p-3.5 space-y-2'} rounded-2xl border border-white/10`}>
            <div className="flex justify-between text-xs sm:text-sm font-bold">
              <span className="text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Droplets className="w-4 h-4 shrink-0" /> Budget Eau (Refroidissement)
              </span>
              <span className={`font-mono tabular-nums ${isOverWater ? 'text-red-500' : 'text-emerald-400'}`}>
                {totalWaterUsed} / {WATER_BUDGET_MAX} U
              </span>
            </div>
            <div className={`${diegeticMode ? 'h-2.5' : 'h-3.5'} bg-slate-900 rounded-full overflow-hidden border flex ${isOverWater ? 'border-red-500' : 'border-slate-700'}`}>
              {[
                { key: 'climate', value: allocations.climate, color: 'bg-emerald-500', label: 'Climat' },
                { key: 'water', value: allocations.water, color: 'bg-blue-500', label: 'Réseaux' },
                { key: 'citizen', value: allocations.citizen, color: 'bg-purple-500', label: 'Citoyens' },
                { key: 'ads', value: allocations.ads, color: 'bg-yellow-500', label: 'Pub' }
              ].map(seg => {
                const scaleDenom = Math.max(totalWaterUsed, WATER_BUDGET_MAX);
                const pct = (seg.value / scaleDenom) * 100;
                if (seg.value === 0) return null;
                return (
                  <div
                    key={seg.key}
                    className={`h-full ${isOverWater ? 'bg-red-500/80' : seg.color} transition-all duration-200 border-r border-slate-950/50 last:border-r-0`}
                    style={{ width: `${pct}%` }}
                    title={`${seg.label} : ${seg.value} U`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2.5 text-[11px] font-mono tabular-nums text-slate-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Climat ({allocations.climate} U)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Réseaux ({allocations.water} U)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> Citoyens ({allocations.citizen} U)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500" /> Pub ({allocations.ads} U)</span>
            </div>
          </div>

          <div className={`bg-slate-950 ${diegeticMode ? 'px-3 py-2.5 space-y-1.5' : 'p-3.5 space-y-2'} rounded-2xl border border-white/10`}>
            <div className="flex justify-between text-xs sm:text-sm font-bold">
              <span className="text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-4 h-4 shrink-0" /> Charge Électrique Réseau
              </span>
              <span className={`font-mono tabular-nums ${isOverPower ? 'text-red-500' : 'text-emerald-400'}`}>
                {totalPowerMw.toFixed(1).replace('.', ',')} / {POWER_BUDGET_MAX_MW} MW
              </span>
            </div>
            <div className={`${diegeticMode ? 'h-2.5' : 'h-3.5'} bg-slate-900 rounded-full overflow-hidden border relative ${isOverPower ? 'border-red-500' : 'border-slate-700'}`}>
              <div
                className={`h-full transition-all duration-200 ${isOverPower ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.min(100, (totalPowerMw / 160) * 100)}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-emerald-400 z-10"
                style={{ left: `${(POWER_BUDGET_MAX_MW / 160) * 100}%` }}
                title={`Plafond : ${POWER_BUDGET_MAX_MW} MW`}
              />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
              <span>Climat + Réseaux : <strong className={allocations.climate + allocations.water >= 85 ? 'text-emerald-400' : 'text-amber-300'}>{allocations.climate + allocations.water} / 85 U min</strong></span>
              {isOverLimit && (
                <span className="text-red-400 font-bold uppercase inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" /> Plafond dépassé
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Secteurs à allouer */}
        <div className={`grid grid-cols-1 md:grid-cols-2 ${diegeticMode ? 'gap-2.5' : 'gap-3'}`}>
          {([
            {
              key: 'climate' as const,
              label: 'Modélisation Climatique',
              icon: CloudSun,
              borderClass: 'border-emerald-900/40',
              titleClass: 'text-emerald-400',
              valueClass: 'text-emerald-300',
              rangeHex: '#10b981',
              zoneClass: 'bg-emerald-500/45',
              zoneStart: 35,
              zoneWidth: 65,
              targetLabel: <>Min requis : <strong className="text-slate-200">35 U</strong></>,
              powerLabel: <span className="font-mono text-slate-400">1,2 MW / U</span>,
            },
            {
              key: 'water' as const,
              label: 'Gestion des Réseaux d\'Eau',
              icon: Droplets,
              borderClass: 'border-blue-900/40',
              titleClass: 'text-blue-400',
              valueClass: 'text-blue-300',
              rangeHex: '#3b82f6',
              zoneClass: 'bg-blue-500/45',
              zoneStart: 40,
              zoneWidth: 60,
              targetLabel: <>Min requis : <strong className="text-slate-200">40 U</strong></>,
              powerLabel: <span className="font-mono text-slate-400">0,8 MW / U</span>,
            },
            {
              key: 'citizen' as const,
              label: 'Services Citoyens & Culture',
              icon: Landmark,
              borderClass: 'border-purple-900/40',
              titleClass: 'text-purple-400',
              valueClass: 'text-purple-300',
              rangeHex: '#a855f7',
              zoneClass: 'bg-purple-500/55',
              zoneStart: 10,
              zoneWidth: 5,
              targetLabel: <>Cible service public : <strong className="text-slate-200">10 à 15 U</strong></>,
              powerLabel: <span className="font-mono text-slate-400">1,5 MW / U</span>,
            },
            {
              key: 'ads' as const,
              label: 'Ciblage Pub & Génération 4K',
              icon: Megaphone,
              borderClass: 'border-yellow-900/40',
              titleClass: 'text-yellow-500',
              valueClass: 'text-yellow-300',
              rangeHex: '#eab308',
              zoneClass: 'bg-yellow-500/55',
              zoneStart: 0,
              zoneWidth: 2,
              targetLabel: <>Couper la pub : <strong className="text-slate-200">0 U</strong></>,
              powerLabel: <span className="font-mono text-amber-400">2,5 MW / U (énergivore)</span>,
            },
          ]).map((sector) => {
            const Icon = sector.icon;
            const val = allocations[sector.key];
            return (
              <div key={sector.key} className={`bg-slate-950 ${diegeticMode ? 'px-3 py-2.5' : 'p-3.5'} rounded-xl border ${sector.borderClass}`}>
                <div className={`flex items-center justify-between gap-2 ${diegeticMode ? 'mb-1.5' : 'mb-2'}`}>
                  <div className={`flex items-center gap-2 ${sector.titleClass}`}>
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="font-bold text-sm">{sector.label}</span>
                  </div>
                  <span className={`text-xs font-mono tabular-nums ${sector.valueClass} font-bold shrink-0`}>
                    {val} U · {(val * POWER_FACTOR[sector.key]).toFixed(1).replace('.', ',')} MW
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSuccess || val <= 0}
                    onClick={() => stepAllocation(sector.key, -5)}
                    aria-label={`Réduire ${sector.label} de 5 unités`}
                    className={`${diegeticMode ? 'w-7 h-7' : 'w-8 h-8'} rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 active:scale-95 text-slate-200 flex items-center justify-center shrink-0 transition-all disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex-1 flex flex-col gap-1.5">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={val}
                      disabled={isSuccess}
                      aria-label={sector.label}
                      onChange={(e) => handleSliderChange(sector.key, Number(e.target.value))}
                      style={{ '--range-color': sector.rangeHex, '--range-pct': `${val}%` } as CSSProperties}
                      className="aqua-range w-full relative z-10 cursor-pointer"
                    />
                    {/* Repère visuel discret de la zone cible sur l'échelle 0–100 (aligné sur la course du curseur) */}
                    <div className="mx-2 relative h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800/80" aria-hidden="true">
                      <div
                        className={`absolute top-0 bottom-0 rounded-full ${sector.zoneClass}`}
                        style={{ left: `${sector.zoneStart}%`, width: `${sector.zoneWidth}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSuccess || val >= 100}
                    onClick={() => stepAllocation(sector.key, 5)}
                    aria-label={`Augmenter ${sector.label} de 5 unités`}
                    className={`${diegeticMode ? 'w-7 h-7' : 'w-8 h-8'} rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 active:scale-95 text-slate-200 flex items-center justify-center shrink-0 transition-all disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className={`flex justify-between text-[11px] text-slate-400 ${diegeticMode ? 'mt-1.5' : 'mt-2'}`}>
                  <span>{sector.targetLabel}</span>
                  {sector.powerLabel}
                </div>
              </div>
            );
          })}
        </div>

        {diegeticMode ? (
          !isSuccess ? (
            <StationCommandButton
              onClick={checkAnswer}
              tone="cyan"
              disabled={totalWaterUsed === 0}
              isError={showErrorAnim}
              label={
                showErrorAnim
                  ? 'ÉQUILIBRE NON ATTEINT'
                  : 'VERROUILLER LA NOUVELLE MATRICE'
              }
              metaBadge={`${totalWaterUsed} U · ${totalPowerMw.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} MW`}
              showEnterKey={totalWaterUsed > 0}
              hotkeyEnter
            />
          ) : (
            <StationCommandButton
              onClick={onComplete}
              tone="emerald"
              label="ARCHIVER & QUITTER"
              sublabel="Banc Innovation Lab débloqué"
              icon={<ArrowRight className="w-4 h-4 shrink-0" />}
              showEnterKey
              hotkeyEnter
            />
          )
        ) : (
          <>
            {!isSuccess && (
              <div className="flex justify-center pt-1">
                <ActionButton
                  onClick={checkAnswer}
                  disabled={totalWaterUsed === 0}
                  isError={showErrorAnim}
                  size="md"
                >
                  VERROUILLER LA NOUVELLE MATRICE
                </ActionButton>
              </div>
            )}

            <AnimatePresence>
              {isSuccess && (
                <LevelSuccessCard
                  title="ÉQUILIBRE RESTAURÉ : RÉPARTITEUR VERROUILLÉ"
                  description={`Vous avez réussi un arbitrage réaliste (${totalWaterUsed} U d'eau, ${totalPowerMw.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} MW) : couper les calculs publicitaires énergivores permet de préserver les services citoyens essentiels tout en finançant massivement le climat et la gestion de l'eau ! Dernière étape : concevoir votre propre éco-innovation.`}
                  buttonLabel="ENTRER DANS L'INNOVATION LAB (NIVEAU FINAL)"
                  onContinue={onComplete}
                />
              )}
            </AnimatePresence>
          </>
        )}
      </div>
      </MissionWorkspace>
    </>
  );

  return diegeticMode ? <div className="space-y-2">{content}</div> : <LevelShell compact>{content}</LevelShell>;
}
