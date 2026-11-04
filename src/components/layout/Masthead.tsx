import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { AlmoxLogo } from '../common/AlmoxLogo';
import { Icon } from '../common/Icon';
import { Button } from '../ui/Button';

interface MastheadProps {
  onOpenQuickEntry: () => void;
  onOpenQuickExit: () => void;
  onOpenAuditModal?: () => void;
}

export const Masthead: React.FC<MastheadProps> = ({
  onOpenQuickEntry,
  onOpenQuickExit,
  onOpenAuditModal,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const movements = useInventoryStore((state) => state.movements);
  const computedMaterials = useComputedMaterials();

  // Estados locais de interface
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [launchMenuOpen, setLaunchMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const launchRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  // Monitoramento de conexão online/offline
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fechar dropdowns ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (launchRef.current && !launchRef.current.contains(e.target as Node)) {
        setLaunchMenuOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Alternador de Tema Escuro / Claro
  const toggleDarkMode = () => {
    if (document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.remove('dark');
      setIsDarkMode(false);
      localStorage.setItem('almox-theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      setIsDarkMode(true);
      localStorage.setItem('almox-theme', 'dark');
    }
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem('almox-theme');
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
      setIsDarkMode(true);
    }
  }, []);

  // Métricas para a faixa fina de status
  const itemsNeedingReplenishment = computedMaterials.filter((m) => m.needsReplenishment).length;
  
  // Último lançamento registrado (movements[0] é o mais recente, prepend na store)
  const lastMovement = movements[0] ?? null;
  const lastMovementTime = useMemo(() => {
    if (!lastMovement?.date) return '--:--';
    const d = new Date(lastMovement.date);
    return isNaN(d.getTime())
      ? '--:--'
      : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }, [lastMovement]);

  const navLinks = [
    { to: '/', label: 'PAINEL', exact: true },
    { to: '/estoque', label: 'ESTOQUE' },
    { to: '/movimentacoes', label: 'MOVIMENTAÇÕES' },
    { to: '/compras', label: 'COMPRAS' },
    { to: '/reposicao', label: 'REPOSIÇÃO' },
  ];

  const isMoreActive =
    location.pathname.startsWith('/relatorios') ||
    location.pathname.startsWith('/configuracoes');

  return (
    <header className="sticky top-0 z-40 select-none print:hidden flex flex-col">
      {/* 1. Faixa Fina de Status Utilitária (Tinta) */}
      <div className="bg-almox-tinta text-almox-papel border-b border-almox-tinta h-7 px-4 sm:px-8 flex items-center justify-between text-[11px] font-mono tracking-wider">
        {/* Esquerda: Métricas operacionais em tempo real */}
        <div className="flex items-center gap-2 truncate">
          <span className="flex items-center gap-1.5 font-bold text-almox-sinal">
            <span className="w-2 h-2 rounded-full bg-almox-sinal inline-block animate-pulse" />
            SALVO NO NAVEGADOR
          </span>
          <span className="text-almox-aco hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            <strong className="text-almox-sinal">{itemsNeedingReplenishment}</strong> ITENS PEDEM REPOSIÇÃO
          </span>
          <span className="text-almox-aco hidden md:inline">·</span>
          <span className="hidden md:inline">
            ÚLTIMO LANÇAMENTO: <strong className="text-almox-papel">{lastMovementTime}</strong>
          </span>
        </div>

        {/* Direita: Indicador Online/Offline e Ações */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5" title={isOnline ? 'PWA Pronto e Sincronizado' : 'Modo Offline Ativo'}>
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-almox-ok' : 'bg-almox-baixo'}`} />
            <span className="text-[10px] uppercase font-bold text-almox-papel hidden xs:inline">
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>

          {/* Alternar Tema Noite / Dia */}
          <button
            onClick={toggleDarkMode}
            className="text-almox-papel hover:text-almox-sinal transition-colors p-0.5"
            title={isDarkMode ? 'Mudar para Tema Dia' : 'Mudar para Tema Noite'}
          >
            <Icon name={isDarkMode ? 'sun' : 'moon'} size="xs" />
          </button>
        </div>
      </div>

      {/* 2. Masthead Principal */}
      <div className="bg-almox-papel-2 border-b-2 border-almox-tinta px-4 sm:px-8 h-16 flex items-center justify-between shadow-sm">
        {/* Esquerda: Logotipo Almox */}
        <div className="flex items-center gap-8">
          <NavLink to="/" className="flex items-center group">
            <AlmoxLogo size="md" />
          </NavLink>

          {/* Navegação Desktop em Caixa Alta */}
          <nav className="hidden lg:flex items-center space-x-1 font-condensed font-bold tracking-wider text-sm uppercase">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.exact}
                className={({ isActive }) =>
                  `px-3 py-2 border-b-4 transition-all duration-150 ${
                    isActive
                      ? 'border-almox-sinal text-almox-tinta'
                      : 'border-transparent text-almox-aco hover:text-almox-tinta hover:border-almox-linha'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}

            {/* Dropdown "MAIS" */}
            <div className="relative" ref={moreRef}>
              <button
                onClick={() => setMoreMenuOpen((prev) => !prev)}
                className={`px-3 py-2 border-b-4 flex items-center gap-1 transition-all duration-150 uppercase font-condensed font-bold ${
                  isMoreActive
                    ? 'border-almox-sinal text-almox-tinta'
                    : 'border-transparent text-almox-aco hover:text-almox-tinta hover:border-almox-linha'
                }`}
              >
                <span>MAIS</span>
                <Icon name="caret-down" size="xs" />
              </button>

              {moreMenuOpen && (
                <div className="absolute left-0 mt-1 w-52 bg-almox-papel-2 border-2 border-almox-tinta rounded-almox shadow-hard-lg py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate('/relatorios');
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2"
                  >
                    <Icon name="file" size="sm" />
                    <span>Relatórios Executivos</span>
                  </button>
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate('/estoque');
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2"
                  >
                    <Icon name="tray" size="sm" />
                    <span>Inventário Físico</span>
                  </button>
                  {onOpenAuditModal && (
                    <button
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenAuditModal();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2"
                    >
                      <Icon name="clipboard" size="sm" />
                      <span>Trilha de Auditoria</span>
                    </button>
                  )}
                  <div className="border-t border-almox-linha my-1" />
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate('/configuracoes');
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2"
                  >
                    <Icon name="gear" size="sm" />
                    <span>Configurações & Backup</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Direita: Busca Global e Botão Físico LANÇAR */}
        <div className="flex items-center gap-3">
          {/* Busca Global (Ctrl+K) */}
          <button
            onClick={() => {
              const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true });
              window.dispatchEvent(event);
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-almox border border-almox-linha bg-almox-papel hover:border-almox-tinta text-xs font-mono text-almox-aco hover:text-almox-tinta transition-all shadow-sm"
            title="Abrir busca global (Ctrl+K)"
          >
            <Icon name="search" size="xs" />
            <span className="hidden sm:inline">BUSCAR</span>
            <kbd className="px-1.5 py-0.5 rounded-[2px] bg-almox-papel-3 border border-almox-linha text-[10px] font-mono text-almox-tinta font-bold">
              Ctrl+K
            </kbd>
          </button>

          {/* Botão Físico LANÇAR com Menu */}
          <div className="relative" ref={launchRef}>
            <Button
              variant="primary"
              size="md"
              icon="plus"
              onClick={() => setLaunchMenuOpen((prev) => !prev)}
              className="flex items-center gap-1.5"
            >
              <span>LANÇAR</span>
              <Icon name="caret-down" size="xs" />
            </Button>

            {launchMenuOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-almox-papel-2 border-2 border-almox-tinta rounded-almox shadow-hard-lg py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1 border-b border-almox-linha text-[10px] font-mono font-bold uppercase text-almox-aco">
                  Ação Rápida no Estoque
                </div>
                <button
                  onClick={() => {
                    setLaunchMenuOpen(false);
                    onOpenQuickEntry();
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2.5 transition-colors"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-almox-ok" />
                  <span>Nova Entrada</span>
                </button>
                <button
                  onClick={() => {
                    setLaunchMenuOpen(false);
                    onOpenQuickExit();
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2.5 transition-colors"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-almox-saida" />
                  <span>Nova Saída</span>
                </button>
                <button
                  onClick={() => {
                    setLaunchMenuOpen(false);
                    navigate('/movimentacoes');
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-condensed uppercase tracking-wider font-bold text-almox-tinta hover:bg-almox-papel-3 flex items-center gap-2.5 transition-colors"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-almox-baixo" />
                  <span>Ajuste de Balanço</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
