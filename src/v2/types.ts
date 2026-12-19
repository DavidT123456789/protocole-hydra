import type { RoomWaterFlowConfig } from './utils/pipeWaterFlowMath';
import type { RoomVfxEmitterConfig } from './utils/roomVfxMath';
import type { RoomDustZoneConfig } from './utils/roomDustMath';
import type { NaiaEmotion } from '../utils/naiaTheme';

export type PlayableLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type RoomId = 'salle1' | 'salle2' | 'salle3' | 'salle4';
export type StationThemeVariant =
  | 'tablet'
  | 'valves'
  | 'holotable'
  | 'datacenter'
  | 'workbench'
  | 'thermal'
  | 'governance'
  | 'charter'
  | 'agritech'
  | 'symbiose'
  | 'lab';
export type HydraTone = 'hostile' | 'warning' | 'synced';
export type RoomAmbienceMode = 'pumping' | 'datacenter' | 'governance' | 'symbiose' | 'calm';

export type CinematicSpeaker = 'naia' | 'hydra' | 'narrator';
export type CinematicCameraMotion = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';
export type NaiaPortraitEmotion = NaiaEmotion;

export interface ParallaxDollyLayerConfig {
  /** Surplus d'échelle à progress = 1 (scale = 1 + zoomDelta * p) */
  zoomDelta: number;
  /** Translation horizontale en % à progress = 1 */
  shiftXPct?: number;
  /** Translation verticale en % à progress = 1 (positif = descente pour simuler le survol) */
  shiftYPct?: number;
  /** Seuil [0..1] de début de fondu de sortie */
  fadeOutStart?: number;
  /** Seuil [0..1] où l'opacité atteint 0 */
  fadeOutEnd?: number;
}

export interface ParallaxLayer {
  id: string;
  src: string;
  depth: number;
  scale?: number;
  opacity?: number;
  className?: string;
  dolly?: ParallaxDollyLayerConfig;
}

export interface CinematicSlide {
  id: string;
  imageUrl: string;
  fallbackImageUrl?: string;
  layers?: ParallaxLayer[];
  speaker: CinematicSpeaker;
  hydraTone?: 'hostile' | 'synced';
  emotion?: NaiaPortraitEmotion;
  speakerLabel: string;
  text: string;
  camera: CinematicCameraMotion;
}

export type InventoryItemKind = 'key' | 'clue' | 'lore';

export type DepthLayerId = 'far' | 'mid' | 'near' | 'fore';

export interface RoomDepthPlane {
  id: DepthLayerId;
  /** Facteur de parallaxe relatif (ex: far=0.25, mid=0.60, near=1.0) */
  depth: number;
  /** Visuel du plan en état alerte (RGBA transparent natif pour mid/near) */
  alertSrc: string;
  /** Visuel du plan en état stabilisé (RGBA transparent natif pour mid/near) */
  stabilizedSrc: string;
  /** Échelle d'overscan optionnelle (sinon calculée automatiquement) */
  scale?: number;
}

export interface ItemSceneProp {
  /** Plan de profondeur auquel le sprite posé est soudé (zéro glissement parallaxe) */
  layer: DepthLayerId;
  /** Position horizontale du coin haut-gauche en % dans le conteneur 16:9 */
  left: number;
  /** Position verticale du coin haut-gauche en % dans le conteneur 16:9 */
  top: number;
  /** Largeur du sprite posé en % */
  width: number;
  /** Hauteur du sprite posé en % */
  height: number;
  /** Sprite RGBA transparent natif (perspective exacte + ombre de contact douce) */
  src: string;
  /** Variante optionnelle en état stabilisé si l'ambiance lumineuse diffère */
  stabilizedSrc?: string;
  /** Rotation légère optionnelle en degrés */
  rotateDeg?: number;
  /** Teinte du halo au survol avant collecte */
  hoverGlow?: 'cyan' | 'amber';
  /** ID d'un contenant ouvrable (ex: tiroir) qui doit être ouvert pour afficher ce sprite */
  containedIn?: string;
}

export interface RoomInteractiveContainer {
  id: string;
  label: string;
  closedSubtitle: string;
  openSubtitle: string;
  layer: DepthLayerId;
  /** Visuel plein cadre RGBA du plan lorsqu'il est ouvert */
  openPlaneSrc: string;
  /** Polygone CSS (clip-path) correspondant à l'ouverture fixe du caisson */
  apertureClipPath: string;
  /** Polygone CSS (clip-path) du fond sombre du caisson masquant le tiroir fermé peint dessous */
  cavityClipPath?: string;
  /** Décalage (% de la scène 16:9) pour rétracter openPlaneSrc en position fermée */
  closedOffsetPct: { x: number; y: number };
  /** Décalage (% de la scène 16:9) en position complètement ouverte (défaut {x: 0, y: 0}) */
  openOffsetPct?: { x: number; y: number };
  /** Fraction [0..1] de la course du tiroir révélée lors du survol / scan */
  peekProgress: number;
  /** Filtre CSS optionnel pour harmoniser la colorimétrie du sprite avec le bureau */
  colorMatchFilter?: string;
  /** Variante du filtre CSS au survol / scan (tout en conservant l'accord colorimétrique) */
  hoverColorMatchFilter?: string;
  /** Stage minimal à partir duquel le plan du contenant passe en éclairage stabilisé (défaut: maxStage) */
  stabilizedMinStage?: number;
  /** Filtre CSS optionnel lorsque le décor est stabilisé */
  stabilizedColorMatchFilter?: string;
  /** Variante du filtre CSS au survol / scan en état stabilisé */
  stabilizedHoverColorMatchFilter?: string;
  /** Calibration géométrique CSS optionnelle sur le sprite (ex: correction hauteur/pente en perspective) */
  spriteTransform?: string;
  /** Origine CSS de spriteTransform (ex: '41.2% 88.8%') */
  spriteTransformOrigin?: string;
  /** Zone cliquable quand le contenant est fermé (% de la scène 16:9) */
  closedHitbox: { x: number; y: number; width: number; height: number };
  /** Zone cliquable quand ouvert avec un objet non collecté dedans (poignée/façade) */
  openWithItemHitbox: { x: number; y: number; width: number; height: number };
  /** Zone cliquable quand ouvert et vide */
  openEmptyHitbox: { x: number; y: number; width: number; height: number };
  /** Objets dissimulés à l'intérieur */
  containedItemIds: string[];
}

export interface InventoryItem {
  id: string;
  name: string;
  shortLabel: string;
  kind: InventoryItemKind;
  /** Sprite transparent fidèle au décor (HUD, animation d'envol, modale d'inspection) */
  spriteUrl?: string;
  /** Architecture inversée : sprite RGBA posé sur un décor nativement vide, retiré au clic */
  sceneProp?: ItemSceneProp;
  searchClue: string;
  summary: string;
  detail: string;
  /** Annotation en marge (ex. note manuscrite ou référence de coffre secret), affichée en encart dédié dans l'inspection */
  marginNote?: string;
  relatedLevel?: PlayableLevel;
  hintTip?: string;
  glossaryTerms?: string[];
  /** Libellé du bouton d'action lors du déverrouillage d'un terminal par un objet clé */
  useActionLabel?: string;
  /** Libellé discret affiché dans l'en-tête du terminal une fois l'objet clé validé */
  activeBadgeLabel?: string;
  /** Portrait redressé du détenteur d'un badge d'accès (affiché sur l'écran biométrique du terminal) */
  holderPortraitUrl?: string;
  /** Nom du détenteur affiché sur l'écran d'identification du terminal */
  holderName?: string;
  /** Rôle / accréditation affiché sur l'écran d'identification du terminal */
  holderRole?: string;
  /** Message court de NAÏA affiché pendant que le terminal attend le scan de cet objet clé */
  gateLockedMessage?: string;
  /** Micro-réaction de NAÏA affichée pendant le scan de l'objet clé juste avant l'ouverture */
  gateScanningMessage?: string;
}

export interface StabilizationReport {
  level: PlayableLevel;
  title: string;
  stationLabel: string;
  summary: string;
  glossaryTerms: string[];
}

export type HotspotKind = 'item' | 'puzzle' | 'exit';

export interface ScreenDeskReflectionConfig {
  /** 3 source screen corners [bottomLeft, bottomRight, topLeft] in 0..100% of the 16:9 plane */
  sourceTriangle: [[number, number], [number, number], [number, number]];
  /** Matching 3 reflected corners on the surface [bottomLeft, bottomRight, topLeft] in 0..100% */
  targetTriangle: [[number, number], [number, number], [number, number]];
  /** Clipping polygon in 0..100% keeping the reflection strictly on the tabletop */
  clipPolygonPoints: string;
  /** Linear fade gradient endpoints [nearDevice, farEdge] in 0..100% */
  fadeStart: [number, number];
  fadeEnd: [number, number];
  /** Optional source sprite aspect ratio (defaults to hoverScreenQuad.sourceAspectRatio or 16/9) */
  sourceAspectRatio?: number;
}

export interface RoomHotspot {
  id: string;
  label: string;
  subtitle: string;
  kind: HotspotKind;
  /** Plan de profondeur auquel la zone cliquable est soudée en parallaxe 2.5D */
  layer?: DepthLayerId;
  /** Position horizontale en % dans le conteneur 16:9 verrouillé */
  x: number;
  /** Position verticale en % dans le conteneur 16:9 verrouillé */
  y: number;
  /** Largeur de la zone interactive en % */
  width?: number;
  /** Hauteur de la zone interactive en % */
  height?: number;
  /** ID d'objet collecté si kind === 'item' */
  itemId?: string;
  /** Numéro de niveau si kind === 'puzzle' */
  puzzleLevel?: PlayableLevel;
  /** Variante diégétique du poste si kind === 'puzzle' */
  stationVariant?: StationThemeVariant;
  /** ID d'objet éventuellement requis (hors mode enseignant) */
  requiresItemId?: string;
  /** Niveau minimum requis pour afficher/activer l'objectif */
  unlockAtLevel?: PlayableLevel;
  /** ID d'un contenant ouvrable (ex: tiroir) qui doit être ouvert pour activer cette zone */
  containedIn?: string;
  /** Quadrilatère en perspective (coordonnées % 0..100) pour animer directement la vitre d'un écran au survol */
  hoverScreenQuad?: {
    clipPath: string;
    points: string;
    /** Ratio natif (largeur/hauteur) du sprite plein cadre associé pour caler l'overlay SVG en object-cover (xMidYMid slice) */
    sourceAspectRatio?: number;
    /** Rayon d'arrondi des coins en unités % X du viewBox (largeur du sprite), pour épouser les biseaux arrondis */
    cornerRadius?: number;
  };
  /** Sprites plein cadre RGBA (object-cover) soudés au plan pour changer réellement l'état d'un écran physique */
  screenStates?: {
    offSrc: string;
    lockedHoverSrc: string;
    activeSrc: string;
    completedSrc: string;
  };
  /** Géométrie optionnelle pour projeter le reflet miroir de l'écran actif sur la surface sous l'appareil */
  deskReflection?: ScreenDeskReflectionConfig;
}

export type HotspotStatus =
  | 'active-objective'
  | 'available'
  | 'locked'
  | 'completed'
  | 'collected';

export interface RoomState {
  currentLevel: PlayableLevel;
  roomCompleted: boolean;
  collectedItems: string[];
  isDevMode: boolean;
}

export interface Act1RoomState {
  currentLevel: 1 | 2 | 3;
  act1Completed: boolean;
  collectedItems: string[];
  isDevMode: boolean;
}

export interface StageRevealMask {
  minStage: number;
  maskImage: string;
  /** Plans de profondeur concernés par ce masque de révélation (tous si omis) */
  layers?: DepthLayerId[];
  glow?: {
    left: string;
    top: string;
    sizeClass: string;
    colorClass: string;
    layer?: DepthLayerId;
  };
}

export interface StageAmbientEffect {
  left: string;
  top: string;
  sizeClass: string;
  delay: string;
  duration: string;
  kind: 'steam' | 'sunray';
  /** Plan de profondeur auquel l'effet ambiant est rattaché */
  layer?: DepthLayerId;
  /** Si défini, l'effet disparaît dès que stage >= fadeOutAtStage */
  fadeOutAtStage?: number;
  /** Si défini, l'effet apparaît dès que stage >= fadeInAtStage */
  fadeInAtStage?: number;
}

export interface StageBeacon {
  left: string;
  top: string;
  sizeClass: string;
  resolveAtStage: number;
  /** Plan de profondeur auquel la balise lumineuse est rattachée */
  layer?: DepthLayerId;
  alertClass?: string;
  resolvedClass?: string;
  pulseOnAlert?: boolean;
}

export interface StageVisualConfig {
  altText: string;
  maxStage: number;
  globalCrossfadeByStage: number[];
  revealMasks: StageRevealMask[];
  ambientEffects: StageAmbientEffect[];
  /** Painted GPU/CSS sprite VFX emitters (steam jets, vapor plumes, water spray, floor splash) */
  spriteVfx?: RoomVfxEmitterConfig[];
  /** Pure CSS/GPU suspended dust motes welded to 2.5D depth planes */
  dustZones?: RoomDustZoneConfig[];
  /** WebGL dual-phase flow-map water animation inside painted glass pipe tubes */
  waterFlow?: RoomWaterFlowConfig;
  /** Subtle continuous layer motion (e.g. holotable hologram floating in both alert and stabilized states) */
  animatedLayers?: Partial<Record<DepthLayerId, 'holo-float'>>;
  beacons: StageBeacon[];
  pulseTargets: Record<number, { x: string; y: string }>;
  pulseTone?: 'cyan' | 'emerald';
}
