export const NAIA_EMOTIONS = ['neutral', 'alert', 'happy', 'thinking', 'sad'] as const;

export type NaiaEmotion = (typeof NAIA_EMOTIONS)[number];

export interface NaiaEmotionTheme {
  // Avatar SVG & aura
  glow: string;
  dropShadow: string;
  focusDropShadow: string;
  stroke: string;
  eye: string;
  antenna: string;
  visorActiveStroke: string;
  // Identity & status tooltip
  badge: string;
  tooltipBorder: string;
  statusLabel: string;
  statusNote: string;
  // Shared label & text styling
  tag: string;
  text: string;
  // Bubble surfaces across UI contexts
  bubbleSurface: string;
  dockedSurface: string;
  roomBubbleBorder: string;
  roomUnreadCue: string;
  cinematicSurface: string;
  // Deck variant accents
  deckBorder: string;
  deckTopLine: string;
  deckDivider: string;
  deckSheen: string;
  // Audio control accents
  audioActive: string;
  audioHover: string;
  audioFocusRing: string;
}

export const NAIA_EMOTION_THEMES: Record<NaiaEmotion, NaiaEmotionTheme> = {
  neutral: {
    glow: 'bg-cyan-400/30',
    dropShadow: 'drop-shadow-[0_4px_12px_rgba(34,211,238,0.28)]',
    focusDropShadow: 'group-focus-visible:drop-shadow-[0_0_10px_rgba(34,211,238,0.95)]',
    stroke: '#22d3ee',
    eye: '#67e8f9',
    antenna: '#22d3ee',
    visorActiveStroke: 'rgba(103,232,249,0.45)',
    badge: 'text-cyan-300 bg-cyan-950/70 border-cyan-500/35',
    tooltipBorder: 'border-cyan-500/35',
    statusLabel: 'En ligne',
    statusNote:
      "Votre alliée IA : elle vous guide pour empêcher HYDRA de gaspiller l'eau de la ville.",
    tag: 'text-cyan-300',
    text: 'text-[#ece6d9]',
    bubbleSurface: 'bg-[#10141c]/88 bd-chassis border-cyan-400/35',
    dockedSurface: 'bg-[#10141c]/88 bd-chassis border-cyan-400/30',
    roomBubbleBorder: 'border-cyan-400/40',
    roomUnreadCue: 'border-cyan-400/50 text-cyan-200',
    cinematicSurface: 'bg-[#10141c]/88 bd-chassis border-cyan-400/35',
    deckBorder: 'border-cyan-400/30',
    deckTopLine: 'via-cyan-400/55',
    deckDivider: 'border-cyan-400/15',
    deckSheen: 'bg-[radial-gradient(ellipse_at_top_left,rgba(34,211,238,0.06),transparent_55%)]',
    audioActive: 'text-cyan-300 bg-cyan-500/15',
    audioHover: 'hover:text-cyan-200',
    audioFocusRing: 'focus-visible:ring-cyan-400/70',
  },
  alert: {
    glow: 'bg-amber-400/35',
    dropShadow: 'drop-shadow-[0_4px_12px_rgba(245,158,11,0.32)]',
    focusDropShadow: 'group-focus-visible:drop-shadow-[0_0_10px_rgba(245,158,11,0.95)]',
    stroke: '#f59e0b',
    eye: '#fbbf24',
    antenna: '#ef4444',
    visorActiveStroke: 'rgba(251,191,36,0.48)',
    badge: 'text-amber-300 bg-amber-950/70 border-amber-500/40',
    tooltipBorder: 'border-amber-500/40',
    statusLabel: 'Attention',
    statusNote: 'Une erreur a été détectée : lisez son message pour corriger le tir.',
    tag: 'text-amber-300',
    text: 'text-amber-50',
    bubbleSurface: 'bg-[#181410]/90 bd-chassis border-amber-400/45',
    dockedSurface: 'bg-[#181410]/90 bd-chassis border-amber-400/45',
    roomBubbleBorder: 'border-amber-400/45',
    roomUnreadCue: 'border-amber-400/50 text-amber-200',
    cinematicSurface: 'bg-[#181410]/90 bd-chassis border-amber-400/40',
    deckBorder: 'border-amber-400/35',
    deckTopLine: 'via-amber-400/60',
    deckDivider: 'border-amber-400/20',
    deckSheen: 'bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.06),transparent_55%)]',
    audioActive: 'text-amber-300 bg-amber-500/15',
    audioHover: 'hover:text-amber-200',
    audioFocusRing: 'focus-visible:ring-amber-400/70',
  },
  happy: {
    glow: 'bg-emerald-400/30',
    dropShadow: 'drop-shadow-[0_4px_12px_rgba(16,185,129,0.3)]',
    focusDropShadow: 'group-focus-visible:drop-shadow-[0_0_10px_rgba(16,185,129,0.95)]',
    stroke: '#10b981',
    eye: '#34d399',
    antenna: '#34d399',
    visorActiveStroke: 'rgba(52,211,153,0.45)',
    badge: 'text-emerald-300 bg-emerald-950/70 border-emerald-500/40',
    tooltipBorder: 'border-emerald-500/40',
    statusLabel: 'Bravo !',
    statusNote: "Étape réussie ! Les réserves d'eau sont protégées sur ce secteur.",
    tag: 'text-emerald-300',
    text: 'text-[#ece6d9]',
    bubbleSurface: 'bg-[#101916]/90 bd-chassis border-emerald-400/40',
    dockedSurface: 'bg-[#101916]/90 bd-chassis border-emerald-400/45',
    roomBubbleBorder: 'border-emerald-400/40',
    roomUnreadCue: 'border-emerald-400/45 text-emerald-200',
    cinematicSurface: 'bg-[#101916]/90 bd-chassis border-emerald-400/40',
    deckBorder: 'border-emerald-400/30',
    deckTopLine: 'via-emerald-400/55',
    deckDivider: 'border-emerald-400/18',
    deckSheen: 'bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.06),transparent_55%)]',
    audioActive: 'text-emerald-300 bg-emerald-500/15',
    audioHover: 'hover:text-emerald-200',
    audioFocusRing: 'focus-visible:ring-emerald-400/70',
  },
  thinking: {
    glow: 'bg-indigo-400/30',
    dropShadow: 'drop-shadow-[0_4px_12px_rgba(129,140,248,0.3)]',
    focusDropShadow: 'group-focus-visible:drop-shadow-[0_0_10px_rgba(129,140,248,0.95)]',
    stroke: '#818cf8',
    eye: '#a5b4fc',
    antenna: '#c084fc',
    visorActiveStroke: 'rgba(165,180,252,0.48)',
    badge: 'text-indigo-300 bg-indigo-950/70 border-indigo-500/40',
    tooltipBorder: 'border-indigo-500/40',
    statusLabel: 'Indice',
    statusNote: "Elle vous partage une piste pour vous aider à résoudre l'énigme.",
    tag: 'text-indigo-300',
    text: 'text-indigo-50/95',
    bubbleSurface: 'bg-[#131520]/90 bd-chassis border-indigo-400/45',
    dockedSurface: 'bg-[#131520]/90 bd-chassis border-indigo-400/45',
    roomBubbleBorder: 'border-indigo-400/45',
    roomUnreadCue: 'border-indigo-400/50 text-indigo-200',
    cinematicSurface: 'bg-[#131520]/90 bd-chassis border-indigo-400/40',
    deckBorder: 'border-indigo-400/35',
    deckTopLine: 'via-indigo-400/60',
    deckDivider: 'border-indigo-400/20',
    deckSheen: 'bg-[radial-gradient(ellipse_at_top_left,rgba(129,140,248,0.07),transparent_55%)]',
    audioActive: 'text-indigo-300 bg-indigo-500/15',
    audioHover: 'hover:text-indigo-200',
    audioFocusRing: 'focus-visible:ring-indigo-400/70',
  },
  sad: {
    glow: 'bg-slate-400/24',
    dropShadow: 'drop-shadow-[0_4px_12px_rgba(148,163,184,0.26)]',
    focusDropShadow: 'group-focus-visible:drop-shadow-[0_0_10px_rgba(148,163,184,0.9)]',
    stroke: '#94a3b8',
    eye: '#cbd5e1',
    antenna: '#93c5fd',
    visorActiveStroke: 'rgba(148,163,184,0.48)',
    badge: 'text-slate-300 bg-slate-900/80 border-slate-400/40',
    tooltipBorder: 'border-slate-400/40',
    statusLabel: 'Inquiète',
    statusNote: "Les réserves d'eau baissent : elle compte sur vous pour protéger le bassin.",
    tag: 'text-slate-300',
    text: 'text-slate-200/95',
    bubbleSurface: 'bg-[#12151c]/90 bd-chassis border-slate-400/40',
    dockedSurface: 'bg-[#12151c]/90 bd-chassis border-slate-400/40',
    roomBubbleBorder: 'border-slate-400/45',
    roomUnreadCue: 'border-slate-400/50 text-slate-200',
    cinematicSurface: 'bg-[#12151c]/90 bd-chassis border-slate-400/40',
    deckBorder: 'border-slate-400/35',
    deckTopLine: 'via-slate-400/55',
    deckDivider: 'border-slate-400/20',
    deckSheen: 'bg-[radial-gradient(ellipse_at_top_left,rgba(148,163,184,0.06),transparent_55%)]',
    audioActive: 'text-slate-200 bg-slate-400/15',
    audioHover: 'hover:text-slate-200',
    audioFocusRing: 'focus-visible:ring-slate-400/70',
  },
};

export function getNaiaEmotionTheme(emotion: NaiaEmotion = 'neutral'): NaiaEmotionTheme {
  return NAIA_EMOTION_THEMES[emotion] ?? NAIA_EMOTION_THEMES.neutral;
}
