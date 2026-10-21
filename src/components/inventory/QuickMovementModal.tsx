import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { MovementType } from '../../types';
import { allowsDecimals } from '../../lib/calculations';
import { ArrowDownLeft, ArrowUpRight, AlertCircle, CheckCircle2 } from 'lucide-react';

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
  const [errorMsg, setErrorMsg] = useState<string>('');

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
    }
  }, [isOpen]);

  const selectedComputed = computedList.find((c) => c.material.id === materialId);
  const selectedMaterial = selectedComputed?.material;
  const currentStock = selectedComputed?.currentStock ?? 0;
  const numQuantity = parseFloat(quantity) || 0;

  // Cálculo do saldo projetado após o lançamento
  const projectedStock =
    type === 'IN' ? currentStock + numQuantity : currentStock - numQuantity;

  const isExitBlocked =
    type === 'OUT' && !settings.allowNegativeStock && projectedStock < 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!materialId) {
      setErrorMsg('Selecione um material.');
      return;
    }

    if (numQuantity <= 0) {
      setErrorMsg('Informe uma quantidade válida maior que zero.');
      return;
    }

    if (selectedMaterial && !allowsDecimals(selectedMaterial.unit) && !Number.isInteger(numQuantity)) {
      setErrorMsg(`A unidade "${selectedMaterial.unit}" aceita apenas números inteiros.`);
      return;
    }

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
          <div className="flex items-center gap-2 p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl animate-in fade-in">
            <AlertCircle size={18} className="shrink-0 text-red-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Seleção do Material */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Material *
          </label>
          <select
            value={materialId}
            onChange={(e) => setMaterialId(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow"
            required
          >
            <option value="" disabled>
              Selecione o material...
            </option>
            {materials
              .filter((m) => m.active)
              .map((m) => {
                const comp = computedList.find((c) => c.material.id === m.id);
                return (
                  <option key={m.id} value={m.id}>
                    {m.code} - {m.name} (Saldo: {comp?.currentStock ?? 0} {m.unit})
                  </option>
                );
              })}
          </select>
        </div>

        {/* Quantidade e Unidade com Preview em Tempo Real */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Quantidade ({selectedMaterial?.unit || 'un'}) *
            </label>
            <input
              type="number"
              step={selectedMaterial && allowsDecimals(selectedMaterial.unit) ? '0.01' : '1'}
              min="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Documento (NF / Req.)
            </label>
            <input
              type="text"
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              placeholder={type === 'IN' ? 'Ex: NF-9840' : 'Ex: REQ-203'}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Card de Projeção em Tempo Real: Saldo Atual -> Novo Saldo */}
        {selectedMaterial && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between text-xs sm:text-sm ${
              isExitBlocked
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-purple-50/70 border-purple-100 text-purple-950'
            }`}
          >
            <div>
              <span className="text-gray-500 block text-xs">Saldo Atual:</span>
              <span className="font-semibold text-gray-800">
                {currentStock} {selectedMaterial.unit}
              </span>
            </div>

            <div className="flex items-center gap-2 font-bold text-base">
              <span>→</span>
            </div>

            <div>
              <span className="text-gray-500 block text-xs">Saldo Após Lançamento:</span>
              <span
                className={`font-bold ${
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

        {/* Destino/Fornecedor e Responsável */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              {type === 'IN' ? 'Fornecedor' : 'Setor / Destino'}
            </label>
            <input
              type="text"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={type === 'IN' ? 'Nome do fornecedor' : 'Ex: Manutenção, TI, Obra'}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Responsável *
            </label>
            <input
              type="text"
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              placeholder="Quem realizou ou autorizou"
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              required
            />
          </div>
        </div>

        {/* Observações */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Observações
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Informações adicionais opcionais"
            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>

        {/* Botões do Rodapé */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isExitBlocked}
            className={`flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl shadow-md transition-all ${
              isExitBlocked
                ? 'bg-gray-400 cursor-not-allowed'
                : type === 'IN'
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
            }`}
          >
            <CheckCircle2 size={16} />
            <span>Confirmar {type === 'IN' ? 'Entrada' : 'Saída'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
