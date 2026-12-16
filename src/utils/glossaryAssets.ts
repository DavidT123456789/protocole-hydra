/**
 * Mapping between glossary dictionary keys (TERMS_DICTIONARY in TechTerm.tsx)
 * and their optimized BD 2.5D WebP illustrations under public/v2/glossary/.
 */
export const GLOSSARY_TERM_IMAGES: Record<string, string> = {
  LLM: '/v2/glossary/llm.webp',
  IA: '/v2/glossary/ia.webp',
  Datacenter: '/v2/glossary/datacenter.webp',
  GPU: '/v2/glossary/gpu.webp',
  Algorithme: '/v2/glossary/algorithme.webp',
  'Machine Learning': '/v2/glossary/machine-learning.webp',
  Serveur: '/v2/glossary/serveur.webp',
  Cloud: '/v2/glossary/cloud.webp',
  Refroidissement: '/v2/glossary/refroidissement.webp',
  Prompt: '/v2/glossary/prompt.webp',
  'IA Générative': '/v2/glossary/ia-generative.webp',
  Biais: '/v2/glossary/biais.webp',
  Topographie: '/v2/glossary/topographie.webp',
  Hydrologie: '/v2/glossary/hydrologie.webp',
  PUE: '/v2/glossary/pue.webp',
  CPU: '/v2/glossary/cpu.webp',
  RAM: '/v2/glossary/ram.webp',
  DEEE: '/v2/glossary/deee.webp',
  'Eau virtuelle': '/v2/glossary/eau-virtuelle.webp',
  'Eau ultra-pure': '/v2/glossary/eau-ultra-pure.webp',
  Latence: '/v2/glossary/latence.webp',
  'Chaleur fatale': '/v2/glossary/chaleur-fatale.webp',
  'Eau indirecte': '/v2/glossary/eau-indirecte.webp',
  Télémétrie: '/v2/glossary/telemetrie.webp',
  Requête: '/v2/glossary/requete.webp',
};

export function getGlossaryTermImage(term: string): string | undefined {
  return GLOSSARY_TERM_IMAGES[term];
}

export function shouldShowGlossaryTermCode(term: string, title: string): boolean {
  const normalizedTerm = term.trim().toLowerCase();
  const normalizedTitle = title.trim().toLowerCase();
  if (normalizedTerm === normalizedTitle) return false;
  if (normalizedTitle.includes(`(${normalizedTerm})`)) return false;
  return true;
}

export function getAdjacentGlossaryTerm(
  terms: readonly string[],
  currentTerm: string,
  direction: -1 | 1
): string | null {
  if (terms.length <= 1) return null;
  const idx = terms.indexOf(currentTerm);
  if (idx === -1) return terms[0] ?? null;
  return terms[(idx + direction + terms.length) % terms.length] ?? null;
}
