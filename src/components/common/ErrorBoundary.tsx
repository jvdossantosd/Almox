import { Component, ErrorInfo, ReactNode } from 'react';
import { Icon } from './Icon';
import { recordDiagnosticError, getRawEmergencyBackup } from '../../lib/storage';
import { useInventoryStore } from '../../store/useInventoryStore';

interface Props {
  children: ReactNode;
  routeMode?: boolean;
  routeName?: string;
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
    recordDiagnosticError(
      `${this.props.routeName ? `[${this.props.routeName}] ` : ''}${error.message}\n${errorInfo.componentStack || ''}`,
      'ErrorBoundary'
    );
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleExportEmergencyBackup = () => {
    try {
      // 1. Prioriza leitura do localStorage bruto para funcionar mesmo se o estado React/Zustand estiver quebrado
      let jsonStr = getRawEmergencyBackup();
      if (!jsonStr) {
        const state = useInventoryStore.getState();
        jsonStr = state.exportDataAsJSON();
      }
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Almox_Backup_Emergencia_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Falha ao exportar backup: ${err}`);
    }
  };

  public render() {
    if (this.state.hasError) {
      const isRoute = this.props.routeMode;

      const content = (
        <div className="max-w-xl w-full bg-almox-papel-2 border-2 border-almox-tinta rounded-almox p-6 shadow-hard text-center space-y-4">
          <div className="w-12 h-12 bg-almox-sinal text-almox-tinta border-2 border-almox-tinta rounded-almox-sm flex items-center justify-center mx-auto shadow-hard-sm">
            <Icon name="warning" size="lg" />
          </div>

          <div className="space-y-1">
            <h2 className="font-condensed font-black text-xl text-almox-tinta uppercase tracking-wide">
              {isRoute
                ? `FALHA NA TELA ${this.props.routeName ? this.props.routeName.toUpperCase() : ''}`
                : 'OCORREU UMA FALHA INESPERADA'}
            </h2>
            <p className="font-mono text-xs text-almox-aco">
              Ocorreu um erro de renderização. Seus dados cadastrados no navegador continuam protegidos e intactos.
            </p>
          </div>

          {this.state.error && (
            <div className="bg-almox-papel p-3 border border-almox-linha rounded-almox-sm text-left text-xs font-mono text-almox-tinta max-h-36 overflow-y-auto break-all">
              {this.state.error.message}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2 justify-center">
            {isRoute && (
              <button
                type="button"
                onClick={this.handleReset}
                className="flex items-center justify-center gap-1.5 py-2 px-3.5 bg-almox-sinal hover:bg-almox-sinal/80 text-almox-tinta border border-almox-tinta rounded-almox-sm font-condensed font-bold text-xs uppercase shadow-hard-sm active:translate-x-[1px] active:translate-y-[1px] transition-all"
              >
                <Icon name="undo" size="xs" />
                <span>Tentar Novamente</span>
              </button>
            )}

            <button
              type="button"
              onClick={this.handleReload}
              className="flex items-center justify-center gap-1.5 py-2 px-3.5 bg-almox-papel-2 hover:bg-almox-papel text-almox-tinta border border-almox-tinta rounded-almox-sm font-condensed font-bold text-xs uppercase shadow-hard-sm active:translate-x-[1px] active:translate-y-[1px] transition-all"
            >
              <Icon name="undo" size="xs" />
              <span>Recarregar Página</span>
            </button>

            <button
              type="button"
              onClick={this.handleExportEmergencyBackup}
              className="flex items-center justify-center gap-1.5 py-2 px-3.5 bg-almox-tinta text-almox-papel border border-almox-tinta rounded-almox-sm font-condensed font-bold text-xs uppercase shadow-hard-sm hover:opacity-90 active:translate-x-[1px] active:translate-y-[1px] transition-all"
              title="Gera um download imediato de todos os dados do banco local"
            >
              <Icon name="download" size="xs" />
              <span>Baixar Backup</span>
            </button>
          </div>
        </div>
      );

      if (isRoute) {
        return <div className="py-8 flex justify-center">{content}</div>;
      }

      return (
        <div className="min-h-screen bg-almox-papel flex items-center justify-center p-4">
          {content}
        </div>
      );
    }

    return this.props.children;
  }
}
