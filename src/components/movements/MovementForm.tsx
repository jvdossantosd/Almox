import React, { useState, useEffect } from 'react';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType } from '../../types';
import { allowsDecimals, roundPrecision } from '../../lib/calculations';
import { toInputDateFormat, parseLocaleNumber, formatNumber } from '../../lib/formatters';
import { Button } from '../ui/Button';
import { Icon } from '../common/Icon';
import { Stamp } from '../ui/Stamp';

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
    <div className="max-w-3xl mx-auto bg-almox-papel-2 border border-almox-tinta shadow-card">
      {/* Cabeçalho Técnico da Ficha */}
      <div className="border-b border-almox-tinta p-5 sm:p-6 bg-almox-papel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] uppercase font-bold tracking-widest text-almox-aco">
              GUIA DE MOVIMENTAÇÃO DE MATERIAL
            </span>
          </div>
          <h2 className="font-display font-semibold text-xl sm:text-2xl text-almox-tinta tracking-tight">
            LANÇAMENTO DE MOVIMENTO
          </h2>
          <p className="text-xs text-almox-aco mt-0.5">
            Preencha os campos para escrituração contábil no livro de estoque.
          </p>
        </div>
        <Stamp
          label={operationMode === 'IN' ? 'ENTRADA' : operationMode === 'OUT' ? 'SAÍDA' : 'AJUSTE'}
          variant={operationMode === 'IN' ? 'success' : operationMode === 'OUT' ? 'warning' : 'default'}
          size="sm"
          angle={-3}
        />
      </div>

      <div className="p-5 sm:p-7 space-y-6">
        {/* 3 Modos de Operação em Botões Industriais */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setOperationMode('IN');
              setErrorMsg('');
            }}
            className={`p-3 sm:p-4 text-left border transition-all ${
              operationMode === 'IN'
                ? 'border-2 border-almox-tinta bg-almox-papel shadow-[3px_3px_0_var(--almox-tinta)]'
                : 'border-almox-linha bg-almox-papel-2 hover:border-almox-aco opacity-80'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase font-bold tracking-wider text-almox-status-ok">
                [ TIPO 01 ]
              </span>
              <Icon name="arrowDown" size={16} className="text-almox-status-ok" />
            </div>
            <div className="font-display font-semibold text-sm sm:text-base text-almox-tinta uppercase">
              Entrada
            </div>
            <div className="text-[11px] text-almox-aco hidden sm:block mt-0.5">
              Compras e devoluções
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOperationMode('OUT');
              setErrorMsg('');
            }}
            className={`p-3 sm:p-4 text-left border transition-all ${
              operationMode === 'OUT'
                ? 'border-2 border-almox-tinta bg-almox-papel shadow-[3px_3px_0_var(--almox-tinta)]'
                : 'border-almox-linha bg-almox-papel-2 hover:border-almox-aco opacity-80'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase font-bold tracking-wider text-almox-saida">
                [ TIPO 02 ]
              </span>
              <Icon name="arrowUp" size={16} className="text-almox-saida" />
            </div>
            <div className="font-display font-semibold text-sm sm:text-base text-almox-tinta uppercase">
              Saída
            </div>
            <div className="text-[11px] text-almox-aco hidden sm:block mt-0.5">
              Requisições e consumo
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOperationMode('ADJUST');
              setErrorMsg('');
            }}
            className={`p-3 sm:p-4 text-left border transition-all ${
              operationMode === 'ADJUST'
                ? 'border-2 border-almox-tinta bg-almox-papel shadow-[3px_3px_0_var(--almox-tinta)]'
                : 'border-almox-linha bg-almox-papel-2 hover:border-almox-aco opacity-80'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase font-bold tracking-wider text-almox-aco">
                [ TIPO 03 ]
              </span>
              <Icon name="sliders" size={16} className="text-almox-tinta" />
            </div>
            <div className="font-display font-semibold text-sm sm:text-base text-almox-tinta uppercase">
              Ajuste
            </div>
            <div className="text-[11px] text-almox-aco hidden sm:block mt-0.5">
              Contagem física e balanço
            </div>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 border-2 border-almox-status-critico text-almox-status-critico flex items-start gap-2.5 text-xs font-medium">
            <Icon name="alert" size={16} className="shrink-0 mt-0.5" />
            <div>
              <span className="font-bold uppercase tracking-wider block">ERRO DE VALIDAÇÃO:</span>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Data e Material */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
                Data do Movimento *
              </label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full h-10 px-3 font-mono text-sm bg-almox-papel-2 border border-almox-tinta text-almox-tinta focus:outline-none focus:ring-1 focus:ring-almox-tinta"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
                Material Cadastrado *
              </label>
              <select
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full h-10 px-3 font-mono text-xs sm:text-sm bg-almox-papel-2 border border-almox-tinta text-almox-tinta focus:outline-none focus:ring-1 focus:ring-almox-tinta"
                required
              >
                {materials
                  .filter((m) => m.active)
                  .map((m) => {
                    const comp = computedList.find((c) => c.material.id === m.id);
                    return (
                      <option key={m.id} value={m.id}>
                        {m.code} - {m.name} | Saldo: {comp?.currentStock ?? 0} {m.unit} (Mín: {m.minStock})
                      </option>
                    );
                  })}
              </select>
            </div>
          </div>

          {/* Quantidade ou Contagem Real & Documento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {operationMode === 'ADJUST' ? (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold">
                    Contagem Física Real ({selectedMaterial?.unit || 'un'}) *
                  </label>
                  <span className="font-mono text-[11px] text-almox-aco">
                    Atual: <strong>{currentStock}</strong>
                  </span>
                </div>
                <input
                  type="number"
                  step={selectedMaterial && allowsDecimals(selectedMaterial.unit) ? '0.01' : '1'}
                  min="0"
                  value={realCount}
                  onChange={(e) => setRealCount(e.target.value)}
                  placeholder="Ex: 50"
                  className="w-full h-10 px-3 font-mono text-sm font-bold bg-almox-papel-2 border-2 border-almox-tinta text-almox-tinta focus:outline-none"
                  required
                />
              </div>
            ) : (
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
                  Quantidade a Movimentar ({selectedMaterial?.unit || 'un'}) *
                </label>
                <input
                  type="number"
                  step={selectedMaterial && allowsDecimals(selectedMaterial.unit) ? '0.01' : '1'}
                  min="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="0"
                  className="w-full h-10 px-3 font-mono text-base font-bold bg-almox-papel-2 border-2 border-almox-tinta text-almox-tinta focus:outline-none"
                  required
                />
              </div>
            )}

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
                Documento de Origem (NF / Requisição / Balanço)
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
                className="w-full h-10 px-3 font-mono text-sm bg-almox-papel-2 border border-almox-tinta text-almox-tinta focus:outline-none"
              />
            </div>
          </div>

          {/* Faixa de Projeção Dinâmica em Papel Pautado */}
          {selectedMaterial && (
            <div
              className={`p-3.5 border-2 ${
                isExitBlocked
                  ? 'border-almox-status-critico bg-red-50/50'
                  : 'border-almox-tinta bg-almox-papel'
              } flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono text-xs`}
            >
              <div>
                <span className="text-[10px] uppercase font-bold text-almox-aco block">
                  SALDO ATUAL EM SISTEMA
                </span>
                <span className="font-bold text-sm text-almox-tinta tabular-nums">
                  {formatNumber(currentStock)} {selectedMaterial.unit}
                </span>
              </div>

              {operationMode === 'ADJUST' ? (
                <div className="text-right sm:text-left">
                  <span className="text-[10px] uppercase font-bold text-almox-aco block">
                    DIFERENÇA DE BALANÇO A REGISTRAR
                  </span>
                  <span
                    className={`font-bold text-sm tabular-nums ${
                      adjustDifference > 0
                        ? 'text-almox-status-ok'
                        : adjustDifference < 0
                        ? 'text-almox-status-critico'
                        : 'text-almox-aco'
                    }`}
                  >
                    {adjustDifference > 0 ? `+${formatNumber(adjustDifference)} (Sobra apurada)` : ''}
                    {adjustDifference < 0 ? `${formatNumber(adjustDifference)} (Perda/falta apurada)` : ''}
                    {adjustDifference === 0 ? 'Sem divergência (Saldo conferido)' : ''}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="text-almox-aco font-bold">→</span>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-almox-aco block">
                      SALDO APÓS LANÇAMENTO
                    </span>
                    <span
                      className={`font-bold text-sm tabular-nums ${
                        isExitBlocked
                          ? 'text-almox-status-critico font-black'
                          : projectedStock < selectedMaterial.minStock
                          ? 'text-almox-status-baixo'
                          : 'text-almox-status-ok'
                      }`}
                    >
                      {numQuantity > 0 ? formatNumber(projectedStock) : formatNumber(currentStock)}{' '}
                      {selectedMaterial.unit}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Contraparte e Responsável */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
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
                    : 'Ex: Inventário Físico Trimestral'
                }
                className="w-full h-10 px-3 text-sm bg-almox-papel-2 border border-almox-tinta text-almox-tinta focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
                Responsável pelo Lançamento *
              </label>
              <input
                type="text"
                value={responsible}
                onChange={(e) => setResponsible(e.target.value)}
                className="w-full h-10 px-3 text-sm font-medium bg-almox-papel-2 border border-almox-tinta text-almox-tinta focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Observações */}
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Observações e Justificativas de Auditoria
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Mercadoria recebida sob empenho nº 442..."
              className="w-full h-10 px-3 text-sm bg-almox-papel-2 border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
            />
          </div>

          {/* Ação de Envio */}
          <div className="pt-4 border-t border-almox-linha flex items-center justify-end">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isExitBlocked}
              isLoading={isSubmitting}
              icon="check"
              className="w-full sm:w-auto"
            >
              {operationMode === 'IN'
                ? 'CONFIRMAR ENTRADA'
                : operationMode === 'OUT'
                ? 'CONFIRMAR SAÍDA'
                : 'CONFIRMAR AJUSTE DE BALANÇO'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
