import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  ArrowLeftRight,
  ShoppingCart,
  RefreshCw,
  TrendingUp,
  Settings,
  X,
} from 'lucide-react';
import { useComputedMaterials } from '../../store/useInventoryStore';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const computedList = useComputedMaterials();
  const alertCount = computedList.filter((item) => item.needsReplenishment).length;

  const navItems = [
    {
      to: '/',
      label: 'Painel Inicial',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      to: '/planilha',
      label: 'Planilha de Estoque',
      icon: Boxes,
      badge: null,
    },
    {
      to: '/movimentacoes',
      label: 'Movimentações',
      icon: ArrowLeftRight,
      badge: null,
    },
    {
      to: '/compras',
      label: 'Solicitação de Compra',
      icon: ShoppingCart,
      badge: null,
    },
    {
      to: '/reposicao',
      label: 'Reposição',
      icon: RefreshCw,
      badge: alertCount > 0 ? alertCount : null,
      badgeColor: 'bg-rose-500 text-white',
    },
    {
      to: '/relatorios',
      label: 'Relatórios & Inteligência',
      icon: TrendingUp,
      badge: null,
    },
    {
      to: '/configuracoes',
      label: 'Configurações',
      icon: Settings,
      badge: null,
    },
  ];

  return (
    <>
      {/* Backdrop para mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-xs transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar: Desktop com hover expansível (w-16 -> w-60) e Mobile Drawer */}
      <aside
        className={`fixed top-14 bottom-0 left-0 z-40 bg-white border-r border-gray-200/80 shadow-sm flex flex-col justify-between transition-all duration-200 ease-in-out group/sidebar print:hidden ${
          mobileOpen
            ? 'translate-x-0 w-64'
            : '-translate-x-full md:translate-x-0 md:w-16 md:hover:w-60'
        }`}
      >
        <div className="flex-1 py-4 flex flex-col gap-1 overflow-y-auto overflow-x-hidden">
          {/* Cabeçalho mobile com botão de fechar */}
          <div className="flex md:hidden items-center justify-between px-4 pb-3 border-b border-gray-100">
            <span className="font-semibold text-gray-800 text-sm">Menu do Sistema</span>
            <button
              onClick={onCloseMobile}
              className="p-1 rounded-md text-gray-500 hover:bg-gray-100"
            >
              <X size={18} />
            </button>
          </div>

          {/* Lista de Navegação */}
          <nav className="flex flex-col gap-1 px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all relative select-none ${
                      isActive
                        ? 'bg-purple-100/70 text-sige-purple font-semibold shadow-xs'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/80'
                    }`
                  }
                  title={item.label}
                >
                  {({ isActive }) => (
                    <>
                      <div className="w-6 flex items-center justify-center shrink-0">
                        <Icon
                          size={20}
                          className={isActive ? 'text-sige-purple' : 'text-gray-500 group-hover/sidebar:text-gray-700'}
                        />
                      </div>

                      {/* Nome do item: oculto no estado estreito do desktop, visível no hover da sidebar */}
                      <span className="whitespace-nowrap transition-opacity duration-150 overflow-hidden text-ellipsis md:opacity-0 md:group-hover/sidebar:opacity-100 flex-1">
                        {item.label}
                      </span>

                      {/* Badge numérico */}
                      {item.badge !== null && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 md:opacity-0 md:group-hover/sidebar:opacity-100 transition-opacity ${item.badgeColor}`}
                        >
                          {item.badge}
                        </span>
                      )}

                      {/* Indicador de barra ativa no modo colapsado */}
                      {isActive && (
                        <div className="absolute left-0 top-2 bottom-2 w-1 bg-sige-purple rounded-r-md md:group-hover/sidebar:hidden" />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Rodapé da sidebar com versão */}
        <div className="p-3 border-t border-gray-100 text-center">
          <div className="text-[11px] text-gray-400 whitespace-nowrap overflow-hidden text-ellipsis md:opacity-0 md:group-hover/sidebar:opacity-100 transition-opacity">
            EstoqueLite v1.0
          </div>
        </div>
      </aside>

      {/* Barra de Navegação Inferior para Telas Pequenas (Mobile Bottom Bar) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 py-1 px-2 flex md:hidden items-center justify-around shadow-lg print:hidden">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-medium transition-colors relative ${
                  isActive ? 'text-sige-purple font-semibold' : 'text-gray-500'
                }`
              }
            >
              <Icon size={18} />
              <span className="mt-0.5 max-w-[55px] truncate">{item.label.split(' ')[0]}</span>
              {item.badge !== null && (
                <span className="absolute top-0.5 right-1 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </NavLink>
          );
        })}
      </nav>
    </>
  );
};
