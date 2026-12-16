import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { FileText, GraduationCap, X } from 'lucide-react';
import { MODAL_BACKDROP_MOTION, MODAL_PANEL_MOTION } from '../utils/motion';
import { soundManager } from '../utils/soundManager';
import { UI_SURFACES } from '../utils/uiTheme';

interface TeacherAccessModalProps {
  isDevMode: boolean;
  onAuthenticated: (answers: Record<number, string>, token?: string) => void;
  onDisableDevMode: () => void;
  onOpenTeacherKit: () => void;
  onClose: () => void;
}

export default function TeacherAccessModal({
  isDevMode,
  onAuthenticated,
  onDisableDevMode,
  onOpenTeacherKit,
  onClose,
}: TeacherAccessModalProps) {
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authMode, setAuthMode] = useState<'loading' | 'env' | 'claimed' | 'unconfigured'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isDevMode) return;
    const controller = new AbortController();
    setAuthMode('loading');
    fetch('/api/dev-auth/status', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data?.mode === 'unconfigured' || data?.mode === 'claimed' || data?.mode === 'env') {
          setAuthMode(data.mode);
        } else {
          setAuthMode('env');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAuthMode('env');
      });
    return () => controller.abort();
  }, [isDevMode]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const trimmed = password.trim();
    if (trimmed.length < 4) {
      setError('Choisissez un mot de passe d’au moins 4 caractères.');
      soundManager.playError();
      return;
    }
    if (trimmed !== passwordConfirm.trim()) {
      setError('Les deux mots de passe ne correspondent pas.');
      soundManager.playError();
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dev-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 409) {
          setAuthMode('claimed');
          setPasswordConfirm('');
        }
        setError(data?.error || 'Impossible de configurer le mot de passe enseignant.');
        soundManager.playError();
        return;
      }
      if (data?.answers && typeof data.answers === 'object') {
        onAuthenticated(data.answers, typeof data.token === 'string' ? data.token : undefined);
        soundManager.playBadgeUnlock();
        onClose();
      } else {
        setError("Réponse invalide du serveur d'authentification.");
        soundManager.playError();
      }
    } catch {
      setError("Serveur d'authentification inaccessible.");
      soundManager.playError();
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dev-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 401) {
          setError('Mot de passe incorrect.');
        } else if (res.status === 503 && data?.needsSetup) {
          setAuthMode('unconfigured');
          setPasswordConfirm('');
          setError(null);
        } else if (res.status === 503) {
          setError(data?.error || 'Mode enseignant non configuré sur le serveur.');
        } else {
          setError("Service d'authentification indisponible.");
        }
        soundManager.playError();
        return;
      }
      if (data?.answers && typeof data.answers === 'object') {
        onAuthenticated(data.answers, typeof data.token === 'string' ? data.token : undefined);
        soundManager.playBadgeUnlock();
        onClose();
      } else {
        setError("Réponse invalide du serveur d'authentification.");
        soundManager.playError();
      }
    } catch {
      setError("Serveur d'authentification inaccessible.");
      soundManager.playError();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div
      {...MODAL_BACKDROP_MOTION}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-mode-modal-title"
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 ${UI_SURFACES.modalBackdrop}`}
    >
      <motion.div
        {...MODAL_PANEL_MOTION}
        onClick={(e) => e.stopPropagation()}
        className={`${UI_SURFACES.modal} rounded-2xl p-5 max-w-sm w-full`}
      >
        <div className="flex justify-between items-center gap-3 pb-3.5 mb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-400/[0.10] ring-1 ring-inset ring-indigo-400/20 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-indigo-300" aria-hidden="true" />
            </div>
            <h2 id="dev-mode-modal-title" className="text-sm font-semibold text-white truncate">
              Mode enseignant
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fermer la fenêtre enseignant"
            onClick={onClose}
            className={UI_SURFACES.iconCloseButton}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isDevMode ? (
          <div className="space-y-2.5">
            <p className="text-slate-300 text-xs leading-relaxed mb-3">
              Le mode enseignant est activé. Vous pouvez consulter les réponses attendues et naviguer librement entre les niveaux.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTeacherKit();
              }}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
            >
              <FileText className="w-3.5 h-3.5 text-indigo-300" />
              <span>Ouvrir le Kit enseignant</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDisableDevMode();
                onClose();
              }}
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-medium ${UI_SURFACES.secondaryButton}`}
            >
              Désactiver le mode enseignant
            </button>
          </div>
        ) : (
          <div>
            {authMode === 'loading' ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Vérification de l&apos;accès enseignant…
              </div>
            ) : authMode === 'unconfigured' ? (
              <form onSubmit={handleSetupSubmit}>
                <div className="mb-3 rounded-xl border border-indigo-400/20 bg-indigo-400/[0.08] px-3 py-2.5 text-xs text-slate-200 leading-relaxed">
                  <strong className="block text-indigo-200 font-medium mb-0.5">Première configuration</strong>
                  Définissez votre mot de passe enseignant pour déverrouiller cet accès immédiatement.
                </div>
                <label htmlFor="teacher-setup-password" className="block text-xs font-medium text-slate-300 mb-1">
                  Choisir un mot de passe
                </label>
                <input
                  id="teacher-setup-password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Minimum 4 caractères..."
                  className={`w-full bg-white/[0.03] border ${error ? 'border-rose-400/70' : 'border-white/[0.11]'} rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400/60 mb-3`}
                  autoFocus
                />
                <label htmlFor="teacher-setup-confirm" className="block text-xs font-medium text-slate-300 mb-1">
                  Confirmer le mot de passe
                </label>
                <input
                  id="teacher-setup-confirm"
                  type="password"
                  value={passwordConfirm}
                  onChange={(e) => {
                    setPasswordConfirm(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Répéter le mot de passe..."
                  className={`w-full bg-white/[0.03] border ${error ? 'border-rose-400/70' : 'border-white/[0.11]'} rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400/60 mb-3`}
                />
                {error && <p className="text-rose-400 text-xs mb-3">{error}</p>}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-b from-indigo-800/85 to-indigo-950/95 hover:from-indigo-700/90 hover:to-indigo-900/95 disabled:opacity-50 text-indigo-50 border border-indigo-400/30 hover:border-indigo-300/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_4px_12px_rgba(0,0,0,0.35)] font-medium text-xs py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  {isLoading ? 'Configuration…' : 'Définir et activer'}
                </button>
                <p className="mt-2.5 text-[11px] text-slate-400 leading-snug">
                  Pour fixer ce code définitivement (et passer directement au champ de connexion), ajoutez{' '}
                  <code className="text-slate-300">DEV_PASSWORD</code> dans <strong>Settings → Secrets</strong>.
                </p>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit}>
                <label htmlFor="teacher-login-password" className="sr-only">
                  Mot de passe enseignant
                </label>
                <input
                  id="teacher-login-password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Mot de passe..."
                  className={`w-full bg-white/[0.03] border ${error ? 'border-rose-400/70' : 'border-white/[0.11]'} rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400/60 mb-3`}
                  autoFocus
                />
                {error && <p className="text-rose-400 text-xs mb-3">{error}</p>}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-b from-indigo-800/85 to-indigo-950/95 hover:from-indigo-700/90 hover:to-indigo-900/95 disabled:opacity-50 text-indigo-50 border border-indigo-400/30 hover:border-indigo-300/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_4px_12px_rgba(0,0,0,0.35)] font-medium text-xs py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  {isLoading ? 'Vérification…' : 'Activer'}
                </button>
              </form>
            )}
            <div className="mt-4 pt-3.5 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTeacherKit();
                }}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
              >
                <FileText className="w-3.5 h-3.5 text-indigo-300/90 shrink-0" />
                <span>Kit enseignant (déroulé, programmes, débat)</span>
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
