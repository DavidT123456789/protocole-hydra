import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const VERSIONED_PUBLIC_PREFIXES = ['v2', 'chapters'] as const;
const IMAGE_EXT_RE = /\.(?:webp|png|jpe?g|svg)$/i;
const PUBLIC_ASSET_URL_RE =
  /(["'`(=])(\/(?:v2|chapters)\/[A-Za-z0-9._/-]+\.(?:webp|png|jpe?g|svg))(?:\?v=[A-Za-z0-9._-]+)?(?=["'`)\s>])/g;

interface CachedFileHash {
  mtimeMs: number;
  size: number;
  hash: string;
}

export interface PublicAssetHasher {
  getHash: (webPath: string) => string | undefined;
  invalidate: (filePath?: string) => void;
}

export function computeShortContentHash(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 8);
}

export function createPublicAssetHasher(publicDir: string): PublicAssetHasher {
  const resolvedPublicDir = path.resolve(publicDir);
  const cache = new Map<string, CachedFileHash>();

  function resolveSafeDiskPath(webPath: string): string | null {
    const normalized = webPath.replace(/^\/+/, '');
    const firstSegment = normalized.split('/')[0];
    if (!VERSIONED_PUBLIC_PREFIXES.includes(firstSegment as (typeof VERSIONED_PUBLIC_PREFIXES)[number])) {
      return null;
    }
    if (!IMAGE_EXT_RE.test(normalized)) {
      return null;
    }
    const diskPath = path.resolve(resolvedPublicDir, normalized);
    if (!diskPath.startsWith(resolvedPublicDir + path.sep)) {
      return null;
    }
    return diskPath;
  }

  return {
    getHash(webPath: string): string | undefined {
      const diskPath = resolveSafeDiskPath(webPath);
      if (!diskPath) return undefined;

      let stat: fs.Stats;
      try {
        stat = fs.statSync(diskPath);
      } catch {
        cache.delete(diskPath);
        return undefined;
      }
      if (!stat.isFile()) return undefined;

      const existing = cache.get(diskPath);
      if (existing && existing.mtimeMs === stat.mtimeMs && existing.size === stat.size) {
        return existing.hash;
      }

      const hash = computeShortContentHash(fs.readFileSync(diskPath));
      cache.set(diskPath, { mtimeMs: stat.mtimeMs, size: stat.size, hash });
      return hash;
    },

    invalidate(filePath?: string): void {
      if (!filePath) {
        cache.clear();
        return;
      }
      cache.delete(path.resolve(filePath));
    },
  };
}

export function rewritePublicAssetUrls(
  code: string,
  getHash: (webPath: string) => string | undefined
): string {
  if (!code.includes('/v2/') && !code.includes('/chapters/')) {
    return code;
  }

  return code.replace(PUBLIC_ASSET_URL_RE, (fullMatch, prefix: string, webPath: string) => {
    const hash = getHash(webPath);
    if (!hash) {
      return fullMatch;
    }
    return `${prefix}${webPath}?v=${hash}`;
  });
}
