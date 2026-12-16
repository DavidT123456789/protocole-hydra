import type { ActId } from '../constants';
import type { StationThemeVariant } from '../v2/types';

/**
 * Single source of truth for Protocole Hydra's unified "BD 2.5D Eco-Industrial" UI chrome.
 * Uses matte cast-iron / brushed-steel surfaces, crisp dark ink outlines (#05070b),
 * and subtle brass/copper/emerald metallic trims matched to each Act's room materials.
 */
export const UI_SURFACES = {
  /** Minimalist floating HUD cluster (clean dark charcoal, whisper-quiet hairline) */
  hudCluster:
    'bd-hud-plate border border-white/[0.08]',
  /** Floating dropdowns, popovers, and compact technical panels (frosted dark obsidian) */
  popover:
    'bg-[#0e121a]/86 bd-chassis border border-white/[0.11]',
  /** Compact floating tooltips (HUD, glossary terms, inventory) */
  tooltip:
    'bg-[#0e121a]/88 bd-chassis border border-white/[0.12]',
  /** Full modal dialogs (Glossary, Teacher Kit, Teacher Access, Reports, Items) */
  modal:
    'bg-[#10141c]/88 bd-chassis border border-white/[0.11]',
  /** Modal backdrop scrim */
  modalBackdrop: 'bg-[#05080d]/78',
  /** Subtle recessed inner plate inside technical modals */
  card: 'bg-white/[0.04] border border-white/[0.08]',
  /** Quiet / secondary recessed container (locked terms, collapsed optional blocks) */
  cardMuted: 'bg-black/30 border border-white/[0.06]',
  /** Segmented filter / format switcher track */
  segmentedTrack:
    'inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-black/40 border border-white/[0.08]',
  /** Primary neutral secondary action button (Close, Print/PDF) */
  secondaryButton:
    'bg-white/[0.07] hover:bg-white/[0.13] text-slate-100 border border-white/[0.10] hover:border-white/[0.20] transition-colors cursor-pointer',
  /** Quiet tertiary action button inside menus */
  subtleButton:
    'bg-white/[0.05] hover:bg-white/[0.10] text-slate-200 hover:text-white border border-white/[0.09] hover:border-white/[0.18] transition-colors cursor-pointer',
  /** Standard modal close icon button */
  iconCloseButton:
    'w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer',
} as const;

export interface ActMaterialTheme {
  actId: ActId;
  materialName: string;
  hudBorderClass: string;
  dockBorderClass: string;
  accentLineHex: string;
}

export const ACT_MATERIAL_THEMES: Record<ActId, ActMaterialTheme> = {
  1: {
    actId: 1,
    materialName: 'Fonte & Cuivre patiné',
    hudBorderClass: 'border-white/[0.08]',
    dockBorderClass: 'border-white/[0.08]',
    accentLineHex: '#cf9757',
  },
  2: {
    actId: 2,
    materialName: 'Acier froid & Laiton technique',
    hudBorderClass: 'border-white/[0.08]',
    dockBorderClass: 'border-white/[0.08]',
    accentLineHex: '#67b7d8',
  },
  3: {
    actId: 3,
    materialName: 'Ardoise, Noyer & Laiton brossé',
    hudBorderClass: 'border-white/[0.08]',
    dockBorderClass: 'border-white/[0.08]',
    accentLineHex: '#d4af64',
  },
  4: {
    actId: 4,
    materialName: 'Bois clair, Bronze & Solarpunk',
    hudBorderClass: 'border-white/[0.08]',
    dockBorderClass: 'border-white/[0.08]',
    accentLineHex: '#64c79c',
  },
};

export function getActMaterialTheme(actId: ActId | null | undefined): ActMaterialTheme {
  if (actId && actId in ACT_MATERIAL_THEMES) {
    return ACT_MATERIAL_THEMES[actId];
  }
  return ACT_MATERIAL_THEMES[1];
}

export interface StationIllustratedBezel {
  src: string;
  frameClass: string;
  bayClass: string;
  bayBg: string;
  desktopContainerWidth: string;
  naiaDockPlacement?: 'top' | 'left';
  /** Optical top offset on lg+ so left-docked NAÏA aligns with the inner console screen header */
  naiaLeftOffsetClass?: string;
}

export interface StationChassisTheme {
  actId: ActId;
  frameBg: string;
  headerBg: string;
  border: string;
  topTrim: string;
  rivetColor: string;
  maxWidth: string;
  naiaDockPlacement?: 'top' | 'left';
  illustratedBezel?: StationIllustratedBezel;
}

const TABLET_BEZEL: StationIllustratedBezel = {
  src: '/v2/instruments/console-tablet-frame.webp?v=5',
  frameClass: 'bd-bezel-tablet',
  bayClass: 'bd-bezel-bay-tablet',
  bayBg: 'lg:bg-[#0b1017]/96',
  desktopContainerWidth: 'max-w-5xl lg:max-w-[1440px]',
  naiaDockPlacement: 'left',
  naiaLeftOffsetClass: 'lg:mt-[clamp(56px,8.5dvh,80px)]',
};

const HOLOTABLE_BEZEL: StationIllustratedBezel = {
  src: '/v2/instruments/console-holotable-slate-4x3.webp',
  frameClass: 'bd-bezel-holotable',
  bayClass: 'bd-bezel-bay-holotable',
  bayBg: 'lg:bg-transparent',
  desktopContainerWidth: 'max-w-5xl lg:max-w-[1360px]',
  naiaDockPlacement: 'left',
  naiaLeftOffsetClass: 'lg:mt-[clamp(68px,10.5dvh,92px)]',
};

const TELEMETRY_CONSOLE_BEZEL: StationIllustratedBezel = {
  src: '/v2/instruments/console-telemetry-frame.webp',
  frameClass: 'bd-bezel-telemetry',
  bayClass: 'bd-bezel-bay-telemetry',
  bayBg: 'lg:bg-[#14181e]/95',
  desktopContainerWidth: 'max-w-5xl lg:max-w-[1680px]',
  naiaDockPlacement: 'left',
  naiaLeftOffsetClass: 'lg:mt-[clamp(68px,10.5dvh,92px)]',
};

const AUDIT_DESK_BEZEL: StationIllustratedBezel = {
  src: '/v2/instruments/console-audit-desk.webp',
  frameClass: 'bd-bezel-audit',
  bayClass: 'bd-bezel-bay-audit',
  bayBg: 'lg:bg-[#191f22]/92',
  desktopContainerWidth: 'max-w-5xl lg:max-w-[1580px]',
  naiaDockPlacement: 'left',
  naiaLeftOffsetClass: 'lg:mt-[clamp(96px,14.5dvh,136px)]',
};

const SYMBIOSE_BENCH_BEZEL: StationIllustratedBezel = {
  src: '/v2/instruments/console-symbiose-bench.webp',
  frameClass: 'bd-bezel-symbiose',
  bayClass: 'bd-bezel-bay-symbiose',
  bayBg: 'lg:bg-[#1a2923]/90',
  desktopContainerWidth: 'max-w-6xl lg:max-w-[1600px]',
  naiaDockPlacement: 'left',
  naiaLeftOffsetClass: 'lg:mt-[clamp(96px,14.5dvh,136px)]',
};

const STATION_VARIANT_MAP: Record<StationThemeVariant, StationChassisTheme> = {
  // Acte I · Station de Pompage (fonte sombre & cuivre/laiton)
  tablet: {
    actId: 1,
    frameBg: 'bg-[#0d1219]/92',
    headerBg: 'bg-[#131922]/92 border-[#cf9757]/24',
    border: 'border-[#cf9757]/38',
    topTrim: 'via-[#e0ab6c]/65',
    rivetColor: '#b98952',
    maxWidth: 'max-w-5xl',
    naiaDockPlacement: 'left',
    illustratedBezel: TABLET_BEZEL,
  },
  valves: {
    actId: 1,
    frameBg: 'bg-[#14171c]/90',
    headerBg: 'bg-[#1c1f25]/90 border-[#d39552]/28',
    border: 'border-[#d39552]/42',
    topTrim: 'via-[#e5ab68]/70',
    rivetColor: '#c78c4b',
    maxWidth: 'max-w-5xl',
    naiaDockPlacement: 'left',
  },
  holotable: {
    actId: 1,
    frameBg: 'bg-[#0b131c]/92',
    headerBg: 'bg-[#111c27]/92 border-[#66b8d9]/26',
    border: 'border-[#66b8d9]/36',
    topTrim: 'via-[#7dd3fc]/60',
    rivetColor: '#7ea8bd',
    maxWidth: 'max-w-5xl',
    illustratedBezel: HOLOTABLE_BEZEL,
  },
  // Acte II · Cœur Datacenter HYDRA (acier froid & laiton technique)
  datacenter: {
    actId: 2,
    frameBg: 'bg-[#10161e]/90',
    headerBg: 'bg-[#161f2a]/90 border-[#67b7d8]/26',
    border: 'border-[#67b7d8]/36',
    topTrim: 'via-[#67e8f9]/55',
    rivetColor: '#739db0',
    maxWidth: 'max-w-5xl',
    illustratedBezel: TELEMETRY_CONSOLE_BEZEL,
  },
  workbench: {
    actId: 2,
    frameBg: 'bg-[#15181d]/90',
    headerBg: 'bg-[#1d2128]/90 border-[#cfa05b]/28',
    border: 'border-[#cfa05b]/38',
    topTrim: 'via-[#e2b46d]/65',
    rivetColor: '#be9150',
    maxWidth: 'max-w-5xl',
    illustratedBezel: TELEMETRY_CONSOLE_BEZEL,
  },
  thermal: {
    actId: 2,
    frameBg: 'bg-[#16151b]/90',
    headerBg: 'bg-[#201c22]/90 border-[#d98c54]/28',
    border: 'border-[#d98c54]/40',
    topTrim: 'via-[#f59e0b]/60',
    rivetColor: '#c9804a',
    maxWidth: 'max-w-5xl',
    illustratedBezel: TELEMETRY_CONSOLE_BEZEL,
  },
  // Acte III · Salle de Gouvernance & Audit (ardoise, noyer & laiton brossé)
  governance: {
    actId: 3,
    frameBg: 'bg-[#141720]/90',
    headerBg: 'bg-[#1b1f2b]/90 border-[#d4af64]/28',
    border: 'border-[#d4af64]/38',
    topTrim: 'via-[#e5c47c]/65',
    rivetColor: '#c2a05a',
    maxWidth: 'max-w-5xl',
    illustratedBezel: AUDIT_DESK_BEZEL,
  },
  charter: {
    actId: 3,
    frameBg: 'bg-[#14181e]/90',
    headerBg: 'bg-[#1b2128]/90 border-[#d4af64]/32',
    border: 'border-[#d4af64]/42',
    topTrim: 'via-[#e7c985]/70',
    rivetColor: '#c9a65e',
    maxWidth: 'max-w-5xl',
    illustratedBezel: AUDIT_DESK_BEZEL,
  },
  // Acte IV · Observatoire Symbiose & Lab (bronze doré & émeraude Solarpunk)
  agritech: {
    actId: 4,
    frameBg: 'bg-[#111918]/90',
    headerBg: 'bg-[#172422]/90 border-[#5cc498]/28',
    border: 'border-[#5cc498]/38',
    topTrim: 'via-[#6ee7b7]/60',
    rivetColor: '#b99d5a',
    maxWidth: 'max-w-6xl',
    illustratedBezel: SYMBIOSE_BENCH_BEZEL,
  },
  symbiose: {
    actId: 4,
    frameBg: 'bg-[#111a1b]/90',
    headerBg: 'bg-[#172526]/90 border-[#d6a955]/30',
    border: 'border-[#d6a955]/40',
    topTrim: 'via-[#e6be72]/65',
    rivetColor: '#c59d52',
    maxWidth: 'max-w-5xl',
    illustratedBezel: SYMBIOSE_BENCH_BEZEL,
  },
  lab: {
    actId: 4,
    frameBg: 'bg-[#121a19]/90',
    headerBg: 'bg-[#192523]/90 border-[#64c79c]/32',
    border: 'border-[#64c79c]/42',
    topTrim: 'via-[#6ee7b7]/65',
    rivetColor: '#c5a059',
    maxWidth: 'max-w-6xl',
    illustratedBezel: SYMBIOSE_BENCH_BEZEL,
  },
};

export function getStationChassisTheme(
  variant: StationThemeVariant,
  isSolved = false
): StationChassisTheme {
  const base = STATION_VARIANT_MAP[variant] ?? STATION_VARIANT_MAP.tablet;
  if (!isSolved) return base;
  return {
    ...base,
    border: 'border-emerald-400/50',
    topTrim: 'via-emerald-300/75',
    rivetColor: '#34d399',
  };
}

export function getStationNaiaDockPlacement(
  theme: StationChassisTheme
): 'top' | 'left' {
  return theme.naiaDockPlacement ?? theme.illustratedBezel?.naiaDockPlacement ?? 'top';
}

export function getStationNaiaLeftOffsetClass(
  theme: StationChassisTheme
): string {
  return theme.illustratedBezel?.naiaLeftOffsetClass ?? 'lg:mt-0';
}

/**
 * Tactile matte-enameled button primitives with crisp dark inked outer contours
 * and subtle top-edge light bevels matched to the BD 2.5D eco-industrial visual bible.
 */
export const UI_BUTTONS = {
  /** Shared layout, typography, and crisp minimalist baseline for all buttons */
  base:
    'group inline-flex items-center justify-center gap-2 rounded-lg font-sans font-semibold tracking-[-0.005em] leading-none transition-colors duration-150 active:translate-y-[0.5px] cursor-pointer whitespace-nowrap select-none [&_svg]:shrink-0',
  /** Primary confirmation / launch CTA (clean emerald) */
  primary:
    'bg-emerald-600/85 hover:bg-emerald-500/90 active:bg-emerald-700 text-white border border-emerald-400/30',
  /** Primary cyan accent CTA */
  cyan:
    'bg-cyan-600/80 hover:bg-cyan-500/90 active:bg-cyan-700 text-white border border-cyan-400/30',
  /** Primary sky accent CTA */
  sky:
    'bg-sky-600/80 hover:bg-sky-500/90 active:bg-sky-700 text-white border border-sky-400/30',
  /** Primary amber accent CTA */
  amber:
    'bg-amber-600/80 hover:bg-amber-500/90 active:bg-amber-700 text-white border border-amber-400/30',
  /** Minimalist neutral primary navigation CTA (e.g. "Suivant") */
  glassPrimary:
    'bg-white/[0.11] hover:bg-white/[0.18] active:bg-white/[0.09] text-white border border-white/[0.14] hover:border-white/[0.24]',
  /** Destructive / reset action */
  danger:
    'bg-rose-600/80 hover:bg-rose-500/90 active:bg-rose-700 text-white border border-rose-400/30',
  /** Quiet neutral secondary surface */
  secondary:
    'bg-white/[0.07] hover:bg-white/[0.13] active:bg-white/[0.06] text-slate-200 hover:text-white border border-white/[0.10] hover:border-white/[0.20]',
  /** Soft borderless icon / utility button (e.g. "<" previous) */
  ghost:
    'bg-white/[0.05] hover:bg-white/[0.10] active:bg-white/[0.04] text-slate-300 hover:text-white border border-transparent',
  /** Disabled state */
  disabled:
    'bg-white/[0.04] text-slate-500 border border-white/[0.06] cursor-not-allowed active:translate-y-0',
  /** Error flash state */
  error:
    'bg-rose-900/80 text-rose-100 border border-rose-400/50 animate-shake active:translate-y-0',
} as const;
