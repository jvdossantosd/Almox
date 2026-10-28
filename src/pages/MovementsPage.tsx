import React, { useState } from 'react';
import { MovementForm } from '../components/movements/MovementForm';
import { KardexCard } from '../components/movements/KardexCard';
import { MovementHistory } from '../components/movements/MovementHistory';
import { BatchMovementForm } from '../components/movements/BatchMovementForm';
import { PageHeader } from '../components/layout/PageHeader';
import { Tabs } from '../components/ui/Tabs';

export const MovementsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'lancamento' | 'lote' | 'kardex' | 'historico'>('lancamento');

  const movementTabs = [
    { id: 'lancamento', label: 'Lançar Avulso', icon: 'plus' as const },
    { id: 'lote', label: 'Lançar em Lote', icon: 'stack' as const },
    { id: 'kardex', label: 'Ficha Kardex (A4)', icon: 'fileText' as const },
    { id: 'historico', label: 'Histórico Geral', icon: 'clock' as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="LIVRO DE MOVIMENTAÇÕES"
        subtitle="REGISTRO DIÁRIO DE ENTRADAS, SAÍDAS E AJUSTES DE INVENTÁRIO"
        stamp="REGISTRO CONTÁBIL"
        meta={
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs uppercase text-almox-aco tracking-wider">LIVRO Nº</span>
            <span className="font-mono font-bold text-xs bg-almox-papel-2 border border-almox-linha px-2 py-0.5 text-almox-tinta">
              01/2026
            </span>
          </div>
        }
      />

      <div className="print:hidden">
        <Tabs
          tabs={movementTabs}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as typeof activeTab)}
        />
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
