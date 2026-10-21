import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ShoppingCart,
  RefreshCw,
} from 'lucide-react';
import { useComputedMaterials } from '../../store/useInventoryStore';

interface QuickShortcutsProps {
  onOpenQuickEntry: () => void;
  onOpenQuickExit: () => void;
}

export const QuickShortcuts: React.FC<QuickShortcutsProps> = ({
  onOpenQuickEntry,
  onOpenQuickExit,
}) => {
  const navigate = useNavigate();
  const computedList = useComputedMaterials();
  const alertCount = computedList.filter((item) => item.needsReplenishment).length;

  return (
    <div className="bg-sige-purple-dark text-white border-b border-purple-900/60 shadow-inner px-3 sm:px-6 py-2.5 overflow-x-auto print:hidden">
      <div className="max-w-7xl mx-auto flex items-center gap-2 sm:gap-3 min-w-max">
        {/* 1. Nova Entrada */}
        <button
          onClick={onOpenQuickEntry}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-emerald-600/30 text-white hover:text-emerald-300 border border-white/10 hover:border-emerald-500/40 transition-all duration-150 group shadow-sm"
          title="Registrar nova entrada de material"
        >
          <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <ArrowDownLeft size={16} className="stroke-[2.5]" />
          </div>
          <span className="text-xs sm:text-sm font-semibold tracking-wide">Nova Entrada</span>
        </button>

        {/* 2. Nova Saída */}
        <button
          onClick={onOpenQuickExit}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-amber-600/30 text-white hover:text-amber-300 border border-white/10 hover:border-amber-500/40 transition-all duration-150 group shadow-sm"
          title="Registrar nova saída de material"
        >
          <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
            <ArrowUpRight size={16} className="stroke-[2.5]" />
          </div>
          <span className="text-xs sm:text-sm font-semibold tracking-wide">Nova Saída</span>
        </button>

        <div className="h-6 w-px bg-white/15 mx-1" />

        {/* 3. Materiais */}
        <button
          onClick={() => navigate('/planilha')}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 hover:border-white/25 transition-all duration-150 group shadow-sm"
          title="Ver todos os materiais na Planilha de Estoque"
        >
          <div className="w-6 h-6 rounded-lg bg-purple-400/20 text-purple-300 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Boxes size={16} />
          </div>
          <span className="text-xs sm:text-sm font-semibold tracking-wide">Materiais</span>
        </button>

        {/* 4. Solicitar Compra */}
        <button
          onClick={() => navigate('/compras?nova=true')}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 hover:border-white/25 transition-all duration-150 group shadow-sm"
          title="Criar nova solicitação de compra de materiais"
        >
          <div className="w-6 h-6 rounded-lg bg-blue-400/20 text-blue-300 flex items-center justify-center group-hover:scale-110 transition-transform">
            <ShoppingCart size={16} />
          </div>
          <span className="text-xs sm:text-sm font-semibold tracking-wide">Solicitar Compra</span>
        </button>

        {/* 5. Reposição */}
        <button
          onClick={() => navigate('/reposicao')}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 hover:border-white/25 transition-all duration-150 group shadow-sm relative"
          title="Painel visual de itens que precisam de reposição"
        >
          <div className="w-6 h-6 rounded-lg bg-rose-400/20 text-rose-300 flex items-center justify-center group-hover:scale-110 transition-transform">
            <RefreshCw size={15} />
          </div>
          <span className="text-xs sm:text-sm font-semibold tracking-wide">Reposição</span>
          {alertCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white animate-pulse">
              {alertCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
