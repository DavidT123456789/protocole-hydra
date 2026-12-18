import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {
  VERSIONED_PUBLIC_PREFIXES,
  createPublicAssetHasher,
  rewritePublicAssetUrls,
} from './shared/publicAssetVersioning.ts';

function versionPublicAssetsPlugin(publicDir: string) {
  const hasher = createPublicAssetHasher(publicDir);
  const trackedModuleIds = new Set<string>();
  const watchedDirs = VERSIONED_PUBLIC_PREFIXES.map(
    (prefix) => path.resolve(publicDir, prefix) + path.sep
  );
  const isWatchedPublicAsset = (filePath: string) => {
    const resolved = path.resolve(filePath);
    return watchedDirs.some((dir) => resolved.startsWith(dir));
  };

  return {
    name: 'version-public-assets',
    transformIndexHtml(html: string): string {
      return rewritePublicAssetUrls(html, hasher.getHash);
    },
    transform(code: string, id: string) {
      const cleanId = id.split('?')[0];
      if (cleanId.includes('node_modules') || !/\.(?:[cm]?[jt]sx?|css)$/i.test(cleanId)) {
        return null;
      }
      if (!code.includes('/v2/') && !code.includes('/chapters/')) {
        return null;
      }
      const rewritten = rewritePublicAssetUrls(code, hasher.getHash);
      if (rewritten === code) {
        return null;
      }
      trackedModuleIds.add(id);
      return {code: rewritten, map: null};
    },
    configureServer(server: {
      watcher?: {on: (event: string, cb: (file: string) => void) => void};
      moduleGraph: {
        getModuleById: (id: string) => unknown;
        invalidateModule: (mod: unknown) => void;
      };
      ws: {send: (payload: {type: 'full-reload'}) => void};
    }) {
      if (!server.watcher) {
        return;
      }
      const handleAssetChange = (filePath: string) => {
        if (!isWatchedPublicAsset(filePath)) {
          return;
        }
        hasher.invalidate(filePath);
        for (const modId of trackedModuleIds) {
          const mod = server.moduleGraph.getModuleById(modId);
          if (mod) {
            server.moduleGraph.invalidateModule(mod);
          }
        }
        server.ws.send({type: 'full-reload'});
      };
      server.watcher.on('change', handleAssetChange);
      server.watcher.on('add', handleAssetChange);
      server.watcher.on('unlink', handleAssetChange);
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      versionPublicAssetsPlugin(path.resolve(import.meta.dirname, 'public')),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Strip unreferenced raw chat-upload source files from production dist/
          const distUploads = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distUploads)) {
            fs.rmSync(distUploads, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-motion',
                test: /[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                priority: 10,
              },
              {
                name: 'audio-engine',
                test: /[\\/]src[\\/]utils[\\/](roomAmbienceEngine|soundManager|naiaSpeech)\.ts$/,
                priority: 5,
              },
            ],
          },
        },
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
