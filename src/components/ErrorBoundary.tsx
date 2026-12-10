import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Language, translations } from '../lib/i18n';

interface State {
  hasError: boolean;
  message: string;
  detail: string | null;
}

function getSavedLanguage(): Language {
  try {
    return window.localStorage.getItem('ulax_language') === 'en' ? 'en' : 'tr';
  } catch {
    return 'tr';
  }
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', detail: null };
  }

  static getDerivedStateFromError(error: Error): State {
    const lang = getSavedLanguage();
    let message: string = translations[lang].errBoundaryGeneric;
    let detail: string | null = error.message;

    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.operationType) {
        const prefix = lang === 'en' ? 'Firestore access error' : 'Firestore erişim hatası';
        const fallbackCollection = lang === 'en' ? 'collection' : 'koleksiyon';
        message = `${prefix} (${parsed.operationType} · ${parsed.path ?? fallbackCollection})`;
        detail = parsed.error || error.message;
      }
    } catch {
      // Plain error message
    }

    return { hasError: true, message, detail };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      const lang = getSavedLanguage();
      const t = translations[lang];
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900">{this.state.message}</h2>
                {this.state.detail && (
                  <p className="text-xs font-mono text-slate-600 break-words bg-slate-50 p-3 rounded-lg border border-slate-200">
                    {this.state.detail}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {t.errBoundaryRefresh}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
