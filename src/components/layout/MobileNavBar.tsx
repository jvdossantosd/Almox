import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Icon } from '../common/Icon';

interface MobileNavBarProps {
  onOpenQuickLaunch: () => void;
  onOpenAuditModal?: () => void;
}

export const MobileNavBar: React.FC<MobileNavBarProps> = ({
  onOpenQuickLaunch,
  onOpenAuditModal,
}) => {
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      {/* Barra Inferior Fixa */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-almox-papel-2 border-t-2 border-almox-tinta h-16 px-2 flex items-center justify-around select-none shadow-hard print:hidden">
        {/* 1. Painel */}
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 h-full text-[10px] font-condensed font-bold uppercase tracking-wider transition-colors ${
              isActive ? 'text-almox-tinta font-extrabold' : 'text-almox-aco hover:text-almox-tinta'
            }`
          }
        >
          <Icon name="archive" size="sm" />
          <span className="mt-0.5">PAINEL</span>
        </NavLink>

        {/* 2. Estoque */}
        <NavLink
          to="/estoque"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 h-full text-[10px] font-condensed font-bold uppercase tracking-wider transition-colors ${
              isActive ? 'text-almox-tinta font-extrabold' : 'text-almox-aco hover:text-almox-tinta'
            }`
          }
        >
          <Icon name="tray" size="sm" />
          <span className="mt-0.5">ESTOQUE</span>
        </NavLink>

        {/* 3. Botão Central "+" (Lançar) */}
        <div className="relative -top-3">
          <button
            onClick={onOpenQuickLaunch}
            className="w-12 h-12 rounded-full bg-almox-sinal border-2 border-almox-tinta text-almox-tinta flex items-center justify-center shadow-hard active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--almox-tinta)] transition-transform"
            title="Lançamento Rápido"
          >
            <Icon name="plus" size="md" className="stroke-[3]" />
          </button>
        </div>

        {/* 4. Movimentações */}
        <NavLink
          to="/movimentacoes"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 h-full text-[10px] font-condensed font-bold uppercase tracking-wider transition-colors ${
              isActive ? 'text-almox-tinta font-extrabold' : 'text-almox-aco hover:text-almox-tinta'
            }`
          }
        >
          <Icon name="sort" size="sm" />
          <span className="mt-0.5">FLUXO</span>
        </NavLink>

        {/* 5. Mais */}
        <button
          onClick={() => setDrawerOpen((prev) => !prev)}
          className="flex flex-col items-center justify-center w-14 h-full text-[10px] font-condensed font-bold uppercase tracking-wider text-almox-aco hover:text-almox-tinta"
        >
          <Icon name="dots" size="sm" />
          <span className="mt-0.5">MAIS</span>
        </button>
      </nav>

      {/* Gaveta / Drawer Mobile para opções extras */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="bg-almox-papel-2 border-t-2 border-almox-tinta p-5 rounded-t-almox shadow-hard-lg space-y-2 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-almox-linha">
              <span className="font-condensed font-bold uppercase tracking-wider text-sm text-almox-tinta">
                Menu de Almoxarifado
              </span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1 rounded-almox-sm border border-almox-linha text-almox-tinta"
              >
                <Icon name="close" size="xs" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/compras');
                }}
                className="p-3 bg-almox-papel border border-almox-linha rounded-almox text-left hover:border-almox-tinta flex flex-col gap-1"
              >
                <Icon name="cart" size="md" className="text-almox-tinta" />
                <span className="font-condensed font-bold uppercase text-xs text-almox-tinta">
                  Compras
                </span>
                <span className="text-[10px] text-almox-aco">Solicitações oficiais</span>
              </button>

              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/reposicao');
                }}
                className="p-3 bg-almox-papel border border-almox-linha rounded-almox text-left hover:border-almox-tinta flex flex-col gap-1"
              >
                <Icon name="warning" size="md" className="text-almox-baixo" />
                <span className="font-condensed font-bold uppercase text-xs text-almox-tinta">
                  Reposição
                </span>
                <span className="text-[10px] text-almox-aco">Itens em alerta</span>
              </button>

              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/relatorios');
                }}
                className="p-3 bg-almox-papel border border-almox-linha rounded-almox text-left hover:border-almox-tinta flex flex-col gap-1"
              >
                <Icon name="file" size="md" className="text-almox-saida" />
                <span className="font-condensed font-bold uppercase text-xs text-almox-tinta">
                  Relatórios
                </span>
                <span className="text-[10px] text-almox-aco">Curva ABC e custos</span>
              </button>

              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/configuracoes');
                }}
                className="p-3 bg-almox-papel border border-almox-linha rounded-almox text-left hover:border-almox-tinta flex flex-col gap-1"
              >
                <Icon name="gear" size="md" className="text-almox-tinta" />
                <span className="font-condensed font-bold uppercase text-xs text-almox-tinta">
                  Ajustes
                </span>
                <span className="text-[10px] text-almox-aco">Parâmetros & Backup</span>
              </button>
            </div>

            {onOpenAuditModal && (
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenAuditModal();
                }}
                className="w-full mt-2 py-2.5 px-3 bg-almox-papel-3 border border-almox-linha rounded-almox text-xs font-condensed font-bold uppercase text-almox-tinta flex items-center justify-center gap-2"
              >
                <Icon name="clipboard" size="sm" />
                <span>Trilha de Auditoria</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
