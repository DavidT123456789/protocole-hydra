import React, { useState } from 'react';
import { Cpu, Server, TrendingUp, CheckCircle2, Award, ChevronRight, LockOpen } from 'lucide-react';
import TechTerm from './TechTerm';
import Collapsible from './Collapsible';
import { soundManager } from '../utils/soundManager';
import { BACK_PRIORITY } from '../utils/keyboardShortcuts';
import { useBackShortcut } from '../utils/useBackShortcut';
import GpuCostChallenge from './GpuCostChallenge';
import ReboundChallenge from './ReboundChallenge';

export type BonusMissionId = 'gpu_cost' | 'mutualization' | 'rebound';

export interface BonusOption {
  id: string;
  label: string;
  waterCostLabel: string;
  isCorrect: boolean;
  feedback: string;
}

export interface BonusStep {
  title: string;
  prompt: React.ReactNode;
  contextBox?: React.ReactNode;
  options: BonusOption[];
}

export interface BonusMissionDef {
  id: BonusMissionId;
  badgeTitle: string;
  title: string;
  subtitle: React.ReactNode;
  icon: typeof Cpu;
  accentClass: string;
  steps: BonusStep[];
}

export const BONUS_MISSIONS: BonusMissionDef[] = [
  {
    id: 'gpu_cost',
    badgeTitle: 'Architecte Matériel & GPU',
    title: 'Dossier #1 : Coût des Puces (GPU) & Eau Ultra-Pure',
    subtitle: (
      <>
        Dimensionner les ressources matérielles au plus juste face aux besoins municipaux et à l'<TechTerm term="Eau virtuelle">eau virtuelle</TechTerm> des usines.
      </>
    ),
    icon: Cpu,
    accentClass: 'text-emerald-400',
    steps: [
      {
        title: 'Arbitrage matériel & eau ultra-pure',
        prompt: 'La ville déploie la détection de fuites sur 50 capteurs de débit. Étudiez le cahier des charges puis validez l’architecture adaptée.',
        options: [
          {
            id: 'c',
            label: 'Déployer un modèle statistique léger sur les CPU municipaux existants',
            waterCostLabel: '0 L fabrication · 12 L/an · 43 % CPU',
            isCorrect: true,
            feedback: 'Juste dimensionnement : un modèle statistique sur les CPU municipaux déjà en place couvre le seuil requis (96 % ≥ 94 %) avec 0 L d’eau ultra-pure de fabrication (12 L/an seulement), en évitant l’achat d’un GPU neuf comme le refroidissement continu d’un LLM cloud 24h/24.'
          }
        ]
      }
    ]
  },
  {
    id: 'mutualization',
    badgeTitle: 'Maître de Mutualisation',
    title: 'Dossier #2 : Mutualisation & Planning Nocturne',
    subtitle: (
      <>
        Partager un seul serveur en créneaux décalés pour tripler son taux d’utilisation réel et éviter de fabriquer des machines sous-exploitées.
      </>
    ),
    icon: Server,
    accentClass: 'text-sky-400',
    steps: [
      {
        title: 'Mutualisation serveur & créneaux nocturnes',
        prompt: 'Trois bâtiments municipaux lancent chacun une prévision de 2 h par nuit. Choisissez l’infrastructure puis planifiez les créneaux sans conflit avant chaque ouverture.',
        options: [
          {
            id: 'b',
            label: 'Partager un seul serveur en créneaux nocturnes décalés sans conflit',
            waterCostLabel: '1 200 L UPW · 25 % d’utilisation',
            isCorrect: true,
            feedback: 'Mutualisation sobre : planifier les 3 tâches de 2 h en créneaux décalés sur un seul serveur partagé triple son taux d’utilisation réel (6 h/24 h, soit 25 % contre 8 % sur 3 serveurs isolés) et évite la fabrication de 2 serveurs, soit 2 400 L d’eau ultra-pure économisés.'
          }
        ]
      }
    ]
  },
  {
    id: 'rebound',
    badgeTitle: 'Veilleur Anti-Rebond',
    title: 'Dossier #3 : L\'Effet Rebond (Paradoxe de Jevons)',
    subtitle: (
      <>
        Comprendre pourquoi rendre une <TechTerm term="IA">IA</TechTerm> plus rapide ou moins chère peut paradoxalement augmenter la consommation totale d'eau.
      </>
    ),
    icon: TrendingUp,
    accentClass: 'text-cyan-400',
    steps: [
      {
        title: 'Effet rebond (paradoxe de Jevons) & garde-fous',
        prompt: 'Une nouvelle puce divise par 5 l’eau par image (12 mL → 2,4 mL), mais les usages explosent (×10). Réglez les disjoncteurs de gouvernance d’HYDRA pour passer sous 6 000 L/mois.',
        options: [
          {
            id: 'b',
            label: 'Coupler la puce ×5 à un déclenchement sur demande, des quotas mensuels et des alertes de dérive visibles',
            waterCostLabel: '3 600 L/mois (-70 %)',
            isCorrect: true,
            feedback: 'Effet rebond maîtrisé : sans garde-fous, diviser le coût unitaire par 5 tout en multipliant les usages par 10 fait doubler la facture d’eau (24 000 L/mois contre 12 000 L). Couper la génération automatique et ajouter quotas + alertes visibles ramène la consommation à 3 600 L/mois (-70 %).'
          }
        ]
      }
    ]
  }
];

interface BonusMissionsProps {
  completedMissions: BonusMissionId[];
  onCompleteMission: (id: BonusMissionId) => void;
}

export default function BonusMissions({ completedMissions, onCompleteMission }: BonusMissionsProps) {
  const [activeMissionId, setActiveMissionId] = useState<BonusMissionId | null>(null);

  const activeMission = BONUS_MISSIONS.find(m => m.id === activeMissionId) || null;

  useBackShortcut(
    () => setActiveMissionId(null),
    activeMissionId !== null,
    BACK_PRIORITY.PAGE
  );

  const openMission = (id: BonusMissionId) => {
    soundManager.playClick();
    setActiveMissionId(id);
  };

  return (
    <div className="max-w-3xl mx-auto mt-6 mb-5 text-left bg-slate-950/82 backdrop-blur-xl border border-cyan-500/30 rounded-2xl p-4 sm:p-5 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-slate-800 pb-3">
        <div>
          <h3 className="text-sm sm:text-base font-black text-cyan-300 uppercase tracking-widest flex items-center gap-2">
            <LockOpen className="w-4 h-4 text-emerald-400" />
            Dossiers Classifiés (Défis Bonus)
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 font-sans">
            Chronomètre arrêté ! Relevez ces mini-défis rapides pour débloquer les badges d'agent élite sur votre dossier.
          </p>
        </div>
        <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
          {completedMissions.length} / {BONUS_MISSIONS.length} validés
        </span>
      </div>

      {/* Mission selector cards */}
      <div className="grid sm:grid-cols-3 gap-3">
        {BONUS_MISSIONS.map((mission) => {
          const Icon = mission.icon;
          const isDone = completedMissions.includes(mission.id);
          const isOpen = activeMissionId === mission.id;
          return (
            <button
              key={mission.id}
              type="button"
              onClick={() => openMission(mission.id)}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col gap-2 ${
                isDone
                  ? 'bg-emerald-950/30 border-emerald-500/40 hover:border-emerald-400'
                  : isOpen
                  ? 'bg-cyan-950/40 border-cyan-400'
                  : 'bg-slate-900/70 border-slate-800 hover:border-cyan-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 shrink-0 ${mission.accentClass}`} />
                  <span className="font-bold text-xs sm:text-sm text-white">{mission.title}</span>
                </div>
                {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              </div>
              <p className="text-xs text-slate-400 font-sans leading-relaxed">{mission.subtitle}</p>
              <div className="mt-auto pt-1 flex items-center justify-between text-[11px] font-mono">
                <span className={isDone ? 'text-emerald-400 font-bold flex items-center gap-1' : 'text-cyan-400'}>
                  {isDone ? (
                    <>
                      <Award className="w-3.5 h-3.5" /> {mission.badgeTitle}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      Lancer le défi
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Challenge Panel */}
      <Collapsible isOpen={Boolean(activeMission)} innerClassName="mt-4">
        {activeMission?.id === 'gpu_cost' || activeMission?.id === 'mutualization' ? (
          <GpuCostChallenge
            key={`bonus-panel-${activeMission.id}`}
            mode={activeMission.id}
            variant="panel"
            completionButtonLabel="Débloquer le badge"
            onComplete={() => {
              onCompleteMission(activeMission.id);
              setActiveMissionId(null);
            }}
            onClosePanel={() => setActiveMissionId(null)}
          />
        ) : activeMission?.id === 'rebound' ? (
          <ReboundChallenge
            key="bonus-panel-rebound"
            variant="panel"
            completionButtonLabel="Débloquer le badge"
            onComplete={() => {
              onCompleteMission('rebound');
              setActiveMissionId(null);
            }}
            onClosePanel={() => setActiveMissionId(null)}
          />
        ) : null}
      </Collapsible>
    </div>
  );
}
