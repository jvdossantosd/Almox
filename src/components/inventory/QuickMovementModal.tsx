import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../common/Modal';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType } from '../../types';
import { allowsDecimals, roundPrecision } from '../../lib/calculations';
import { parseLocaleNumber } from '../../lib/formatters';
import { ArrowDownLeft, ArrowUpRight, AlertCircle, CheckCircle2, Barcode } from 'lucide-react';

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
      title={type === 'IN' ? 'Nova Entrada de Material' : 'Nova Saída de Material'}
      subtitle="O saldo será atualizado imediatamente no sistema"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Alternador de Tipo (Entrada / Saída) */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
          <button
            type="button"
            onClick={() => setType('IN')}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all ${
              type === 'IN'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ArrowDownLeft size={16} />
            Entrada
          </button>
          <button
            type="button"
            onClick={() => setType('OUT')}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all ${
              type === 'OUT'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ArrowUpRight size={16} />
            Saída
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
            <AlertCircle size={16} className="shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Entrada com Leitor de Código de Barras */}
        <div className="bg-purple-50/70 p-2.5 rounded-xl border border-purple-200/80 flex items-center gap-2">
          <Barcode size={18} className="text-purple-700 shrink-0" />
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
            className="w-full text-xs font-mono bg-white px-2.5 py-1.5 rounded-lg border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-600"
          />
        </div>

        {/* Seleção do Material */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Material *
          </label>
          <select
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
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
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Quantidade ({selectedMaterial?.unit || 'un'}) *
            </label>
            <input
              ref={quantityInputRef}
              type="text"
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Ex: 10 ou 1,5"
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-bold tabular-nums"
              required
            />
          </div>

          <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl">
            <span className="text-[11px] text-gray-500 block">Saldo Atual vs Projetado:</span>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-sm font-semibold text-gray-700 tabular-nums">
                {currentStock} {selectedMaterial?.unit}
              </span>
              <span className="text-gray-400">→</span>
              <span
                className={`text-sm font-bold tabular-nums ${
                  projectedStock < 0
                    ? 'text-rose-600'
                    : type === 'IN'
                    ? 'text-emerald-700'
                    : 'text-purple-900'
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
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              {type === 'IN' ? 'Nota Fiscal (NF)' : 'Nº da Requisição'}
            </label>
            <input
              type="text"
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              placeholder={type === 'IN' ? 'Ex: NF-10450' : 'Ex: REQ-089'}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              {type === 'IN' ? 'Fornecedor' : 'Setor de Destino'}
            </label>
            <input
              type="text"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={type === 'IN' ? 'Ex: Global Tech' : 'Ex: Produção / Manutenção'}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Responsável e Observações */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Responsável
            </label>
            <input
              type="text"
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Observações
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional..."
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Rodapé */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitting || isExitBlocked}
            className={`flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white rounded-xl shadow-md transition-colors disabled:opacity-50 ${
              type === 'IN'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            <CheckCircle2 size={16} />
            <span>
              {isSubmitting
                ? 'Lançando...'
                : type === 'IN'
                ? 'Confirmar Entrada'
                : 'Confirmar Saída'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
