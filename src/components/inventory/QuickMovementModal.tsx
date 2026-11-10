import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../common/Modal';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType } from '../../types';
import { allowsDecimals, roundPrecision } from '../../lib/calculations';
import { parseLocaleNumber } from '../../lib/formatters';
import { Icon } from '../common/Icon';
import { Button } from '../ui/Button';

interface QuickMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType: MovementType;
  initialMaterialId?: string;
}

export const QuickMovementModal: React.FC<QuickMovementModalProps> = ({
  isOpen,
  onClose,
  defaultType,
  initialMaterialId,
}) => {
  const materials = useInventoryStore((state) => state.materials);
  const addMovement = useInventoryStore((state) => state.addMovement);
  const settings = useInventoryStore((state) => state.settings);
  const computedList = useComputedMaterials();

  const [type, setType] = useState<MovementType>(defaultType);
  const [materialId, setMaterialId] = useState<string>(initialMaterialId || '');
  const [quantity, setQuantity] = useState<string>('');
  const [document, setDocument] = useState<string>('');
  const [counterparty, setCounterparty] = useState<string>('');
  const [responsible, setResponsible] = useState<string>('Carlos Almoxarife');
  const [notes, setNotes] = useState<string>('');
  const [barcodeScan, setBarcodeScan] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setType(defaultType);
  }, [defaultType]);

  useEffect(() => {
    if (initialMaterialId) {
      setMaterialId(initialMaterialId);
    } else if (materials.length > 0 && !materialId) {
      setMaterialId(materials[0].id);
    }
  }, [initialMaterialId, materials, materialId]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setQuantity('');
      setDocument('');
      setNotes('');
      setBarcodeScan('');
      setIsSubmitting(false);

      setTimeout(() => {
        if (initialMaterialId) {
          quantityInputRef.current?.focus();
        } else {
          barcodeInputRef.current?.focus();
        }
      }, 100);
    }
  }, [isOpen, initialMaterialId]);

  const processBarcode = (codeVal: string) => {
    const trimmed = codeVal.trim().toLowerCase();
    if (!trimmed) return;
    const match = materials.find(
      (m) =>
        m.active &&
        (m.code.toLowerCase() === trimmed ||
          m.id.toLowerCase() === trimmed ||
          m.name.toLowerCase() === trimmed)
    );
    if (match) {
      setMaterialId(match.id);
      setBarcodeScan('');
      setErrorMsg('');
      quantityInputRef.current?.focus();
    } else {
      setErrorMsg(`Código "${codeVal}" não encontrado no catálogo.`);
    }
  };

  const selectedComputed = computedList.find((c) => c.material.id === materialId);
  const selectedMaterial = selectedComputed?.material;
  const currentStock = selectedComputed?.currentStock ?? 0;
  const numQuantity = parseLocaleNumber(quantity, 0);

  // Cálculo do saldo projetado após o lançamento
  const projectedStock = roundPrecision(
    type === 'IN' ? currentStock + numQuantity : currentStock - numQuantity
  );

  const isExitBlocked =
    type === 'OUT' && !settings.allowNegativeStock && projectedStock < -1e-6;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (!materialId) {
      setErrorMsg('Selecione um material.');
      return;
    }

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
        date: new Date().toISOString(),
        type,
        isAdjustment: false,
        materialId,
        quantity: numQuantity,
        document: document.trim() || (type === 'IN' ? 'NF-AVULSA' : 'REQ-INTERNA'),
        counterparty:
          counterparty.trim() ||
          (type === 'IN' ? selectedMaterial?.defaultSupplier || 'Fornecedor' : 'Setor Interno'),
        responsible: responsible.trim() || 'Almoxarife',
        notes: notes.trim(),
      });

      if (result.success) {
        onClose();
      } else {
        setErrorMsg(result.errorMessage || 'Falha ao registrar movimentação.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={type === 'IN' ? 'REGISTRAR ENTRADA DE MATERIAL' : 'REGISTRAR SAÍDA DE MATERIAL'}
      subtitle="O saldo será recalculado e atualizado imediatamente no sistema"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Alternador Mecânico de Tipo (Entrada / Saída) */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-almox-papel-3 border border-almox-linha rounded-almox select-none">
          <button
            type="button"
            onClick={() => setType('IN')}
            className={`flex items-center justify-center gap-2 py-2 rounded-almox-sm text-xs font-condensed font-bold uppercase tracking-wider transition-all border ${
              type === 'IN'
                ? 'bg-almox-ok text-white border-almox-tinta shadow-hard-sm'
                : 'text-almox-aco hover:text-almox-tinta border-transparent'
            }`}
          >
            <Icon name="arrow-down" size="xs" />
            <span>Entrada (+)</span>
          </button>
          <button
            type="button"
            onClick={() => setType('OUT')}
            className={`flex items-center justify-center gap-2 py-2 rounded-almox-sm text-xs font-condensed font-bold uppercase tracking-wider transition-all border ${
              type === 'OUT'
                ? 'bg-almox-saida text-white border-almox-tinta shadow-hard-sm'
                : 'text-almox-aco hover:text-almox-tinta border-transparent'
            }`}
          >
            <Icon name="arrow-up" size="xs" />
            <span>Saída (-)</span>
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 text-xs font-mono text-almox-critico bg-almox-critico/10 border-2 border-almox-critico rounded-almox">
            <Icon name="warning-octagon" size="sm" className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Leitor de Código de Barras */}
        <div className="bg-almox-papel p-2.5 rounded-almox border border-almox-linha flex items-center gap-2">
          <Icon name="barcode" size="sm" className="text-almox-tinta shrink-0" />
          <input
            ref={barcodeInputRef}
            type="text"
            value={barcodeScan}
            onChange={(e) => setBarcodeScan(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                processBarcode(barcodeScan);
              }
            }}
            placeholder="Leitor de código de barras (bipar código ou teclar Enter)..."
            className="w-full text-xs font-mono bg-almox-papel-2 px-2.5 py-1.5 rounded-almox-sm border border-almox-linha focus:outline-none focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta text-almox-tinta"
          />
        </div>

        {/* Seleção do Material */}
        <div>
          <label className="block text-xs font-condensed font-bold uppercase tracking-wider text-almox-tinta mb-1">
            Material do Almoxarifado *
          </label>
          <select
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            className="w-full px-3 py-2 bg-almox-papel-2 border border-almox-linha hover:border-almox-tinta rounded-almox text-sm text-almox-tinta focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta font-medium"
            required
          >
            {materials
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} - {m.name} ({m.unit})
                </option>
              ))}
          </select>
        </div>

        {/* Quantidade e Saldo Projetado */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label className="block text-xs font-condensed font-bold uppercase tracking-wider text-almox-tinta mb-1">
              Quantidade ({selectedMaterial?.unit || 'un'}) *
            </label>
            <input
              ref={quantityInputRef}
              type="text"
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Ex: 10 ou 1,5"
              className="w-full px-3 py-2 bg-almox-papel-2 border border-almox-linha hover:border-almox-tinta rounded-almox text-sm text-almox-tinta focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta font-mono font-bold tabular-nums"
              required
            />
          </div>

          <div className="p-2.5 bg-almox-papel-3 border border-almox-linha rounded-almox">
            <span className="text-[10px] font-mono uppercase text-almox-aco block">
              Saldo Atual → Projetado:
            </span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-xs font-mono font-bold text-almox-aco tabular-nums">
                {currentStock} {selectedMaterial?.unit}
              </span>
              <span className="text-almox-aco font-mono">→</span>
              <span
                className={`text-sm font-mono font-black tabular-nums ${
                  projectedStock < 0
                    ? 'text-almox-critico'
                    : type === 'IN'
                    ? 'text-almox-ok'
                    : 'text-almox-saida'
                }`}
              >
                {projectedStock} {selectedMaterial?.unit}
              </span>
            </div>
          </div>
        </div>

        {/* Documento e Contraparte */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-condensed font-bold uppercase tracking-wider text-almox-tinta mb-1">
              {type === 'IN' ? 'Nota Fiscal (NF)' : 'Nº da Requisição'}
            </label>
            <input
              type="text"
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              placeholder={type === 'IN' ? 'Ex: NF-10450' : 'Ex: REQ-089'}
              className="w-full px-3 py-2 bg-almox-papel-2 border border-almox-linha hover:border-almox-tinta rounded-almox text-sm text-almox-tinta focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-condensed font-bold uppercase tracking-wider text-almox-tinta mb-1">
              {type === 'IN' ? 'Fornecedor' : 'Setor de Destino'}
            </label>
            <input
              type="text"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={type === 'IN' ? 'Ex: Global Tech' : 'Ex: Produção / Manutenção'}
              className="w-full px-3 py-2 bg-almox-papel-2 border border-almox-linha hover:border-almox-tinta rounded-almox text-sm text-almox-tinta focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta"
            />
          </div>
        </div>

        {/* Responsável e Observações */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-condensed font-bold uppercase tracking-wider text-almox-tinta mb-1">
              Responsável
            </label>
            <input
              type="text"
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              className="w-full px-3 py-2 bg-almox-papel-2 border border-almox-linha hover:border-almox-tinta rounded-almox text-sm text-almox-tinta focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta"
            />
          </div>

          <div>
            <label className="block text-xs font-condensed font-bold uppercase tracking-wider text-almox-tinta mb-1">
              Observações
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional..."
              className="w-full px-3 py-2 bg-almox-papel-2 border border-almox-linha hover:border-almox-tinta rounded-almox text-sm text-almox-tinta focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta"
            />
          </div>
        </div>

        {/* Rodapé */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-almox-linha">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant={type === 'IN' ? 'primary' : 'secondary'}
            size="sm"
            icon={type === 'IN' ? 'arrow-down' : 'arrow-up'}
            disabled={isSubmitting || isExitBlocked}
            isLoading={isSubmitting}
          >
            {type === 'IN' ? 'Confirmar Entrada' : 'Confirmar Saída'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
