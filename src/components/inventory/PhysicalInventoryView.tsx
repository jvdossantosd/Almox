import React, { useState, useMemo } from 'react';
import { MaterialStockComputed } from '../../types';
import { useInventoryStore } from '../../store/useInventoryStore';
import { formatNumber, parseLocaleNumber } from '../../lib/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../common/Modal';
import {
  ClipboardCheck,
  Search,
  Printer,
  CheckCircle2,
  ArrowUpCircle,
  ArrowDownCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

interface PhysicalInventoryViewProps {
  computedMaterials: MaterialStockComputed[];
  onFinish?: () => void;
}

export const PhysicalInventoryView: React.FC<PhysicalInventoryViewProps> = ({
  computedMaterials,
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
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Contagem */}
      <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-purple-100 text-purple-700 rounded-xl">
              <ClipboardCheck size={22} />
            </span>
            <h2 className="text-xl font-bold text-gray-900 font-display">
              Contagem de Inventário Físico
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Digite a quantidade física contada na prateleira. O sistema calcula a diferença e gera os ajustes de entrada/saída automaticamente.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            icon={Printer}
          >
            Imprimir Folha
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleFillAllWithCurrent}
            icon={Sparkles}
          >
            Preencher c/ Saldo
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearCounts}
            icon={RotateCcw}
          >
            Limpar
          </Button>
        </div>
      </div>

      {/* Metadados e Parâmetros do Balanço */}
      <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Nº Documento / Balanço *
          </label>
          <input
            type="text"
            value={documentNumber}
            onChange={(e) => setDocumentNumber(e.target.value)}
            className="w-full text-xs font-medium px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
            placeholder="Ex: INV-20261021"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Responsável pela Contagem *
          </label>
          <input
            type="text"
            value={responsible}
            onChange={(e) => setResponsible(e.target.value)}
            className="w-full text-xs font-medium px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
            placeholder="Nome do almoxarife"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Observações Gerais
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full text-xs font-medium px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
            placeholder="Ex: Balanço geral anual do Almoxarifado Central"
          />
        </div>
      </div>

      {/* Cards de Resumo da Auditoria */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Itens Contados</p>
          <p className="text-xl font-black text-gray-900 mt-1">
            {stats.totalCounted} <span className="text-xs font-normal text-gray-400">/ {stats.totalMaterials}</span>
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Com Divergência</p>
          <p className="text-xl font-black text-amber-600 mt-1">
            {stats.totalDivergent}
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Sobras (+)</p>
          <p className="text-xl font-black text-emerald-600 mt-1">
            {stats.positiveCount}
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-[11px] font-bold text-red-700 uppercase tracking-wider">Faltas / Perdas (-)</p>
          <p className="text-xl font-black text-red-600 mt-1">
            {stats.negativeCount}
          </p>
        </div>
      </div>

      {/* Filtros da Tabela */}
      <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sige flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por código, nome ou localização..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="py-1.5 px-3 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDivergent}
              onChange={(e) => setOnlyDivergent(e.target.checked)}
              className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4"
            />
            <span>Apenas com divergência</span>
          </label>
        </div>

        <Button
          variant="primary"
          size="md"
          disabled={stats.totalDivergent === 0}
          onClick={handleOpenConfirm}
          icon={CheckCircle2}
        >
          Aplicar Ajustes ({stats.totalDivergent})
        </Button>
      </div>

      {/* Folha de Contagem (Tabela) */}
      <div className="bg-white rounded-2xl shadow-sige border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-gray-50/90 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Material</th>
                <th className="py-3 px-4">Localização</th>
                <th className="py-3 px-4 text-right">Saldo Sistema</th>
                <th className="py-3 px-4 text-center w-36">Contado (Físico)</th>
                <th className="py-3 px-4 text-right">Diferença</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredRows.map((row) => {
                const mat = row.material;
                const isDivergent = row.hasDivergence;
                const isOver = row.diff > 0;

                return (
                  <tr
                    key={mat.id}
                    className={`transition-colors hover:bg-gray-50/70 ${
                      isDivergent ? (isOver ? 'bg-blue-50/20' : 'bg-red-50/20') : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono font-bold text-gray-600">
                      {mat.code}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-gray-900">{mat.name}</p>
                      <p className="text-[10px] text-gray-400">{mat.category}</p>
                    </td>
                    <td className="py-2.5 px-4 text-gray-500 font-mono">
                      {mat.location || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-gray-800">
                      {formatNumber(row.currentStock)} {mat.unit}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <input
                        type="text"
                        value={row.countInput}
                        onChange={(e) => handleCountChange(mat.id, e.target.value)}
                        placeholder="Digitar..."
                        className={`w-28 text-center text-xs font-bold py-1.5 px-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-purple-600 ${
                          isDivergent
                            ? 'border-amber-400 bg-amber-50/40 text-gray-900'
                            : 'border-gray-300 bg-white text-gray-900'
                        }`}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold">
                      {!row.hasCount ? (
                        <span className="text-gray-300">—</span>
                      ) : !isDivergent ? (
                        <span className="text-emerald-600">0,00</span>
                      ) : (
                        <span className={isOver ? 'text-blue-600' : 'text-red-600'}>
                          {isOver ? `+${formatNumber(row.diff)}` : formatNumber(row.diff)} {mat.unit}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      {!row.hasCount ? (
                        <Badge variant="neutral" size="sm">Não contado</Badge>
                      ) : !isDivergent ? (
                        <Badge variant="success" size="sm" dot>Bateu</Badge>
                      ) : isOver ? (
                        <Badge variant="info" size="sm">Sobra</Badge>
                      ) : (
                        <Badge variant="danger" size="sm">Falta</Badge>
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
        title="Confirmar Aplicação de Ajustes de Inventário"
        subtitle={`Serão geradas movimentações de balanço com o documento "${documentNumber}"`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Você está prestes a aplicar <strong>{stats.totalDivergent} ajustes</strong> de inventário. O saldo de cada material divergente será atualizado para coincidir exatamente com a contagem física digitada.
          </p>

          <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
            {stats.divergentItems.map((item) => (
              <div key={item.material.id} className="p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-gray-600 mr-2">{item.material.code}</span>
                  <span className="font-semibold text-gray-900">{item.material.name}</span>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Saldo atual: {formatNumber(item.currentStock)} → Contado: <strong>{formatNumber(item.countedValue ?? 0)} {item.material.unit}</strong>
                  </div>
                </div>
                <div className="text-right">
                  {item.diff > 0 ? (
                    <span className="font-bold text-blue-600 flex items-center gap-1">
                      <ArrowUpCircle size={14} /> Entrada +{formatNumber(item.diff)}
                    </span>
                  ) : (
                    <span className="font-bold text-red-600 flex items-center gap-1">
                      <ArrowDownCircle size={14} /> Saída {formatNumber(item.diff)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <Button
              variant="secondary"
              onClick={() => setIsConfirmModalOpen(false)}
              disabled={isApplying}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={handleApplyAdjustments}
              isLoading={isApplying}
              icon={CheckCircle2}
            >
              Confirmar e Ajustar Estoque
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
