import type { BonusMissionId } from '../../components/BonusMissions';
import type { DepthLayerId, RoomId } from '../types';

export interface SecretVaultConfig {
  id: BonusMissionId;
  roomId: RoomId;
  badgeTitle: string;
  shortBadge: string;
  /** Libellé discret au survol de la cachette architecturale avant ouverture */
  hiddenLabel: string;
  hiddenSubtitle: string;
  /** Libellé affiché lorsque la Sonde capte un signal parasite sur la cachette */
  sonarLabel: string;
  sonarClue: string;
  closedLabel: string;
  unlockedLabel: string;
  completedLabel: string;
  lockedSubtitle: string;
  unlockedSubtitle: string;
  completedSubtitle: string;
  modalTag: string;
  modalTitle: string;
  storyIntro: string;
  /** Ambiance lumineuse de la vue gros plan dans la modale */
  accentTheme: 'crimson' | 'cyan' | 'dusk';
  layer: DepthLayerId;
  /** Position horizontale du coin haut-gauche de la zone cachée en % dans le conteneur 16:9 */
  left: number;
  /** Position verticale du coin haut-gauche de la zone cachée en % dans le conteneur 16:9 */
  top: number;
  /** Largeur de la zone cachée en % de la scène 16:9 */
  width: number;
  /** Hauteur de la zone cachée en % de la scène 16:9 */
  height: number;
  /** Illustrations haute définition affichées en gros plan dans la modale */
  closedSrc: string;
  openSrc: string;
  /** Code numérique à 3 chiffres caché dans un document de la salle */
  code: string;
  wrongCodeHint: string;
  rewardPoints: number;
}

export const SECRET_VAULT_REWARD_POINTS = 250;

export const SECRET_VAULTS: SecretVaultConfig[] = [
  {
    id: 'gpu_cost',
    roomId: 'salle1',
    badgeTitle: 'Architecte Matériel & GPU',
    shortBadge: 'ARCHITECTE GPU',
    hiddenLabel: 'Alcôve du couloir rouge',
    hiddenSubtitle: "Quelque chose dans l'ombre…",
    sonarLabel: 'Signature cachée',
    sonarClue:
      "Étrange… tous les relevés officiels sont complets, mais la Sonde capte une signature métallique dissimulée au fond du couloir rouge.",
    closedLabel: 'Caisse GPU scellée',
    unlockedLabel: 'Caisse GPU ouverte',
    completedLabel: 'Archive GPU validée',
    lockedSubtitle: 'Archive confidentielle · Code à 3 chiffres',
    unlockedSubtitle: 'Dossier classifié prêt',
    completedSubtitle: 'Badge Architecte GPU débloqué',
    modalTag: 'Archive cachée · Couloir technique',
    modalTitle: 'Caisse de livraison GPU · Accès restreint',
    storyIntro:
      "Dans l'ombre du couloir rouge, HYDRA a dissimulé une caisse de puces GPU scellée par un digicode à 3 chiffres. Déverrouillez-la pour consulter le dossier classifié.",
    accentTheme: 'crimson',
    layer: 'far',
    left: 49.8,
    top: 46.5,
    width: 7.8,
    height: 22.0,
    closedSrc: '/v2/rooms/salle1/prop-caisse-gpu-closed.webp',
    openSrc: '/v2/rooms/salle1/prop-caisse-gpu-open.webp',
    code: '418',
    wrongCodeHint:
      'Code invalide. Relisez attentivement les documents de la salle.',
    rewardPoints: SECRET_VAULT_REWARD_POINTS,
  },
  {
    id: 'mutualization',
    roomId: 'salle2',
    badgeTitle: 'Maître de Mutualisation',
    shortBadge: 'MUTUALISATION',
    hiddenLabel: 'Baie auxiliaire gauche',
    hiddenSubtitle: 'Rack de brassage verrouillé…',
    sonarLabel: 'Signature cachée',
    sonarClue:
      "Étrange… tous les relevés officiels sont complets, mais la Sonde capte une baie de brassage scellée juste à gauche du cœur neural.",
    closedLabel: 'Baie auxiliaire scellée',
    unlockedLabel: 'Baie auxiliaire ouverte',
    completedLabel: 'Archive Mutualisation validée',
    lockedSubtitle: 'Archive confidentielle · Code à 3 chiffres',
    unlockedSubtitle: 'Dossier classifié prêt',
    completedSubtitle: 'Badge Maître de Mutualisation débloqué',
    modalTag: 'Archive cachée · Baie auxiliaire',
    modalTitle: 'Baie de mutualisation · Accès restreint',
    storyIntro:
      "À gauche du cœur neural, une baie auxiliaire scellée abrite le plan de déploiement nocturne d'HYDRA pour trois bâtiments municipaux. Saisissez son code à 3 chiffres pour y accéder.",
    accentTheme: 'cyan',
    layer: 'far',
    left: 35.2,
    top: 46.2,
    width: 6.4,
    height: 22.0,
    closedSrc: '/v2/rooms/salle2/prop-baie-mutualisation-closed.webp',
    openSrc: '/v2/rooms/salle2/prop-baie-mutualisation-open.webp',
    code: '624',
    wrongCodeHint:
      'Code invalide. Relisez attentivement le rapport de baie de la salle.',
    rewardPoints: SECRET_VAULT_REWARD_POINTS,
  },
  {
    id: 'rebound',
    roomId: 'salle3',
    badgeTitle: 'Veilleur Anti-Rebond',
    shortBadge: 'ANTI-REBOND',
    hiddenLabel: 'Caisson du bureau',
    hiddenSubtitle: 'Double fond verrouillé…',
    sonarLabel: 'Signature cachée',
    sonarClue:
      'Étrange… tous les dossiers officiels sont complets, mais la Sonde capte un verrou magnétique dissimulé dans les tiroirs du bureau central.',
    closedLabel: "Coffre d'archives scellé",
    unlockedLabel: "Coffre d'archives ouvert",
    completedLabel: 'Archive Anti-Rebond validée',
    lockedSubtitle: 'Accès restreint · Code à 3 chiffres',
    unlockedSubtitle: 'Dossier classifié prêt',
    completedSubtitle: 'Badge Veilleur Anti-Rebond débloqué',
    modalTag: 'Archive cachée · Double fond du bureau',
    modalTitle: "Coffre d'audit prospectif · Accès restreint",
    storyIntro:
      "Un coffre blindé est dissimulé dans le caisson du bureau central. Saisissez son code à 3 chiffres pour accéder aux projections internes d'HYDRA.",
    accentTheme: 'dusk',
    layer: 'near',
    left: 72.5,
    top: 77.6,
    width: 4.9,
    height: 15.8,
    closedSrc: '/v2/rooms/salle3/prop-coffre-audit-closed.webp',
    openSrc: '/v2/rooms/salle3/prop-coffre-audit-open.webp',
    code: '230',
    wrongCodeHint:
      "Code invalide. Relisez attentivement les documents d'audit de la salle.",
    rewardPoints: SECRET_VAULT_REWARD_POINTS,
  },
];

export function getSecretVaultsForRoom(roomId: RoomId): SecretVaultConfig[] {
  return SECRET_VAULTS.filter((v) => v.roomId === roomId);
}

export function getSecretVaultById(id: BonusMissionId): SecretVaultConfig | undefined {
  return SECRET_VAULTS.find((v) => v.id === id);
}

/**
 * Retourne le premier coffre secret non encore complété dans la salle courante,
 * permettant à la Sonde de signaler discrètement une anomalie cachée une fois les
 * relevés officiels collectés.
 */
export function selectRoomSecretSonarTarget(
  roomVaults: readonly SecretVaultConfig[],
  completedBonusIds: readonly BonusMissionId[]
): SecretVaultConfig | null {
  return roomVaults.find((v) => !completedBonusIds.includes(v.id)) ?? null;
}

/**
 * Contrôle la visibilité des archives secrètes dans la Carte de mission :
 * rien n'est dévoilé tant que le joueur n'a pas découvert au moins une archive.
 */
export function getMissionMapSecretVisibility(
  unlockedIds: readonly BonusMissionId[],
  completedIds: readonly BonusMissionId[]
): {
  showFooterCounter: boolean;
  discoveredIds: Set<BonusMissionId>;
  completedCount: number;
  totalCount: number;
} {
  const discoveredIds = new Set<BonusMissionId>([...unlockedIds, ...completedIds]);
  return {
    showFooterCounter: discoveredIds.size > 0,
    discoveredIds,
    completedCount: completedIds.length,
    totalCount: SECRET_VAULTS.length,
  };
}

export function sanitizeVaultCodeInput(raw: string, maxLength = 3): string {
  return raw.replace(/\D/g, '').slice(0, maxLength);
}

export function validateVaultCode(
  vaultId: BonusMissionId,
  rawInput: string
): { valid: boolean; sanitized: string } {
  const vault = getSecretVaultById(vaultId);
  const sanitized = sanitizeVaultCodeInput(rawInput, vault?.code.length ?? 3);
  if (!vault) {
    return { valid: false, sanitized };
  }
  return {
    valid: sanitized === vault.code,
    sanitized,
  };
}

export interface SecretVaultRewardOutcome {
  restoredLives: number;
  nextLives: number;
  nextShields: number;
  pointsDelta: number;
}

/**
 * Récompense immédiate d'une archive secrète :
 * - Restaure toujours tous les cœurs manquants (retour à maxLives).
 * - Octroie toujours +1 cœur bonus doré consommable (absorbe la prochaine erreur avant les 3 cœurs).
 * - Ajoute dans tous les cas les points bonus de l'archive.
 */
export function resolveSecretVaultReward(params: {
  lives: number;
  maxLives?: number;
  currentShields: number;
  maxBonusHearts?: number;
  rewardPoints?: number;
}): SecretVaultRewardOutcome {
  const maxLives = params.maxLives ?? 3;
  const maxBonusHearts = params.maxBonusHearts ?? 3;
  const pointsDelta = params.rewardPoints ?? SECRET_VAULT_REWARD_POINTS;
  const clampedLives = Math.max(0, Math.min(maxLives, params.lives));
  const clampedShields = Math.max(0, params.currentShields);
  const restoredLives = Math.max(0, maxLives - clampedLives);

  return {
    restoredLives,
    nextLives: maxLives,
    nextShields: Math.min(maxBonusHearts, clampedShields + 1),
    pointsDelta,
  };
}

export interface ShieldedMistakeOutcome {
  absorbedByShield: boolean;
  nextLives: number;
  nextShields: number;
  countsAsMistake: boolean;
}

/**
 * Gère une erreur en mission en tenant compte d'un éventuel bouclier anti-erreur
 * obtenu dans un coffre secret.
 */
export function resolveMistakeWithShield(params: {
  lives: number;
  bonusShields: number;
}): ShieldedMistakeOutcome {
  const currentLives = Math.max(0, params.lives);
  const currentShields = Math.max(0, params.bonusShields);

  if (currentShields > 0 && currentLives > 0) {
    return {
      absorbedByShield: true,
      nextLives: currentLives,
      nextShields: currentShields - 1,
      countsAsMistake: false,
    };
  }

  return {
    absorbedByShield: false,
    nextLives: Math.max(0, currentLives - 1),
    nextShields: currentShields,
    countsAsMistake: true,
  };
}

/**
 * Calcule le pourcentage final d'eau préservée (0..100 %).
 * Le parcours principal (N1..N12 jusqu'à 88 % + Labo N13 jusqu'à +12 %) atteint 100 % à lui seul.
 */
export function computeMissionWaterSaved(params: {
  baseNetworkWater: number;
  labScore: number | null;
  devWaterBonus?: boolean;
}): number {
  if (params.baseNetworkWater <= 0) return 0;
  const labBonus =
    typeof params.labScore === 'number'
      ? Math.round((Math.max(0, Math.min(100, params.labScore)) / 100) * 12)
      : params.devWaterBonus
      ? 12
      : 0;
  return Math.min(100, Math.max(0, params.baseNetworkWater + labBonus));
}
