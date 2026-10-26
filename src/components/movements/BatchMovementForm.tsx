import React, { useState, useRef } from 'react';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType, UnitType } from '../../types';
import { parseLocaleNumber, formatNumber, toInputDateFormat } from '../../lib/formatters';
import { Button } from '../ui/Button';
import {
  Plus,
  Trash2,
  Barcode,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';

interface BatchRow {
  id: string;
  materialId: string;
  quantity: string;
  document: string;
  counterparty: string;
  notes: string;
}

export const BatchMovementForm: React.FC<{ onSuccessTabChange: () => void }> = ({
  onSuccessTabChange,
}) => {
  const materials = useInventoryStore((state) => state.materials);
  const settings = useInventoryStore((state) => state.settings);
  const addBatchMovements = useInventoryStore((state) => state.addBatchMovements);
  const showToast = useInventoryStore((state) => state.showToast);
  const computedList = useComputedMaterials();

  // Cabeçalho Padrão para todo o lote
  const [commonType, setCommonType] = useState<MovementType>('IN');
  const [commonDate, setCommonDate] = useState(toInputDateFormat(new Date()));
  const [commonDocument, setCommonDocument] = useState('NF-LOTE');
  const [commonCounterparty, setCommonCounterparty] = useState('Fornecedor Geral');
  const [commonResponsible, setCommonResponsible] = useState('Carlos Almoxarife');

  // Código para leitura rápida de código de barras
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Linhas da grade de lançamento
  const [rows, setRows] = useState<BatchRow[]>([
    {
      id: 'row-1',
      materialId: materials[0]?.id || '',
      quantity: '1',
      document: '',
      counterparty: '',
      notes: '',
    },
    {
      id: 'row-2',
      materialId: materials[1]?.id || '',
      quantity: '1',
      document: '',
      counterparty: '',
      notes: '',
    },
    {
      id: 'row-3',
      materialId: materials[2]?.id || '',
      quantity: '1',
      document: '',
      counterparty: '',
      notes: '',
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const computedMap = new Map(computedList.map((c) => [c.material.id, c]));

  const handleAddRow = (preselectedMaterialId?: string) => {
    const newId = `row-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setRows((prev) => [
      ...prev,
      {
        id: newId,
        materialId: preselectedMaterialId || materials[0]?.id || '',
        quantity: '1',
        document: '',
        counterparty: '',
        notes: '',
      },
    ]);
  };

  const handleRemoveRow = (rowId: string) => {
    if (rows.length <= 1) {
      showToast('O lote deve conter pelo menos uma linha.', 'info');
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleRowChange = (rowId: string, field: keyof BatchRow, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: value } : r))
    );
  };

  // Suporte a leitor de código de barras
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = barcodeQuery.trim().toLowerCase();
    if (!query) return;

    // Buscar material por código ou código de barras
    const found = materials.find(
      (m) =>
        m.active &&
        (m.code.toLowerCase() === query ||
          m.id.toLowerCase() === query ||
          m.name.toLowerCase().includes(query))
    );

    if (found) {
      handleAddRow(found.id);
      showToast(`Material "${found.name}" adicionado ao lote via código!`, 'success');
      setBarcodeQuery('');
      barcodeInputRef.current?.focus();
    } else {
      showToast(`Nenhum material encontrado com o código "${barcodeQuery}".`, 'error');
    }
  };

  const handleSubmitBatch = () => {
    // Validar linhas
    if (rows.length === 0) {
      showToast('Nenhuma linha para lançar.', 'error');
      return;
    }

    const itemsToInsert = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.materialId) {
        showToast(`Selecione o material na linha ${i + 1}.`, 'error');
        return;
      }
      const qty = parseLocaleNumber(r.quantity, 0);
      if (qty <= 0) {
        showToast(`Quantidade inválida na linha ${i + 1}. Deve ser maior que 0.`, 'error');
        return;
      }

      itemsToInsert.push({
        date: `${commonDate}T${new Date().toTimeString().slice(0, 8)}`,
        type: commonType,
        isAdjustment: false,
        materialId: r.materialId,
        quantity: qty,
        document: r.document.trim() || commonDocument.trim() || 'LOTE',
        counterparty: r.counterparty.trim() || commonCounterparty.trim() || 'Geral',
        responsible: commonResponsible.trim() || 'Almoxarife',
        notes: r.notes.trim() || 'Lançamento em lote',
      });
    }

    setIsSubmitting(true);
    try {
      const res = addBatchMovements(itemsToInsert);
      if (res.success) {
        onSuccessTabChange();
      } else {
        showToast(res.errorMessage || 'Falha ao lançar movimentações em lote.', 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Lançamento em Lote */}
      <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-purple-100 text-purple-700 rounded-xl">
              <Layers size={22} />
            </span>
            <h2 className="text-xl font-bold text-gray-900 font-display">
              Lançamento em Lote (Múltiplas Linhas)
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Lance várias entradas ou saídas de uma só vez com valores padrão e leitor de código de barras.
          </p>
        </div>

        {/* Leitor de Código de Barras com Foco Rápido */}
        <form onSubmit={handleBarcodeSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Barcode className="absolute left-3 top-2.5 h-4 w-4 text-purple-600" />
            <input
              ref={barcodeInputRef}
              type="text"
              value={barcodeQuery}
              onChange={(e) => setBarcodeQuery(e.target.value)}
              placeholder="Bipar ou digitar código..."
              className="pl-9 pr-3 py-1.5 text-xs border border-purple-200 rounded-xl bg-purple-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-600 font-mono"
            />
          </div>
          <Button variant="secondary" size="sm" type="submit">
            + Bipar
          </Button>
        </form>
      </div>

      {/* Valores Padrão Compartilhados no Lote */}
      <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Tipo de Movimentação *
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-lg">
            <button
              type="button"
              onClick={() => setCommonType('IN')}
              className={`py-1 text-xs font-bold rounded-md flex items-center justify-center gap-1 transition-colors ${
                commonType === 'IN'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <ArrowDownLeft size={13} />
              <span>Entrada</span>
            </button>
            <button
              type="button"
              onClick={() => setCommonType('OUT')}
              className={`py-1 text-xs font-bold rounded-md flex items-center justify-center gap-1 transition-colors ${
                commonType === 'OUT'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <ArrowUpRight size={13} />
              <span>Saída</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Data *</label>
          <input
            type="date"
            value={commonDate}
            onChange={(e) => setCommonDate(e.target.value)}
            className="w-full text-xs py-2 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Documento Padrão *</label>
          <input
            type="text"
            value={commonDocument}
            onChange={(e) => setCommonDocument(e.target.value)}
            placeholder="Ex: NF-54321 ou REQ-88"
            className="w-full text-xs py-2 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            {commonType === 'IN' ? 'Fornecedor Padrão' : 'Destino/Setor Padrão'} *
          </label>
          <input
            type="text"
            value={commonCounterparty}
            onChange={(e) => setCommonCounterparty(e.target.value)}
            placeholder={commonType === 'IN' ? 'Fornecedor Alfa' : 'Produção / Manutenção'}
            className="w-full text-xs py-2 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Responsável *</label>
          <input
            type="text"
            value={commonResponsible}
            onChange={(e) => setCommonResponsible(e.target.value)}
            placeholder="Nome do operador"
            className="w-full text-xs py-2 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Grade de Linhas */}
      <div className="bg-white rounded-2xl shadow-sige border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3 w-12 text-center">#</th>
                <th className="py-3 px-4 min-w-[260px]">Material *</th>
                <th className="py-3 px-4 w-32 text-center">Quantidade *</th>
                <th className="py-3 px-4 text-center">Saldo Atual → Novo</th>
                <th className="py-3 px-4 min-w-[150px]">Doc Específico</th>
                <th className="py-3 px-4 min-w-[150px]">Destino Específico</th>
                <th className="py-3 px-2 w-12 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row, idx) => {
                const comp = computedMap.get(row.materialId);
                const currentStock = comp?.currentStock ?? 0;
                const unit = (comp?.material.unit as UnitType) || 'un';
                const qtyNum = parseLocaleNumber(row.quantity, 0);
                const newStock =
                  commonType === 'IN' ? currentStock + qtyNum : currentStock - qtyNum;
                const isUnderZero = newStock < 0 && !settings.allowNegativeStock;

                return (
                  <tr key={row.id} className="hover:bg-purple-50/20 transition-colors">
                    <td className="py-2.5 px-3 text-center text-gray-400 font-bold">
                      {idx + 1}
                    </td>

                    <td className="py-2.5 px-4">
                      <select
                        value={row.materialId}
                        onChange={(e) => handleRowChange(row.id, 'materialId', e.target.value)}
                        className="w-full text-xs py-1.5 px-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-purple-600 focus:outline-none"
                      >
                        {materials
                          .filter((m) => m.active)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              [{m.code}] {m.name} ({m.unit})
                            </option>
                          ))}
                      </select>
                    </td>

                    <td className="py-2.5 px-4 text-center">
                      <div className="flex items-center gap-1 justify-center">
                        <input
                          type="text"
                          value={row.quantity}
                          onChange={(e) => handleRowChange(row.id, 'quantity', e.target.value)}
                          placeholder="1"
                          className="w-20 text-center text-xs font-bold py-1.5 px-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:outline-none"
                        />
                        <span className="text-[11px] text-gray-500 font-semibold">{unit}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-4 text-center">
                      <span className="tabular-nums text-gray-500">
                        {formatNumber(currentStock)} →{' '}
                        <strong
                          className={
                            isUnderZero
                              ? 'text-red-600'
                              : commonType === 'IN'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          {formatNumber(newStock)}
                        </strong>
                      </span>
                    </td>

                    <td className="py-2.5 px-4">
                      <input
                        type="text"
                        value={row.document}
                        onChange={(e) => handleRowChange(row.id, 'document', e.target.value)}
                        placeholder={commonDocument || 'Padrão'}
                        className="w-full text-xs py-1.5 px-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-purple-600 focus:outline-none"
                      />
                    </td>

                    <td className="py-2.5 px-4">
                      <input
                        type="text"
                        value={row.counterparty}
                        onChange={(e) => handleRowChange(row.id, 'counterparty', e.target.value)}
                        placeholder={commonCounterparty || 'Padrão'}
                        className="w-full text-xs py-1.5 px-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-purple-600 focus:outline-none"
                      />
                    </td>

                    <td className="py-2.5 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        className="p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Remover linha"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Grade com Adicionar Linha e Finalizar Lote */}
        <div className="p-4 bg-gray-50/80 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleAddRow()}
            icon={Plus}
          >
            Adicionar Mais Uma Linha
          </Button>

          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500">
              Total de itens no lote: <strong>{rows.length}</strong>
            </span>

            <Button
              variant="primary"
              size="md"
              onClick={handleSubmitBatch}
              isLoading={isSubmitting}
              icon={CheckCircle2}
            >
              Lançar Todas ({rows.length} movimentações)
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
