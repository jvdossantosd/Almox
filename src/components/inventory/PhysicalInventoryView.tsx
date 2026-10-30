import React, { useState, useMemo } from 'react';
import { MaterialStockComputed } from '../../types';
import { useInventoryStore } from '../../store/useInventoryStore';
import { formatNumber, parseLocaleNumber } from '../../lib/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../common/Modal';
import { Icon } from '../common/Icon';

interface PhysicalInventoryViewProps {
  computedMaterials: MaterialStockComputed[];
  onFinish?: () => void;
}

export const PhysicalInventoryView: React.FC<PhysicalInventoryViewProps> = ({
  computedMaterials,
  onFinish,
}) => {
  const addInventoryAdjustment = useInventoryStore((state) => state.addInventoryAdjustment);
  const showToast = useInventoryStore((state) => state.showToast);

  // Filtros locais
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('TODAS');
  const [onlyDivergent, setOnlyDivergent] = useState(false);

  // Metadados do balanço
  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const [documentNumber, setDocumentNumber] = useState(`INV-${todayStr}`);
  const [responsible, setResponsible] = useState('Almoxarife');
  const [notes, setNotes] = useState('');

  // Estado das contagens digitadas: Map<materialId, string>
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [isApplying, setIsApplying] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(computedMaterials.map((c) => c.material.category));
    return ['TODAS', ...Array.from(set).sort()];
  }, [computedMaterials]);

  // Lista com contagens e diferenças calculadas
  const inventoryRows = useMemo(() => {
    return computedMaterials.map((item) => {
      const mat = item.material;
      const countInput = counts[mat.id];
      const hasCount = countInput !== undefined && countInput.trim() !== '';
      const countedValue = hasCount ? parseLocaleNumber(countInput) : null;
      const diff = countedValue !== null ? countedValue - item.currentStock : 0;
      const hasDivergence = countedValue !== null && Math.abs(diff) >= 1e-4;

      return {
        ...item,
        countInput: countInput ?? '',
        hasCount,
        countedValue,
        diff,
        hasDivergence,
      };
    });
  }, [computedMaterials, counts]);

  // Filtragem
  const filteredRows = useMemo(() => {
    return inventoryRows.filter((row) => {
      const mat = row.material;
      const search = searchTerm.toLowerCase();
      const matchSearch =
        mat.name.toLowerCase().includes(search) ||
        mat.code.toLowerCase().includes(search) ||
        (mat.location && mat.location.toLowerCase().includes(search));

      const matchCat = categoryFilter === 'TODAS' || mat.category === categoryFilter;
      const matchDivergence = !onlyDivergent || row.hasDivergence;

      return matchSearch && matchCat && matchDivergence;
    });
  }, [inventoryRows, searchTerm, categoryFilter, onlyDivergent]);

  // Resumo estatístico
  const stats = useMemo(() => {
    const countedRows = inventoryRows.filter((r) => r.hasCount);
    const divergentRows = inventoryRows.filter((r) => r.hasDivergence);
    const positiveRows = divergentRows.filter((r) => r.diff > 0);
    const negativeRows = divergentRows.filter((r) => r.diff < 0);

    return {
      totalMaterials: inventoryRows.length,
      totalCounted: countedRows.length,
      totalDivergent: divergentRows.length,
      positiveCount: positiveRows.length,
      negativeCount: negativeRows.length,
      divergentItems: divergentRows,
    };
  }, [inventoryRows]);

  const handleCountChange = (materialId: string, value: string) => {
    setCounts((prev) => ({
      ...prev,
      [materialId]: value,
    }));
  };

  const handleFillAllWithCurrent = () => {
    const newCounts: Record<string, string> = {};
    computedMaterials.forEach((c) => {
      newCounts[c.material.id] = String(c.currentStock);
    });
    setCounts(newCounts);
    showToast('Todas as contagens foram pré-preenchidas com o saldo do sistema.');
  };

  const handleClearCounts = () => {
    setCounts({});
    showToast('Contagens limpas.');
  };

  const handleOpenConfirm = () => {
    if (!responsible.trim()) {
      showToast('Por favor, informe o responsável pela contagem.', 'error');
      return;
    }
    if (stats.totalDivergent === 0) {
      showToast('Não há divergências para ajustar entre os itens contados.', 'info');
      return;
    }
    setIsConfirmModalOpen(true);
  };

  const handleApplyAdjustments = () => {
    setIsApplying(true);
    let successCount = 0;

    for (const item of stats.divergentItems) {
      if (item.countedValue !== null) {
        const res = addInventoryAdjustment(
          item.material.id,
          item.countedValue,
          responsible,
          documentNumber,
          notes || `Inventário Físico: contagem física de ${item.countedValue} ${item.material.unit}`
        );
        if (res.success) {
          successCount++;
        }
      }
    }

    setIsApplying(false);
    setIsConfirmModalOpen(false);
    setCounts({});
    showToast(`${successCount} ajuste(s) de inventário aplicados com sucesso!`, 'success');
    if (onFinish) onFinish();
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho Técnico da Contagem */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] uppercase font-bold tracking-widest text-almox-aco">
              BALANÇO FÍSICO DE PRATELEIRA
            </span>
          </div>
          <h2 className="font-display font-semibold text-xl sm:text-2xl text-almox-tinta uppercase tracking-tight">
            CONTAGEM DE INVENTÁRIO FÍSICO
          </h2>
          <p className="text-xs text-almox-aco mt-0.5">
            Insira a quantidade física real conferida nas prateleiras para apuração de sobras e faltas.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            icon="print"
          >
            IMPRIMIR FOLHA
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleFillAllWithCurrent}
            icon="check"
          >
            PREENCHER C/ SALDO
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearCounts}
            icon="undo"
          >
            LIMPAR
          </Button>
        </div>
      </div>

      {/* Metadados e Parâmetros do Balanço */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Nº Documento / Balanço *
          </label>
          <input
            type="text"
            value={documentNumber}
            onChange={(e) => setDocumentNumber(e.target.value)}
            className="w-full h-9 px-3 bg-almox-papel border border-almox-linha text-xs font-bold text-almox-tinta focus:border-almox-tinta focus:outline-none"
            placeholder="Ex: INV-20261021"
          />
        </div>
        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Responsável pela Contagem *
          </label>
          <input
            type="text"
            value={responsible}
            onChange={(e) => setResponsible(e.target.value)}
            className="w-full h-9 px-3 bg-almox-papel border border-almox-linha font-sans text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
            placeholder="Nome do conferente"
          />
        </div>
        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Observações Gerais
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-9 px-3 bg-almox-papel border border-almox-linha font-sans text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
            placeholder="Ex: Balanço geral anual do Almoxarifado Central"
          />
        </div>
      </div>

      {/* Cards de Resumo da Auditoria */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div className="bg-almox-papel-2 p-3.5 border border-almox-linha">
          <p className="text-[10px] font-bold text-almox-aco uppercase tracking-wider">ITENS CONTADOS</p>
          <p className="text-xl font-black text-almox-tinta mt-1 tabular-nums">
            {stats.totalCounted} <span className="text-xs font-normal text-almox-aco">/ {stats.totalMaterials}</span>
          </p>
        </div>

        <div className="bg-almox-papel-2 p-3.5 border border-almox-status-baixo">
          <p className="text-[10px] font-bold text-almox-status-baixo uppercase tracking-wider">COM DIVERGÊNCIA</p>
          <p className="text-xl font-black text-almox-status-baixo mt-1 tabular-nums">
            {stats.totalDivergent}
          </p>
        </div>

        <div className="bg-almox-papel-2 p-3.5 border border-almox-status-ok">
          <p className="text-[10px] font-bold text-almox-status-ok uppercase tracking-wider">SOBRAS (+)</p>
          <p className="text-xl font-black text-almox-status-ok mt-1 tabular-nums">
            {stats.positiveCount}
          </p>
        </div>

        <div className="bg-almox-papel-2 p-3.5 border border-almox-status-critico">
          <p className="text-[10px] font-bold text-almox-status-critico uppercase tracking-wider">FALTAS / PERDAS (-)</p>
          <p className="text-xl font-black text-almox-status-critico mt-1 tabular-nums">
            {stats.negativeCount}
          </p>
        </div>
      </div>

      {/* Filtros da Tabela */}
      <div className="bg-almox-papel-2 p-3 border border-almox-tinta flex flex-wrap items-center justify-between gap-3 print:hidden font-mono text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px]">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-almox-aco pointer-events-none">
              <Icon name="search" size={14} />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar código, nome ou localização..."
              className="w-full h-8 pl-8 pr-3 text-xs bg-almox-papel border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8 px-2.5 bg-almox-papel border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs font-semibold text-almox-tinta cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDivergent}
              onChange={(e) => setOnlyDivergent(e.target.checked)}
              className="h-4 w-4 border-almox-tinta text-almox-tinta rounded-none focus:ring-0"
            />
            <span className="uppercase text-[11px]">Apenas com divergência</span>
          </label>
        </div>

        <Button
          variant="primary"
          size="md"
          disabled={stats.totalDivergent === 0}
          onClick={handleOpenConfirm}
          icon="check"
        >
          APLICAR AJUSTES ({stats.totalDivergent})
        </Button>
      </div>

      {/* Folha de Contagem (Tabela) */}
      <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse font-mono">
            <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-3">CÓDIGO</th>
                <th className="py-2.5 px-4 font-sans font-semibold">MATERIAL</th>
                <th className="py-2.5 px-3">LOCAL</th>
                <th className="py-2.5 px-4 text-right">SALDO SISTEMA</th>
                <th className="py-2.5 px-4 text-center w-36">CONTADO (FÍSICO)</th>
                <th className="py-2.5 px-4 text-right">DIFERENÇA</th>
                <th className="py-2.5 px-3 text-center">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-almox-linha">
              {filteredRows.map((row) => {
                const mat = row.material;
                const isDivergent = row.hasDivergence;
                const isOver = row.diff > 0;

                return (
                  <tr
                    key={mat.id}
                    className={`transition-colors hover:bg-almox-papel ${
                      isDivergent ? (isOver ? 'bg-[#3F5E8C]/10' : 'bg-[#D13B2E]/10') : ''
                    }`}
                  >
                    <td className="py-2 px-3 font-bold text-almox-tinta">
                      {mat.code}
                    </td>
                    <td className="py-2 px-4 font-sans">
                      <p className="font-semibold text-almox-tinta">{mat.name}</p>
                      <p className="text-[10px] text-almox-aco font-mono uppercase">{mat.category}</p>
                    </td>
                    <td className="py-2 px-3 text-almox-aco">
                      {mat.location || '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-bold text-almox-tinta tabular-nums">
                      {formatNumber(row.currentStock)} {mat.unit}
                    </td>
                    <td className="py-2 px-4 text-center">
                      <input
                        type="text"
                        value={row.countInput}
                        onChange={(e) => handleCountChange(mat.id, e.target.value)}
                        placeholder="Contar..."
                        className={`w-28 text-center text-xs font-bold py-1 px-2 border focus:outline-none tabular-nums ${
                          isDivergent
                            ? 'border-2 border-almox-status-baixo bg-almox-papel text-almox-tinta'
                            : 'border border-almox-linha bg-almox-papel text-almox-tinta'
                        }`}
                      />
                    </td>
                    <td className="py-2 px-4 text-right font-bold tabular-nums">
                      {!row.hasCount ? (
                        <span className="text-almox-linha">—</span>
                      ) : !isDivergent ? (
                        <span className="text-almox-status-ok">0,00</span>
                      ) : (
                        <span className={isOver ? 'text-almox-saida' : 'text-almox-status-critico'}>
                          {isOver ? `+${formatNumber(row.diff)}` : formatNumber(row.diff)} {mat.unit}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {!row.hasCount ? (
                        <Badge variant="neutral" size="xs">NÃO CONTADO</Badge>
                      ) : !isDivergent ? (
                        <Badge variant="success" size="xs" dot>CONFERE</Badge>
                      ) : isOver ? (
                        <Badge variant="saida" size="xs">SOBRA (+)</Badge>
                      ) : (
                        <Badge variant="danger" size="xs">FALTA (-)</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Confirmação dos Ajustes */}
      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        title="APLICAR AJUSTES DE INVENTÁRIO FÍSICO"
        subtitle={`SERÃO LANÇADAS MOVIMENTAÇÕES DE BALANÇO COM O DOCUMENTO "${documentNumber}"`}
        maxWidth="lg"
      >
        <div className="space-y-4 font-mono text-xs">
          <p className="text-xs text-almox-tinta font-sans">
            Você está prestes a aplicar <strong>{stats.totalDivergent} ajustes</strong> de inventário. O saldo de cada material divergente será recalculado para coincidir exatamente com a contagem física digitada.
          </p>

          <div className="max-h-60 overflow-y-auto border border-almox-tinta divide-y divide-almox-linha bg-almox-papel-2">
            {stats.divergentItems.map((item) => (
              <div key={item.material.id} className="p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-almox-tinta mr-2">[{item.material.code}]</span>
                  <span className="font-sans font-semibold text-almox-tinta">{item.material.name}</span>
                  <div className="text-[11px] text-almox-aco mt-0.5">
                    Saldo atual: {formatNumber(item.currentStock)} → Contado: <strong>{formatNumber(item.countedValue ?? 0)} {item.material.unit}</strong>
                  </div>
                </div>
                <div className="text-right">
                  {item.diff > 0 ? (
                    <span className="font-bold text-almox-status-ok flex items-center gap-1">
                      <Icon name="arrow-up" size={14} /> Entrada +{formatNumber(item.diff)}
                    </span>
                  ) : (
                    <span className="font-bold text-almox-status-critico flex items-center gap-1">
                      <Icon name="arrow-down" size={14} /> Saída {formatNumber(item.diff)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-almox-linha">
            <Button
              variant="ghost"
              size="md"
              onClick={() => setIsConfirmModalOpen(false)}
              disabled={isApplying}
            >
              CANCELAR
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleApplyAdjustments}
              isLoading={isApplying}
              icon="check"
            >
              CONFIRMAR E AJUSTAR ESTOQUE
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
