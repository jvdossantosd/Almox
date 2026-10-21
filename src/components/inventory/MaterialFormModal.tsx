import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Material, UnitType } from '../../types';
import { useInventoryStore } from '../../store/useInventoryStore';
import { allowsDecimals } from '../../lib/calculations';
import { parseLocaleNumber } from '../../lib/formatters';
import { Check, Plus, AlertCircle } from 'lucide-react';

interface MaterialFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  materialToEdit?: Material | null;
}

export const MaterialFormModal: React.FC<MaterialFormModalProps> = ({
  isOpen,
  onClose,
  materialToEdit,
}) => {
  const addMaterial = useInventoryStore((state) => state.addMaterial);
  const updateMaterial = useInventoryStore((state) => state.updateMaterial);
  const settings = useInventoryStore((state) => state.settings);
  const addCategory = useInventoryStore((state) => state.addCategory);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState<UnitType>('un');
  const [initialStock, setInitialStock] = useState('0');
  const [minStock, setMinStock] = useState('10');
  const [location, setLocation] = useState('');
  const [defaultSupplier, setDefaultSupplier] = useState('');
  const [unitCost, setUnitCost] = useState('0');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showAddCat, setShowAddCat] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setErrorMsg('');
    setIsSubmitting(false);
    if (materialToEdit) {
      setCode(materialToEdit.code);
      setName(materialToEdit.name);
      setCategory(materialToEdit.category);
      setUnit(materialToEdit.unit);
      setInitialStock(materialToEdit.initialStock.toString());
      setMinStock(materialToEdit.minStock.toString());
      setLocation(materialToEdit.location || '');
      setDefaultSupplier(materialToEdit.defaultSupplier || '');
      setUnitCost(materialToEdit.unitCost?.toString() || '0');
    } else {
      setCode(`MAT-${String(Date.now()).slice(-4)}`);
      setName('');
      setCategory(settings.categories[0] || 'Geral');
      setUnit('un');
      setInitialStock('0');
      setMinStock('10');
      setLocation('');
      setDefaultSupplier(settings.suppliers[0] || '');
      setUnitCost('0');
    }
  }, [materialToEdit, isOpen, settings.categories, settings.suppliers]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (!name.trim() || !code.trim()) {
      setErrorMsg('Preencha os campos obrigatórios (Código e Nome).');
      return;
    }

    const numMin = parseLocaleNumber(minStock, -1);
    if (numMin < 0) {
      setErrorMsg('Informe um estoque mínimo válido (maior ou igual a zero).');
      return;
    }

    const numInitial = parseLocaleNumber(initialStock, 0);
    if (numInitial < 0) {
      setErrorMsg('O estoque inicial não pode ser negativo.');
      return;
    }

    // Validação de número inteiro para unidades não-decimais
    if (!allowsDecimals(unit)) {
      if (!Number.isInteger(numMin)) {
        setErrorMsg(`A unidade "${unit}" aceita apenas números inteiros no estoque mínimo.`);
        return;
      }
      if (!materialToEdit && !Number.isInteger(numInitial)) {
        setErrorMsg(`A unidade "${unit}" aceita apenas números inteiros no estoque inicial.`);
        return;
      }
    }

    const numCost = parseLocaleNumber(unitCost, 0);
    if (numCost < 0) {
      setErrorMsg('O custo unitário não pode ser negativo.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (materialToEdit) {
        updateMaterial(materialToEdit.id, {
          code: code.trim(),
          name: name.trim(),
          category: category.trim(),
          unit,
          minStock: numMin,
          location: location.trim(),
          defaultSupplier: defaultSupplier.trim(),
          unitCost: numCost,
        });
      } else {
        addMaterial({
          code: code.trim(),
          name: name.trim(),
          category: category.trim(),
          unit,
          initialStock: numInitial,
          minStock: numMin,
          location: location.trim(),
          defaultSupplier: defaultSupplier.trim(),
          unitCost: numCost,
        });
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCategory = () => {
    if (newCategoryInput.trim()) {
      addCategory(newCategoryInput.trim());
      setCategory(newCategoryInput.trim());
      setNewCategoryInput('');
      setShowAddCat(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={materialToEdit ? 'Editar Material' : 'Cadastrar Novo Material'}
      subtitle="Preencha os dados do material para controle de estoque"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
            <AlertCircle size={16} className="shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Código e Nome */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Código *
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-mono"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Nome do Material *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Cabo de Rede Cat6 2m"
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
              required
            />
          </div>
        </div>

        {/* Categoria e Unidade */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Categoria *
              </label>
              <button
                type="button"
                onClick={() => setShowAddCat(!showAddCat)}
                className="text-[11px] text-sige-purple hover:underline flex items-center gap-0.5"
              >
                <Plus size={12} /> Nova
              </button>
            </div>

            {showAddCat ? (
              <div className="flex gap-1">
                <input
                  type="text"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  placeholder="Nova categoria..."
                  className="w-full px-2.5 py-1.5 text-xs border border-purple-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  className="px-2 py-1 bg-purple-600 text-white rounded-lg text-xs font-semibold"
                >
                  OK
                </button>
              </div>
            ) : (
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
              >
                {settings.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Unidade de Medida *
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as UnitType)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            >
              <option value="un">un (Unidade - inteiros)</option>
              <option value="kg">kg (Quilograma - decimais)</option>
              <option value="m">m (Metro - decimais)</option>
              <option value="L">L (Litro - decimais)</option>
              <option value="cx">cx (Caixa - inteiros)</option>
              <option value="pç">pç (Peça - inteiros)</option>
            </select>
          </div>
        </div>

        {/* Estoque Inicial, Mínimo e Custo Unitário */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Estoque Inicial
            </label>
            <input
              type="text"
              inputMode="decimal"
              disabled={!!materialToEdit}
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 disabled:bg-gray-100 disabled:text-gray-500 tabular-nums"
              placeholder="Ex: 10 ou 1,5"
              title={materialToEdit ? 'Estoque inicial só pode ser definido no momento do cadastro' : ''}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Estoque Mínimo *
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-semibold text-purple-900 tabular-nums"
              placeholder="Ex: 50 ou 2,5"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Custo Unitário (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              placeholder="Ex: 14,50"
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 tabular-nums"
            />
          </div>
        </div>

        {/* Localização e Fornecedor Padrão */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Localização / Prateleira
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex: Prateleira B-04"
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Fornecedor Padrão
            </label>
            <input
              type="text"
              value={defaultSupplier}
              onChange={(e) => setDefaultSupplier(e.target.value)}
              placeholder="Ex: Global Tech"
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Rodapé com botões de ação */}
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
            disabled={isSubmitting}
            className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-sige-purple hover:bg-purple-800 rounded-xl shadow-md transition-colors disabled:opacity-50"
          >
            <Check size={16} />
            <span>{isSubmitting ? 'Salvando...' : materialToEdit ? 'Salvar Alterações' : 'Cadastrar Material'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
