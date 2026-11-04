import React, { useEffect } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { Icon } from './Icon';

export const Toast: React.FC = () => {
  const activeToast = useInventoryStore((state) => state.activeToast);
  const hideToast = useInventoryStore((state) => state.hideToast);

  useEffect(() => {
    if (activeToast) {
      const timer = setTimeout(() => {
        hideToast();
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [activeToast, hideToast]);

  if (!activeToast) return null;

  const iconName = {
    success: 'check-circle' as const,
    error: 'warning-octagon' as const,
    info: 'warning-circle' as const,
  }[activeToast.type];

  const iconColor = {
    success: 'text-almox-ok',
    error: 'text-almox-critico',
    info: 'text-almox-saida',
  }[activeToast.type];

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 sm:right-5 z-[60] animate-in slide-in-from-bottom-5 duration-150 print:hidden select-none">
      <div className="flex items-center gap-3 px-4 py-3 bg-almox-papel-2 border-2 border-almox-tinta rounded-almox shadow-hard max-w-md">
        <Icon name={iconName} size="md" className={iconColor} />
        <p className="font-sans text-sm font-semibold text-almox-tinta leading-snug flex-1">
          {activeToast.message}
        </p>

        {activeToast.onUndo && (
          <button
            onClick={() => {
              activeToast.onUndo?.();
              hideToast();
            }}
            className="px-2.5 py-1 text-xs font-condensed font-bold uppercase tracking-wider bg-almox-sinal hover:bg-almox-sinal/80 text-almox-tinta border border-almox-tinta rounded-almox-sm shadow-hard-sm active:translate-x-[1px] active:translate-y-[1px] transition-all shrink-0"
          >
            {activeToast.undoLabel || 'Desfazer'}
          </button>
        )}

        <button
          onClick={hideToast}
          className="text-almox-aco hover:text-almox-tinta p-1 rounded-almox-sm transition-colors"
          title="Fechar notificação"
        >
          <Icon name="close" size="xs" />
        </button>
      </div>
    </div>
  );
};
