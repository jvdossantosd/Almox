import React from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { NavLink } from 'react-router-dom';
import {
  Boxes,
  Wifi,
  WifiOff,
  Settings,
  HelpCircle,
  Menu,
  Search,
} from 'lucide-react';

interface TopHeaderProps {
  onToggleMobileMenu?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onToggleMobileMenu }) => {
  const settings = useInventoryStore((state) => state.settings);
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);

  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <header className="bg-sige-purple text-white shadow-md sticky top-0 z-40 select-none print:hidden">
      <div className="flex items-center justify-between px-4 sm:px-6 h-14">
        {/* Esquerda: Logo, Hambúrguer mobile e Nome do Sistema */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-lg hover:bg-white/10 text-white transition-colors"
            title="Abrir menu"
          >
            <Menu size={20} />
          </button>

          <NavLink to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-white font-bold shadow-inner group-hover:bg-white/25 transition-colors">
              <Boxes size={18} className="text-purple-200" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold font-display text-base tracking-wide leading-tight flex items-center gap-1.5">
                {settings.systemName || 'EstoqueLite'}
                <span className="text-[10px] uppercase font-semibold px-1.5 py-0.2 rounded bg-purple-400/30 text-purple-200 border border-purple-300/20">
                  ERP Lite
                </span>
              </span>
              <span className="text-[11px] text-purple-200/80 truncate max-w-[200px] sm:max-w-xs font-normal">
                {settings.companyName || 'Controle de Materiais'}
              </span>
            </div>
          </NavLink>
        </div>

        {/* Centro: Barra de Busca Global (Ctrl+K) */}
        <div className="hidden md:flex items-center flex-1 max-w-sm mx-4 lg:mx-8">
          <button
            onClick={() => {
              const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true });
              window.dispatchEvent(event);
            }}
            className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-purple-950/40 hover:bg-purple-950/60 border border-purple-400/30 text-xs text-purple-200 transition-colors shadow-inner"
            title="Abrir busca global (Ctrl+K)"
          >
            <div className="flex items-center gap-2">
              <Search size={14} className="text-purple-300" />
              <span>Buscar tudo no sistema...</span>
            </div>
            <kbd className="px-1.5 py-0.5 rounded bg-purple-900/80 border border-purple-400/30 text-[10px] font-mono text-purple-300">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Direita: Indicadores de Status e Ações */}
        <div className="flex items-center gap-3 sm:gap-6">
          {/* Indicador de Salvo Automaticamente */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-purple-100 bg-white/10 px-2.5 py-1 rounded-full border border-white/10">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
            </span>
            <span className="font-medium">Salvo automaticamente</span>
          </div>

          {/* Indicador de Status de Rede (PWA Online / Offline) */}
          <div
            className={`hidden md:flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors ${
              isOnline
                ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
            }`}
            title={isOnline ? 'Conectado à rede (PWA pronto)' : 'Sem conexão de rede - Operando em modo offline'}
          >
            {isOnline ? (
              <>
                <Wifi size={13} className="text-emerald-300" />
                <span className="font-medium">Online</span>
              </>
            ) : (
              <>
                <WifiOff size={13} className="text-amber-300 animate-pulse" />
                <span className="font-medium font-semibold">Modo Offline</span>
              </>
            )}
          </div>

          {/* Links de Atalho: Ajuda e Configurações */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => {
                alert(
                  '💡 EstoqueLite - Dicas Rápidas:\n\n' +
                  '• Use a barra de atalhos roxo escuro para lançar entradas e saídas rapidamente de qualquer tela.\n' +
                  '• Na Planilha de Estoque, dê duplo clique na coluna Estoque Mínimo para editar na hora.\n' +
                  '• Todos os saldos são calculados em tempo real (initialStock + entradas - saídas).\n' +
                  '• Ao marcar uma solicitação de compra como "Recebida", você pode dar entrada automática nos materiais.'
                );
              }}
              className="p-2 rounded-lg text-purple-200 hover:text-white hover:bg-white/10 transition-colors"
              title="Ajuda e orientações"
            >
              <HelpCircle size={18} />
            </button>

            <NavLink
              to="/configuracoes"
              className={({ isActive }) =>
                `p-2 rounded-lg transition-colors ${
                  isActive
                    ? 'text-white bg-white/20'
                    : 'text-purple-200 hover:text-white hover:bg-white/10'
                }`
              }
              title="Configurações e Backup"
            >
              <Settings size={18} />
            </NavLink>
          </div>
        </div>
      </div>
    </header>
  );
};
