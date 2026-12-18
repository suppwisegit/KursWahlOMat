import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

/** Fängt Render-Fehler ab, damit es nie wieder einen weißen Bildschirm gibt. */
export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('KurswahlOMat-Fehler:', error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
          <div className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl font-black text-red-600">!</div>
            <h2 className="text-lg font-black text-slate-900">Da ist etwas schiefgelaufen</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Die App ist auf einen Fehler gestoßen. Deine Eingaben im Browser-Speicher
              bleiben erhalten – ein Neustart behebt das Problem in der Regel.
            </p>
            <p className="mt-3 break-words rounded-xl bg-slate-50 px-3 py-2 text-xs font-mono text-slate-500">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[52px] w-full rounded-full bg-blue-700 px-6 text-base font-black text-white shadow-md active:scale-[0.98]"
            >
              Erneut versuchen
            </button>
            <button
              type="button"
              onClick={() => {
                try { localStorage.removeItem('kurswahlomat-v2'); } catch { /* ignorieren */ }
                window.location.reload();
              }}
              className="mt-2 min-h-[44px] w-full rounded-full px-6 text-sm font-bold text-slate-500 active:scale-[0.98]"
            >
              Eingaben zurücksetzen und neu starten
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
