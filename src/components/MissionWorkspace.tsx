import React, { useEffect, useMemo } from 'react';
import { Target, CheckCircle2 } from 'lucide-react';
import HydraLog, { type HydraLogData } from './HydraLog';
import { useNaiaHints } from './NaiaContext';

function extractNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode; term?: string }>(node)) {
    if (node.props?.children) return extractNodeText(node.props.children);
    if (typeof node.props?.term === 'string') return node.props.term;
  }
  return '';
}

function extractChipsText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node).trim();
  if (Array.isArray(node)) {
    return node.map(extractChipsText).filter(Boolean).join(', ');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    if (node.type === React.Fragment) {
      return extractChipsText(node.props.children);
    }
    return extractNodeText(node).replace(/\s+/g, ' ').trim();
  }
  return '';
}

interface MissionWorkspaceProps {
  children: React.ReactNode;
  hydra?: HydraLogData | null;
  objective?: React.ReactNode;
  objectiveChips?: React.ReactNode;
  compact?: boolean;
  minimal?: boolean;
  solved?: boolean;
  objectivePosition?: 'top' | 'bottom';
  solvedObjective?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  objectiveClassName?: string;
}

/**
 * Structured technical workstation card for an active level exercise.
 * Visually separates the machine/task context (HYDRA telemetry, persistent objective,
 * and interactive controls) from NAÏA's floating companion dialogue above it.
 */
export default function MissionWorkspace({
  children,
  hydra,
  objective,
  objectiveChips,
  compact = false,
  minimal = false,
  solved = false,
  objectivePosition = 'top',
  solvedObjective,
  className = '',
  bodyClassName = '',
  objectiveClassName = '',
}: MissionWorkspaceProps) {
  const naiaHints = useNaiaHints();
  const setObjectiveText = naiaHints?.setObjectiveText;

  const fullObjectiveText = useMemo(() => {
    const obj = objective ? extractNodeText(objective).replace(/\s+/g, ' ').trim() : '';
    const chips = objectiveChips ? extractChipsText(objectiveChips) : '';
    if (obj && chips) {
      return /[:.!?]$/.test(obj) ? `${obj} ${chips}` : `${obj} · ${chips}`;
    }
    return obj || chips;
  }, [objective, objectiveChips]);

  useEffect(() => {
    if (!setObjectiveText) return;
    setObjectiveText(fullObjectiveText);
    return () => {
      setObjectiveText('');
    };
  }, [fullObjectiveText, setObjectiveText]);

  const hasMissionHeader = Boolean(hydra || objective);

  if (minimal) {
    const isBottom = objectivePosition === 'bottom';
    const objectiveBarClass = isBottom
      ? `shrink-0 border-t px-3.5 py-2 sm:px-5 lg:px-14 min-h-[44px] flex flex-wrap items-center gap-x-3 gap-y-1.5 transition-colors duration-300 ${
          solved
            ? 'border-emerald-400/25 bg-[#081a17]/90'
            : 'border-white/[0.09] bg-[#0a1017]/88'
        } ${objectiveClassName}`.trim()
      : `pb-2 mb-2.5 border-b border-white/[0.08] flex flex-wrap items-center gap-x-3 gap-y-2 ${objectiveClassName}`.trim();

    const objectiveBar = solved ? (
      solvedObjective ? (
        <div className={objectiveBarClass} data-testid="mission-objective-bar" data-solved="true">
          <div className="flex items-start gap-2 min-w-0 flex-1 text-xs sm:text-[13.5px] font-medium leading-snug text-emerald-100">
            <CheckCircle2
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{solvedObjective}</span>
          </div>
        </div>
      ) : null
    ) : objective ? (
      <div className={objectiveBarClass} data-testid="mission-objective-bar" data-solved="false">
        <div className="flex items-start gap-2 min-w-0 flex-1 text-xs sm:text-[13.5px] font-medium leading-snug text-slate-100">
          <Target
            className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{objective}</span>
        </div>
        {objectiveChips && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {objectiveChips}
          </div>
        )}
      </div>
    ) : null;

    return (
      <section
        aria-label="Poste de travail de la mission"
        className={`w-full ${className}`.trim()}
      >
        {isBottom ? (
          <>
            <div className={bodyClassName}>{children}</div>
            {objectiveBar}
          </>
        ) : (
          <>
            {objectiveBar}
            <div className={bodyClassName}>{children}</div>
          </>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Poste de travail de la mission"
      className={`w-full bg-[#10141c]/88 bd-chassis border border-white/[0.09] rounded-xl sm:rounded-2xl overflow-hidden ${className}`.trim()}
    >
      {hasMissionHeader && (
        <div className="bg-black/30 border-b border-white/[0.07]">
          {hydra && (
            <HydraLog
              integrated
              status={hydra.status}
              label={hydra.label}
              message={hydra.message}
            />
          )}

          {objective && (
            <div
              className={`${
                compact ? 'px-3.5 py-2.5 sm:px-6 sm:py-2.5' : 'px-3.5 py-2.5 sm:px-6 sm:py-3'
              } flex flex-wrap items-center gap-x-3 gap-y-2 ${
                hydra ? 'border-t border-white/[0.06]' : ''
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1 text-xs sm:text-[13.5px] text-slate-100 font-medium leading-snug">
                <Target
                  className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{objective}</span>
              </div>
              {objectiveChips && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {objectiveChips}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div
        className={`${
          compact
            ? 'px-3.5 py-3.5 sm:px-6 sm:py-4'
            : 'px-3.5 py-4 sm:px-6 sm:py-5'
        } ${bodyClassName}`.trim()}
      >
        {children}
      </div>
    </section>
  );
}
