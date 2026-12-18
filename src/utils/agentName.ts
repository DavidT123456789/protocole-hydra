export function formatAgentAddress(rawName?: string | null): string {
  const trimmed = rawName?.trim() ?? '';
  if (!trimmed || trimmed.toLowerCase() === 'agent anonyme') {
    return 'Agent';
  }
  return /^agent\b/i.test(trimmed) ? trimmed : `Agent ${trimmed}`;
}

export function personalizeAgentText(text: string, rawName?: string | null): string {
  const address = formatAgentAddress(rawName);
  if (address === 'Agent') return text;
  return text.replace(/\bAgent(?=[,!?.:\s]|$)(?!\s+de\b)/g, address);
}
