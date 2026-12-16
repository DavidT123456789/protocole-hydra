import { createContext, useContext } from 'react';

export interface NaiaHintContextValue {
  level: number;
  isHintOpen: boolean;
  setIsHintOpen: (open: boolean) => void;
  objectiveText: string;
  setObjectiveText: (text: string) => void;
  isMuted?: boolean;
  discoveredTermsSet?: ReadonlySet<string>;
}

export const NaiaHintContext = createContext<NaiaHintContextValue | null>(null);

export function useNaiaHints() {
  return useContext(NaiaHintContext);
}

export interface StationNaiaDockContextValue {
  dockContainer: HTMLDivElement | null;
  headerActionContainer?: HTMLDivElement | null;
  isLocked: boolean;
  dockPlacement?: 'top' | 'left';
}

export const StationNaiaDockContext = createContext<StationNaiaDockContextValue | null>(null);

export function useStationNaiaDock() {
  return useContext(StationNaiaDockContext);
}
