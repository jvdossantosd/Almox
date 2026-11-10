import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Material, UnitType } from '../../types';
import { useInventoryStore } from '../../store/useInventoryStore';
import { allowsDecimals } from '../../lib/calculations';
import { parseLocaleNumber } from '../../lib/formatters';
import { Button } from '../ui/Button';
import { Icon } from '../common/Icon';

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
      title={materialToEdit ? 'FICHA DE MATERIAL — EDITAR' : 'NOVO MATERIAL — CADASTRO'}
      subtitle="PREENCHA OS PARÂMETROS PARA CONTROLE DE ESTOQUE E PRATELEIRA"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4 font-mono text-xs">
        {errorMsg && (
          <div className="p-3 bg-red-50 border-2 border-almox-status-critico text-almox-status-critico flex items-start gap-2">
            <Icon name="alert" size={16} className="shrink-0 mt-0.5" />
            <span className="font-sans font-medium">{errorMsg}</span>
          </div>
        )}

        {/* Código e Nome */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Código *
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-sm font-bold text-almox-tinta focus:outline-none"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Nome do Material *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Cabo de Rede Cat6 2m"
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs font-sans text-almox-tinta focus:outline-none"
              required
            />
          </div>
        </div>

        {/* Categoria e Unidade */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold">
                Categoria *
              </label>
              <button
                type="button"
                onClick={() => setShowAddCat(!showAddCat)}
                className="text-[11px] font-sans text-almox-aco hover:text-almox-tinta underline uppercase font-bold flex items-center gap-0.5"
              >
                + Nova
              </button>
            </div>

            {showAddCat ? (
              <div className="flex gap-1">
                <input
                  type="text"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  placeholder="Nome da categoria..."
                  className="w-full h-9 px-2.5 bg-almox-papel border border-almox-tinta text-xs text-almox-tinta focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  className="px-3 h-9 bg-almox-sinal text-almox-tinta border border-almox-tinta font-bold text-xs"
                >
                  OK
                </button>
              </div>
            ) : (
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs text-almox-tinta focus:outline-none"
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
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Unidade de Medida *
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as UnitType)}
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs text-almox-tinta focus:outline-none uppercase"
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
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Estoque Inicial
            </label>
            <input
              type="text"
              inputMode="decimal"
              disabled={!!materialToEdit}
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs font-bold text-almox-tinta disabled:bg-almox-papel-3 disabled:text-almox-aco tabular-nums focus:outline-none"
              placeholder="0"
              title={materialToEdit ? 'Estoque inicial só pode ser definido no momento do cadastro' : ''}
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Estoque Mínimo *
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className="w-full h-9 px-3 bg-almox-papel border-2 border-almox-tinta text-xs font-bold text-almox-tinta tabular-nums focus:outline-none"
              placeholder="10"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Custo Unitário (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              placeholder="0,00"
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs font-bold text-almox-tinta tabular-nums focus:outline-none"
            />
          </div>
        </div>

        {/* Localização e Fornecedor Padrão */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Localização / Prateleira
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex: Prateleira B-04"
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs text-almox-tinta focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Fornecedor Padrão
            </label>
            <input
              type="text"
              value={defaultSupplier}
              onChange={(e) => setDefaultSupplier(e.target.value)}
              placeholder="Ex: Global Tech"
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta text-xs text-almox-tinta focus:outline-none"
            />
          </div>
        </div>

        {/* Rodapé com botões de ação */}
        <div className="flex items-center justify-end gap-2 pt-4 border-t border-almox-linha">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
            disabled={isSubmitting}
          >
            CANCELAR
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            icon="check"
          >
            {materialToEdit ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR MATERIAL'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
