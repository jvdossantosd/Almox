import React, { useState, useRef } from 'react';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType, UnitType } from '../../types';
import { parseLocaleNumber, formatNumber, toInputDateFormat } from '../../lib/formatters';
import { Button } from '../ui/Button';
import { Icon } from '../common/Icon';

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
    <div className="space-y-6">
      {/* Cabeçalho do Lançamento em Lote */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] uppercase font-bold tracking-widest text-almox-aco">
              GRADE COLETIVA DE ENTRADA / SAÍDA
            </span>
          </div>
          <h2 className="font-display font-semibold text-xl sm:text-2xl text-almox-tinta uppercase tracking-tight">
            LANÇAMENTO EM LOTE (MÚLTIPLAS LINHAS)
          </h2>
          <p className="text-xs text-almox-aco mt-0.5">
            Lance várias movimentações simultâneas herdando parâmetros comuns ou bipando pelo leitor de código.
          </p>
        </div>

        {/* Leitor de Código de Barras com Foco Rápido */}
        <form onSubmit={handleBarcodeSubmit} noValidate className="flex items-center gap-2">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-almox-aco pointer-events-none">
              <Icon name="barcode" size={16} />
            </span>
            <input
              ref={barcodeInputRef}
              type="text"
              value={barcodeQuery}
              onChange={(e) => setBarcodeQuery(e.target.value)}
              placeholder="Bipar código de barras..."
              className="h-9 pl-9 pr-3 text-xs bg-almox-papel border border-almox-tinta font-mono text-almox-tinta focus:outline-none"
            />
          </div>
          <Button variant="secondary" size="sm" type="submit" icon="plus">
            BIPAR
          </Button>
        </form>
      </div>

      {/* Valores Padrão Compartilhados no Lote */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Tipo *
          </label>
          <div className="grid grid-cols-2 gap-1 border border-almox-tinta p-0.5 bg-almox-papel">
            <button
              type="button"
              onClick={() => setCommonType('IN')}
              className={`h-8 text-xs font-display uppercase font-bold flex items-center justify-center gap-1 transition-colors ${
                commonType === 'IN'
                  ? 'bg-almox-status-ok text-white shadow-xs'
                  : 'text-almox-aco hover:text-almox-tinta'
              }`}
            >
              <Icon name="arrowDown" size={13} />
              <span>Entrada</span>
            </button>
            <button
              type="button"
              onClick={() => setCommonType('OUT')}
              className={`h-8 text-xs font-display uppercase font-bold flex items-center justify-center gap-1 transition-colors ${
                commonType === 'OUT'
                  ? 'bg-almox-saida text-white shadow-xs'
                  : 'text-almox-aco hover:text-almox-tinta'
              }`}
            >
              <Icon name="arrowUp" size={13} />
              <span>Saída</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Data Comum *
          </label>
          <input
            type="date"
            value={commonDate}
            onChange={(e) => setCommonDate(e.target.value)}
            className="w-full h-9 px-3 font-mono text-xs bg-almox-papel border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Doc Padrão *
          </label>
          <input
            type="text"
            value={commonDocument}
            onChange={(e) => setCommonDocument(e.target.value)}
            placeholder="Ex: NF-54321 ou REQ-88"
            className="w-full h-9 px-3 font-mono text-xs bg-almox-papel border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            {commonType === 'IN' ? 'Fornecedor Padrão *' : 'Destino Padrão *'}
          </label>
          <input
            type="text"
            value={commonCounterparty}
            onChange={(e) => setCommonCounterparty(e.target.value)}
            placeholder={commonType === 'IN' ? 'Fornecedor Geral' : 'Setor Operacional'}
            className="w-full h-9 px-3 text-xs bg-almox-papel border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Responsável *
          </label>
          <input
            type="text"
            value={commonResponsible}
            onChange={(e) => setCommonResponsible(e.target.value)}
            placeholder="Nome do operador"
            className="w-full h-9 px-3 text-xs bg-almox-papel border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
          />
        </div>
      </div>

      {/* Grade de Linhas */}
      <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse font-mono">
            <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-4 min-w-[260px] font-sans font-semibold">MATERIAL *</th>
                <th className="py-2.5 px-4 w-32 text-center">QTD *</th>
                <th className="py-2.5 px-4 text-center">PROJEÇÃO DE SALDO</th>
                <th className="py-2.5 px-4 min-w-[150px] font-sans font-semibold">DOC ESPECÍFICO</th>
                <th className="py-2.5 px-4 min-w-[150px] font-sans font-semibold">DESTINO ESPECÍFICO</th>
                <th className="py-2.5 px-2 w-12 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-almox-linha">
              {rows.map((row, idx) => {
                const comp = computedMap.get(row.materialId);
                const currentStock = comp?.currentStock ?? 0;
                const unit = (comp?.material.unit as UnitType) || 'un';
                const qtyNum = parseLocaleNumber(row.quantity, 0);
                const newStock =
                  commonType === 'IN' ? currentStock + qtyNum : currentStock - qtyNum;
                const isUnderZero = newStock < 0 && !settings.allowNegativeStock;

                return (
                  <tr key={row.id} className="hover:bg-almox-papel transition-colors">
                    <td className="py-2 px-3 text-center text-almox-aco font-bold">
                      {String(idx + 1).padStart(2, '0')}
                    </td>

                    <td className="py-2 px-4">
                      <select
                        value={row.materialId}
                        onChange={(e) => handleRowChange(row.id, 'materialId', e.target.value)}
                        className="w-full h-8 px-2 border border-almox-linha bg-almox-papel text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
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

                    <td className="py-2 px-4 text-center">
                      <div className="flex items-center gap-1 justify-center">
                        <input
                          type="text"
                          value={row.quantity}
                          onChange={(e) => handleRowChange(row.id, 'quantity', e.target.value)}
                          placeholder="1"
                          className="w-16 h-8 text-center text-xs font-bold px-1 bg-almox-papel border border-almox-tinta text-almox-tinta focus:outline-none"
                        />
                        <span className="text-[11px] text-almox-aco font-bold uppercase">{unit}</span>
                      </div>
                    </td>

                    <td className="py-2 px-4 text-center tabular-nums">
                      <span className="text-almox-aco">
                        {formatNumber(currentStock)} →{' '}
                        <strong
                          className={
                            isUnderZero
                              ? 'text-almox-status-critico'
                              : commonType === 'IN'
                              ? 'text-almox-status-ok'
                              : 'text-almox-saida'
                          }
                        >
                          {formatNumber(newStock)}
                        </strong>
                      </span>
                    </td>

                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={row.document}
                        onChange={(e) => handleRowChange(row.id, 'document', e.target.value)}
                        placeholder={commonDocument || 'Padrão'}
                        className="w-full h-8 px-2 border border-almox-linha bg-almox-papel text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                      >
                      </input>
                    </td>

                    <td className="py-2 px-4">
                      <input
                        type="text"
                        value={row.counterparty}
                        onChange={(e) => handleRowChange(row.id, 'counterparty', e.target.value)}
                        placeholder={commonCounterparty || 'Padrão'}
                        className="w-full h-8 px-2 border border-almox-linha bg-almox-papel text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                      />
                    </td>

                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        className="p-1 text-almox-aco hover:text-almox-status-critico transition-colors"
                        title="Remover linha"
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Grade com Adicionar Linha e Finalizar Lote */}
        <div className="p-4 bg-almox-papel border-t border-almox-tinta flex flex-col sm:flex-row items-center justify-between gap-3 font-mono">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleAddRow()}
            icon="plus"
          >
            ADICIONAR MAIS UMA LINHA
          </Button>

          <div className="flex items-center gap-4">
            <span className="text-xs text-almox-aco">
              TOTAL DE LINHAS: <strong className="text-almox-tinta">{rows.length}</strong>
            </span>

            <Button
              variant="primary"
              size="md"
              onClick={handleSubmitBatch}
              isLoading={isSubmitting}
              icon="check"
            >
              LANÇAR TODAS ({rows.length} ITENS)
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
