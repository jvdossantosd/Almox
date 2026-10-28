import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Masthead } from './Masthead';
import { MobileNavBar } from './MobileNavBar';
import { Toast } from '../common/Toast';
import { QuickMovementModal } from '../inventory/QuickMovementModal';
import { GlobalSearchModal } from '../common/GlobalSearchModal';
import { AuditTrailModal } from '../common/AuditTrailModal';
import { MovementType } from '../../types';

export interface LayoutContextType {
  openQuickMovement: (type: MovementType, materialId?: string) => void;
  openAuditModal: () => void;
}

export const LayoutContext = React.createContext<LayoutContextType>({
  openQuickMovement: () => {},
  openAuditModal: () => {},
});

export const useLayoutContext = () => React.useContext(LayoutContext);

export const Layout: React.FC = () => {
  const [quickMovementState, setQuickMovementState] = useState<{
    isOpen: boolean;
    type: MovementType;
    materialId?: string;
  }>({
    isOpen: false,
    type: 'IN',
  });

  const [auditModalOpen, setAuditModalOpen] = useState(false);

  const openQuickMovement = (type: MovementType, materialId?: string) => {
    setQuickMovementState({
      isOpen: true,
      type,
      materialId,
    });
  };

  const openAuditModal = () => {
    setAuditModalOpen(true);
  };

  return (
    <LayoutContext.Provider value={{ openQuickMovement, openAuditModal }}>
      <div className="min-h-screen bg-almox-papel text-almox-tinta flex flex-col font-sans selection:bg-almox-sinal selection:text-almox-tinta">
        {/* Top Masthead & Status Strip */}
        <Masthead
          onOpenQuickEntry={() => openQuickMovement('IN')}
          onOpenQuickExit={() => openQuickMovement('OUT')}
          onOpenAuditModal={openAuditModal}
        />

        {/* Conteúdo Principal das Telas */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12">
          <Outlet />
        </main>

        {/* Barra de Navegação Inferior Mobile */}
        <MobileNavBar
          onOpenQuickLaunch={() => openQuickMovement('IN')}
          onOpenAuditModal={openAuditModal}
        />

        {/* Modal de Movimentação Rápida (Entrada / Saída) */}
        <QuickMovementModal
          isOpen={quickMovementState.isOpen}
          onClose={() => setQuickMovementState((prev) => ({ ...prev, isOpen: false }))}
          defaultType={quickMovementState.type}
          initialMaterialId={quickMovementState.materialId}
        />

        {/* Modal de Busca Global (Ctrl+K) */}
        <GlobalSearchModal />

        {/* Modal de Trilha de Auditoria */}
        <AuditTrailModal
          isOpen={auditModalOpen}
          onClose={() => setAuditModalOpen(false)}
        />

        {/* Toasts de Feedback Reversíveis */}
        <Toast />
      </div>
    </LayoutContext.Provider>
  );
};
