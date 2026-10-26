import React, { useState } from 'react';
import { MovementForm } from '../components/movements/MovementForm';
import { KardexCard } from '../components/movements/KardexCard';
import { MovementHistory } from '../components/movements/MovementHistory';
import { BatchMovementForm } from '../components/movements/BatchMovementForm';
import { PlusCircle, FileText, History, Layers } from 'lucide-react';

export const MovementsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'lancamento' | 'lote' | 'kardex' | 'historico'>('lancamento');

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Cabeçalho da Página com Abas */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
            Ficha de Movimentação de Materiais
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Lançamentos individuais, grade em lote, ficha Kardex oficial e histórico
          </p>
        </div>

        {/* 4 Abas em estilo pill moderno */}
        <div className="flex items-center gap-1.5 p-1 bg-gray-100/90 rounded-2xl shrink-0 self-start sm:self-center print:hidden flex-wrap">
          <button
            onClick={() => setActiveTab('lancamento')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'lancamento'
                ? 'bg-white text-sige-purple shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <PlusCircle size={16} />
            <span>Lançar</span>
          </button>

          <button
            onClick={() => setActiveTab('lote')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'lote'
                ? 'bg-white text-sige-purple shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Layers size={16} />
            <span>Lançar em Lote</span>
          </button>

          <button
            onClick={() => setActiveTab('kardex')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'kardex'
                ? 'bg-white text-sige-purple shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <FileText size={16} />
            <span>Ficha (Kardex)</span>
          </button>

          <button
            onClick={() => setActiveTab('historico')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'historico'
                ? 'bg-white text-sige-purple shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <History size={16} />
            <span>Histórico Geral</span>
          </button>
        </div>
      </div>

      {/* Conteúdo da Aba Ativa */}
      {activeTab === 'lancamento' && (
        <MovementForm onSuccessTabChange={() => setActiveTab('historico')} />
      )}
      {activeTab === 'lote' && (
        <BatchMovementForm onSuccessTabChange={() => setActiveTab('historico')} />
      )}
      {activeTab === 'kardex' && <KardexCard />}
      {activeTab === 'historico' && <MovementHistory />}
    </div>
  );
};
