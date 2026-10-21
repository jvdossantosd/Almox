import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary capturou erro não tratado:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetStorage = () => {
    try {
      localStorage.removeItem('estoque-lite-storage');
    } catch {}
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F5FA] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-gray-100 p-6 text-center space-y-4">
            <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
              <AlertTriangle size={30} />
            </div>

            <div className="space-y-1">
              <h1 className="text-xl font-bold font-display text-gray-900">
                Ocorreu uma falha inesperada
              </h1>
              <p className="text-xs text-gray-500">
                O aplicativo encontrou um erro durante a renderização. Seus dados no navegador continuam protegidos.
              </p>
            </div>

            {this.state.error && (
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-left text-xs font-mono text-gray-700 max-h-32 overflow-y-auto break-all">
                {this.state.error.message}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 bg-sige-purple hover:bg-purple-800 text-white rounded-xl text-xs font-semibold shadow-md transition-colors"
              >
                <RefreshCw size={14} />
                <span>Recarregar Página</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetStorage}
                className="flex items-center justify-center gap-1.5 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition-colors"
                title="Restaura os dados originais caso o armazenamento esteja corrompido"
              >
                <RotateCcw size={14} />
                <span>Restaurar Padrão</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
