import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { TopHeader } from './TopHeader';
import { QuickShortcuts } from './QuickShortcuts';
import { Sidebar } from './Sidebar';
import { Toast } from '../common/Toast';
import { QuickMovementModal } from '../inventory/QuickMovementModal';
import { GlobalSearchModal } from '../common/GlobalSearchModal';
import { MovementType } from '../../types';

export interface LayoutContextType {
  openQuickMovement: (type: MovementType, materialId?: string) => void;
}

export const LayoutContext = React.createContext<LayoutContextType>({
  openQuickMovement: () => {},
});

export const useLayoutContext = () => React.useContext(LayoutContext);

export const Layout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickMovementState, setQuickMovementState] = useState<{
    isOpen: boolean;
    type: MovementType;
    materialId?: string;
  }>({
    isOpen: false,
    type: 'IN',
  });

  const openQuickMovement = (type: MovementType, materialId?: string) => {
    setQuickMovementState({
      isOpen: true,
      type,
      materialId,
    });
  };

  return (
    <LayoutContext.Provider value={{ openQuickMovement }}>
      <div className="min-h-screen bg-sige-bg text-sige-text flex flex-col font-sans">
        {/* Top Header Roxo */}
        <TopHeader onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)} />

        {/* Barra de Atalhos Rápidos Roxo Escuro */}
        <QuickShortcuts
          onOpenQuickEntry={() => openQuickMovement('IN')}
          onOpenQuickExit={() => openQuickMovement('OUT')}
        />

        {/* Corpo: Sidebar Fixa + Área de Conteúdo */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <Sidebar
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          {/* Área Principal com espaçamento para desktop (sidebar de 4rem / 64px) */}
          <main className="flex-1 md:ml-16 transition-all duration-200 p-3 sm:p-6 pb-20 md:pb-8 max-w-7xl mx-auto w-full overflow-y-auto">
            <Outlet />
          </main>
        </div>

        {/* Modal Global de Movimentação Rápida */}
        <QuickMovementModal
          isOpen={quickMovementState.isOpen}
          onClose={() => setQuickMovementState((prev) => ({ ...prev, isOpen: false }))}
          defaultType={quickMovementState.type}
          initialMaterialId={quickMovementState.materialId}
        />

        {/* Modal Spotlight de Busca Global (Ctrl+K) */}
        <GlobalSearchModal />

        {/* Toast de Feedback */}
        <Toast />
      </div>
    </LayoutContext.Provider>
  );
};
