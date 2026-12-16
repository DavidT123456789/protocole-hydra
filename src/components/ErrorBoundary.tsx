import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { safeRemoveItem } from '../utils/safeStorage';
import { UI_BUTTONS } from '../utils/uiTheme';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[Protocole Hydra] Erreur inattendue capturée par ErrorBoundary :', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetSave = () => {
    safeRemoveItem('hydrosave_progress');
    safeRemoveItem('hydrosave_lab_draft');
    safeRemoveItem('hydrosave_final_image');
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 font-sans flex items-center justify-center p-4">
        <div
          role="alert"
          className="max-w-md w-full bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-2xl p-6 sm:p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_48px_rgba(0,0,0,0.65)] flex flex-col items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-rose-950/70 border border-rose-500/35 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7 text-rose-400" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-400">
              Protocole Hydra
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              Une erreur inattendue s'est produite
            </h1>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            L'interface a rencontré un incident technique. Vous pouvez recharger la mission pour reprendre où vous en étiez, ou réinitialiser la sauvegarde si le problème persiste.
          </p>

          <div className="w-full flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className={`${UI_BUTTONS.base} ${UI_BUTTONS.primary} w-full h-9.5 sm:h-9 px-4 text-[13px] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>Recharger la mission</span>
            </button>

            <button
              type="button"
              onClick={this.handleResetSave}
              className={`${UI_BUTTONS.base} ${UI_BUTTONS.danger} w-full h-9.5 sm:h-9 px-4 text-[13px] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Réinitialiser la sauvegarde</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
