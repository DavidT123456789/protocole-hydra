import React from 'react';
import TechTerm, { TERMS_DICTIONARY } from '../../components/TechTerm';

const ALL_GLOSSARY_TERMS = Object.keys(TERMS_DICTIONARY);

const GLOSSARY_INLINE_ALIASES: Record<string, string[]> = {
  GPU: ['processeur graphique', 'processeurs graphiques'],
  CPU: ['processeur', 'processeurs'],
  RAM: ['mémoire vive'],
  Datacenter: ['datacenters'],
  Serveur: ['serveurs'],
  Algorithme: ['algorithmes'],
  Prompt: ['prompts'],
  'Eau indirecte': ['eau indirecte', 'indirecte des centrales'],
  Télémétrie: ['télémétrique', 'télémétriques'],
  Requête: ['requêtes'],
};

const CASE_SENSITIVE_ACRONYMS = new Set(['IA', 'LLM', 'GPU', 'CPU', 'RAM', 'PUE', 'DEEE']);

const WORD_CHAR_RE = /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Highlights the first natural occurrence of each glossary term inside prose
 * using interactive <TechTerm> links. Defaults to matching against the full
 * TERMS_DICTIONARY so any technical term naturally present in the text is
 * hoverable without needing a separate glossary footer bar.
 */
export function linkGlossaryTermsInText(
  text: string,
  glossaryTerms: readonly string[] | undefined,
  linkedTerms: Set<string>
): React.ReactNode {
  const sourceTerms =
    glossaryTerms && glossaryTerms.length > 0 ? glossaryTerms : ALL_GLOSSARY_TERMS;

  const candidates: Array<{ pattern: string; term: string; caseSensitive: boolean }> = [];
  for (const term of sourceTerms) {
    if (linkedTerms.has(term)) continue;
    candidates.push({
      pattern: term,
      term,
      caseSensitive: CASE_SENSITIVE_ACRONYMS.has(term),
    });
    const aliases = GLOSSARY_INLINE_ALIASES[term];
    if (aliases) {
      for (const alias of aliases) {
        candidates.push({ pattern: alias, term, caseSensitive: false });
      }
    }
  }

  if (candidates.length === 0) return text;

  candidates.sort((a, b) => b.pattern.length - a.pattern.length);
  const regex = new RegExp(
    candidates.map((c) => escapeRegex(c.pattern)).join('|'),
    'gi'
  );

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const matchedText = match[0];
    const start = match.index;
    const end = start + matchedText.length;

    const prevChar = start > 0 ? text[start - 1] : '';
    const nextChar = end < text.length ? text[end] : '';
    if (
      (prevChar && WORD_CHAR_RE.test(prevChar)) ||
      (nextChar && WORD_CHAR_RE.test(nextChar))
    ) {
      continue;
    }

    const lowerMatch = matchedText.toLowerCase();
    const entry = candidates.find((c) =>
      c.caseSensitive
        ? c.pattern === matchedText
        : c.pattern.toLowerCase() === lowerMatch
    );
    if (!entry || linkedTerms.has(entry.term)) continue;

    linkedTerms.add(entry.term);
    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }
    nodes.push(
      <TechTerm key={`${entry.term}-${start}`} term={entry.term}>
        {matchedText}
      </TechTerm>
    );
    lastIndex = end;
  }

  if (nodes.length === 0) return text;
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}
