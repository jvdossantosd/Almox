import React, { useEffect } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export const Toast: React.FC = () => {
  const activeToast = useInventoryStore((state) => state.activeToast);
  const hideToast = useInventoryStore((state) => state.hideToast);

  useEffect(() => {
    if (activeToast) {
      const timer = setTimeout(() => {
        hideToast();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [activeToast, hideToast]);

  if (!activeToast) return null;

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
    error: <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />,
    info: <Info className="w-5 h-5 text-blue-500 shrink-0" />,
  };

  const bgStyles = {
    success: 'bg-white border-emerald-200 text-gray-800 shadow-emerald-500/10',
    error: 'bg-white border-red-200 text-gray-800 shadow-red-500/10',
    info: 'bg-white border-blue-200 text-gray-800 shadow-blue-500/10',
  }[activeToast.type];

  return (
    <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom-5 duration-200 print:hidden">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl max-w-md ${bgStyles}`}
      >
        {icons[activeToast.type]}
        <p className="text-sm font-medium leading-snug flex-1">{activeToast.message}</p>
        {activeToast.onUndo && (
          <button
            onClick={() => {
              activeToast.onUndo?.();
              hideToast();
            }}
            className="px-2.5 py-1 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-lg transition-colors shrink-0 shadow-sm"
          >
            {activeToast.undoLabel || 'Desfazer'}
          </button>
        )}
        <button
          onClick={hideToast}
          className="p-1 text-gray-400 hover:text-gray-600 rounded-md transition-colors"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
