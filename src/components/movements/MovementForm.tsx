import React, { useState, useEffect } from 'react';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType } from '../../types';
import { allowsDecimals, roundPrecision } from '../../lib/calculations';
import { toInputDateFormat, parseLocaleNumber } from '../../lib/formatters';
import {
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const MovementForm: React.FC<{ onSuccessTabChange?: () => void }> = ({
  onSuccessTabChange,
}) => {
  const materials = useInventoryStore((state) => state.materials);
  const addMovement = useInventoryStore((state) => state.addMovement);
  const addInventoryAdjustment = useInventoryStore(
    (state) => state.addInventoryAdjustment
  );
  const settings = useInventoryStore((state) => state.settings);
  const computedList = useComputedMaterials();

  const [operationMode, setOperationMode] = useState<'IN' | 'OUT' | 'ADJUST'>('IN');
  const [materialId, setMaterialId] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>(toInputDateFormat(new Date()));
  const [quantity, setQuantity] = useState<string>('');
  const [realCount, setRealCount] = useState<string>('');
  const [document, setDocument] = useState<string>('');
  const [counterparty, setCounterparty] = useState<string>('');
  const [responsible, setResponsible] = useState<string>('Carlos Almoxarife');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (materials.length > 0 && !materialId) {
      setMaterialId(materials[0].id);
    }
  }, [materials, materialId]);

  const selectedComputed = computedList.find((c) => c.material.id === materialId);
  const selectedMaterial = selectedComputed?.material;
  const currentStock = selectedComputed?.currentStock ?? 0;
  const numQuantity = parseLocaleNumber(quantity, 0);
  const numRealCount = parseLocaleNumber(realCount, 0);

  // Projeção de saldo
  let projectedStock = currentStock;
  let adjustDifference = 0;

  if (operationMode === 'IN') {
    projectedStock = roundPrecision(currentStock + numQuantity);
  } else if (operationMode === 'OUT') {
    projectedStock = roundPrecision(currentStock - numQuantity);
  } else if (operationMode === 'ADJUST') {
    adjustDifference = roundPrecision(numRealCount - currentStock);
    projectedStock = numRealCount;
  }

  const isExitBlocked =
    operationMode === 'OUT' &&
    !settings.allowNegativeStock &&
    projectedStock < -1e-6;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (!materialId) {
      setErrorMsg('Selecione um material.');
      return;
    }

    const isoDate = `${dateStr}T${new Date().toTimeString().slice(0, 8)}`;

    if (operationMode === 'ADJUST') {
      if (realCount.trim() === '') {
        setErrorMsg('Informe a contagem física real.');
        return;
      }
      if (selectedMaterial && !allowsDecimals(selectedMaterial.unit) && !Number.isInteger(numRealCount)) {
        setErrorMsg(`A unidade "${selectedMaterial.unit}" aceita apenas contagens inteiras.`);
        return;
      }

      setIsSubmitting(true);
      try {
        const res = addInventoryAdjustment(
          materialId,
          numRealCount,
          responsible.trim() || 'Auditor de Estoque',
          document.trim() || 'BALANÇO',
          notes.trim(),
          isoDate
        );

        if (res.success) {
          setRealCount('');
          setNotes('');
          if (onSuccessTabChange) onSuccessTabChange();
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Lançamento normal de Entrada ou Saída
    if (numQuantity <= 0) {
      setErrorMsg('Informe uma quantidade válida maior que zero (ex: 10 ou 1,5).');
      return;
    }

    if (selectedMaterial && !allowsDecimals(selectedMaterial.unit) && !Number.isInteger(numQuantity)) {
      setErrorMsg(`A unidade "${selectedMaterial.unit}" aceita apenas números inteiros.`);
      return;
    }

    if (isExitBlocked) {
      setErrorMsg(`Saldo insuficiente! Saldo atual: ${currentStock}, saída solicitada: ${numQuantity}. O estoque não pode ficar negativo.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = addMovement({
        date: isoDate,
        type: operationMode as MovementType,
        isAdjustment: false,
        materialId,
        quantity: numQuantity,
        document: document.trim() || (operationMode === 'IN' ? 'NF-AVULSA' : 'REQ-INTERNA'),
        counterparty:
          counterparty.trim() ||
          (operationMode === 'IN'
            ? selectedMaterial?.defaultSupplier || 'Fornecedor'
            : 'Setor Interno'),
        responsible: responsible.trim() || 'Almoxarife',
        notes: notes.trim(),
      });

      if (result.success) {
        setQuantity('');
        setDocument('');
        setNotes('');
        if (onSuccessTabChange) onSuccessTabChange();
      } else {
        setErrorMsg(result.errorMessage || 'Falha ao registrar movimentação.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-white p-6 sm:p-8 rounded-2xl shadow-sige border border-gray-100">
      <div className="mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-gray-900 font-display">
          Lançar Movimentação de Estoque
        </h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Registre entradas com nota fiscal, saídas com requisição ou ajustes de balanço
        </p>
      </div>

      {/* 3 Botões Grandes de Operação: Entrada / Saída / Ajuste */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <button
          type="button"
          onClick={() => {
            setOperationMode('IN');
            setErrorMsg('');
          }}
          className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl border-2 transition-all ${
            operationMode === 'IN'
              ? 'border-emerald-500 bg-emerald-50/80 text-emerald-800 shadow-sm'
              : 'border-gray-200 hover:border-gray-300 text-gray-600 bg-gray-50/50'
          }`}
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-1.5">
            <ArrowDownLeft size={20} className="stroke-[2.5]" />
          </div>
          <span className="font-bold text-sm">Entrada</span>
          <span className="text-[11px] text-gray-500 hidden sm:inline">Compras, devoluções</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOperationMode('OUT');
            setErrorMsg('');
          }}
          className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl border-2 transition-all ${
            operationMode === 'OUT'
              ? 'border-amber-500 bg-amber-50/80 text-amber-800 shadow-sm'
              : 'border-gray-200 hover:border-gray-300 text-gray-600 bg-gray-50/50'
          }`}
        >
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-1.5">
            <ArrowUpRight size={20} className="stroke-[2.5]" />
          </div>
          <span className="font-bold text-sm">Saída</span>
          <span className="text-[11px] text-gray-500 hidden sm:inline">Consumo, requisição</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOperationMode('ADJUST');
            setErrorMsg('');
          }}
          className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl border-2 transition-all ${
            operationMode === 'ADJUST'
              ? 'border-purple-500 bg-purple-50/80 text-purple-900 shadow-sm'
              : 'border-gray-200 hover:border-gray-300 text-gray-600 bg-gray-50/50'
          }`}
        >
          <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-1.5">
            <SlidersHorizontal size={18} className="stroke-[2.5]" />
          </div>
          <span className="font-bold text-sm">Ajuste / Balanço</span>
          <span className="text-[11px] text-gray-500 hidden sm:inline">Contagem física</span>
        </button>
      </div>

      {errorMsg && (
        <div className="mb-5 flex items-center gap-2 p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl animate-in fade-in">
          <AlertCircle size={18} className="shrink-0 text-red-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Linha 1: Data e Seleção do Material */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Data da Movimentação *
            </label>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Material (com saldo atual) *
            </label>
            <select
              value={materialId}
              onChange={(e) => setMaterialId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
              required
            >
              {materials
                .filter((m) => m.active)
                .map((m) => {
                  const comp = computedList.find((c) => c.material.id === m.id);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.code} - {m.name} | Saldo: {comp?.currentStock ?? 0} {m.unit} | Mín: {m.minStock}
                    </option>
                  );
                })}
            </select>
          </div>
        </div>

        {/* Linha 2: Quantidade (ou Contagem Real para Ajuste) e Documento */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {operationMode === 'ADJUST' ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Contagem Real Física ({selectedMaterial?.unit || 'un'}) *
                </label>
                <span className="text-[11px] text-purple-700 font-medium">
                  Saldo Atual: {currentStock}
                </span>
              </div>
              <input
                type="number"
                step={selectedMaterial && allowsDecimals(selectedMaterial.unit) ? '0.01' : '1'}
                min="0"
                value={realCount}
                onChange={(e) => setRealCount(e.target.value)}
                placeholder="Ex: 50"
                className="w-full px-3.5 py-2.5 bg-white border border-purple-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-bold text-purple-950"
                required
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Quantidade a Movimentar ({selectedMaterial?.unit || 'un'}) *
              </label>
              <input
                type="number"
                step={selectedMaterial && allowsDecimals(selectedMaterial.unit) ? '0.01' : '1'}
                min="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-bold"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Nº do Documento (NF / Requisição / Balanço)
            </label>
            <input
              type="text"
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              placeholder={
                operationMode === 'IN'
                  ? 'Ex: NF-12845'
                  : operationMode === 'OUT'
                  ? 'Ex: REQ-084'
                  : 'Ex: AUDITORIA-2026'
              }
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Linha 3: Card de Projeção Dinâmica em Tempo Real */}
        {selectedMaterial && (
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
              isExitBlocked
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-purple-50/70 border-purple-100 text-purple-950'
            }`}
          >
            <div>
              <span className="text-xs text-gray-500 block">Saldo Atual no Sistema:</span>
              <span className="text-base font-bold text-gray-800">
                {currentStock} {selectedMaterial.unit}
              </span>
            </div>

            {operationMode === 'ADJUST' ? (
              <div className="text-xs sm:text-sm">
                <span className="text-gray-500 block">Diferença a Lançar:</span>
                <span
                  className={`font-bold ${
                    adjustDifference > 0
                      ? 'text-emerald-700'
                      : adjustDifference < 0
                      ? 'text-amber-700'
                      : 'text-gray-600'
                  }`}
                >
                  {adjustDifference > 0 ? `+${adjustDifference} (Entrada por Sobra)` : ''}
                  {adjustDifference < 0 ? `${adjustDifference} (Saída por Perda/Falta)` : ''}
                  {adjustDifference === 0 ? 'Sem diferença (Saldo confere)' : ''}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-gray-400 font-bold">→</span>
                <div>
                  <span className="text-xs text-gray-500 block">Novo Saldo Após Lançamento:</span>
                  <span
                    className={`text-base font-bold ${
                      isExitBlocked
                        ? 'text-red-600'
                        : projectedStock < selectedMaterial.minStock
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {numQuantity > 0 ? projectedStock : currentStock} {selectedMaterial.unit}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Linha 4: Contraparte e Responsável */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              {operationMode === 'IN'
                ? 'Fornecedor da Mercadoria'
                : operationMode === 'OUT'
                ? 'Setor / Destino'
                : 'Motivo do Ajuste'}
            </label>
            <input
              type="text"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={
                operationMode === 'IN'
                  ? selectedMaterial?.defaultSupplier || 'Ex: Distribuidora Nacional'
                  : operationMode === 'OUT'
                  ? 'Ex: Manutenção Elétrica'
                  : 'Ex: Inventário Trimestral'
              }
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Responsável pelo Lançamento *
            </label>
            <input
              type="text"
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
              required
            />
          </div>
        </div>

        {/* Observações */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Observações e Justificativas
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Nota emitida sob empenho nº 442..."
            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
          />
        </div>

        {/* Botão de Envio */}
        <div className="pt-4 flex items-center justify-end">
          <button
            type="submit"
            disabled={isExitBlocked}
            className={`w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-bold text-white shadow-md transition-all ${
              isExitBlocked
                ? 'bg-gray-400 cursor-not-allowed'
                : operationMode === 'IN'
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                : operationMode === 'OUT'
                ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                : 'bg-sige-purple hover:bg-purple-800 shadow-purple-600/20'
            }`}
          >
            <CheckCircle2 size={18} />
            <span>
              {operationMode === 'IN'
                ? 'Confirmar Lançamento de Entrada'
                : operationMode === 'OUT'
                ? 'Confirmar Lançamento de Saída'
                : 'Confirmar Ajuste de Balanço'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
