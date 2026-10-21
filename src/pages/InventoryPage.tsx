import React, { useState, useMemo, useRef } from 'react';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { Material, StockStatus } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { MaterialFormModal } from '../components/inventory/MaterialFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useLayoutContext } from '../components/layout/Layout';
import { exportStockToExcel, parseMaterialsExcel } from '../lib/excel';
import { formatNumber, formatCurrency } from '../lib/formatters';
import {
  Plus,
  FileSpreadsheet,
  Upload,
  Printer,
  Search,
  ArrowUpDown,
  Edit2,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Filter,
  Check,
  X,
  Calendar,
} from 'lucide-react';

type SortField = 'code' | 'name' | 'category' | 'currentStock' | 'minStock' | 'status';
type SortOrder = 'asc' | 'desc';

export const InventoryPage: React.FC = () => {
  const { openQuickMovement } = useLayoutContext();
  const settings = useInventoryStore((state) => state.settings);
  const inactivateMaterial = useInventoryStore((state) => state.inactivateMaterial);
  const updateMinStock = useInventoryStore((state) => state.updateMinStock);
  const addMaterial = useInventoryStore((state) => state.addMaterial);
  const showToast = useInventoryStore((state) => state.showToast);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('TODAS');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | StockStatus>('TODOS');
  const [startDateStr, setStartDateStr] = useState('');
  const [endDateStr, setEndDateStr] = useState('');

  // Ordenação
  const [sortField, setSortField] = useState<SortField>('code');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Modais e Diálogos
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [materialToEdit, setMaterialToEdit] = useState<Material | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);

  // Edição rápida de estoque mínimo inline
  const [editingMinId, setEditingMinId] = useState<string | null>(null);
  const [editingMinValue, setEditingMinValue] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Período para filtro de entradas/saídas
  const periodFilter = useMemo(() => {
    if (!startDateStr && !endDateStr) return undefined;
    return {
      startDate: startDateStr ? new Date(`${startDateStr}T00:00:00`) : undefined,
      endDate: endDateStr ? new Date(`${endDateStr}T23:59:59`) : undefined,
    };
  }, [startDateStr, endDateStr]);

  const computedMaterials = useComputedMaterials(periodFilter);

  // Filtragem
  const filteredMaterials = useMemo(() => {
    return computedMaterials.filter((item) => {
      const mat = item.material;
      // Busca por código ou nome
      const matchSearch =
        mat.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        mat.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (mat.location && mat.location.toLowerCase().includes(searchTerm.toLowerCase()));

      // Filtro de Categoria
      const matchCategory =
        categoryFilter === 'TODAS' || mat.category === categoryFilter;

      // Filtro de Status
      const matchStatus =
        statusFilter === 'TODOS' || item.status === statusFilter;

      return matchSearch && matchCategory && matchStatus;
    });
  }, [computedMaterials, searchTerm, categoryFilter, statusFilter]);

  // Ordenação
  const sortedMaterials = useMemo(() => {
    return [...filteredMaterials].sort((a, b) => {
      let valA: any = a.material[sortField as keyof Material] ?? a[sortField as keyof typeof a];
      let valB: any = b.material[sortField as keyof Material] ?? b[sortField as keyof typeof b];

      if (sortField === 'currentStock') {
        valA = a.currentStock;
        valB = b.currentStock;
      } else if (sortField === 'minStock') {
        valA = a.material.minStock;
        valB = b.material.minStock;
      } else if (sortField === 'status') {
        valA = a.status;
        valB = b.status;
      }

      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }

      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
  }, [filteredMaterials, sortField, sortOrder]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleStartEditMin = (id: string, currentMin: number) => {
    setEditingMinId(id);
    setEditingMinValue(currentMin.toString());
  };

  const handleSaveMin = (id: string) => {
    const num = parseFloat(editingMinValue);
    if (!isNaN(num) && num >= 0) {
      updateMinStock(id, num);
    }
    setEditingMinId(null);
  };

  const handleCancelMin = () => {
    setEditingMinId(null);
  };

  const handleExportExcel = () => {
    exportStockToExcel(sortedMaterials, `Estoque_Materiais_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const imported = await parseMaterialsExcel(file);
      if (imported.length === 0) {
        showToast('Nenhum material válido encontrado na planilha importada.', 'error');
        return;
      }

      let count = 0;
      imported.forEach((m) => {
        if (m.code && m.name) {
          addMaterial({
            code: m.code,
            name: m.name,
            category: m.category || 'Geral',
            unit: m.unit || 'un',
            initialStock: m.initialStock || 0,
            minStock: m.minStock || 0,
            location: m.location || '',
            defaultSupplier: m.defaultSupplier || '',
            unitCost: m.unitCost || 0,
          });
          count++;
        }
      });

      showToast(`${count} materiais importados com sucesso!`, 'success');
    } catch {
      showToast('Erro ao importar arquivo Excel. Verifique o formato.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const alertCount = computedMaterials.filter((m) => m.needsReplenishment).length;
  const totalStockValue = computedMaterials.reduce((acc, curr) => acc + curr.totalValue, 0);

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Cabeçalho da Página com Ações Primárias */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
            Planilha de Estoque
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Gerenciamento geral de materiais, saldos e parâmetros de reposição
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            onClick={() => {
              setMaterialToEdit(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sige-purple text-white hover:bg-purple-800 text-xs sm:text-sm font-semibold shadow-md transition-colors"
          >
            <Plus size={16} />
            <span>Novo Material</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-emerald-700 text-xs sm:text-sm font-medium transition-colors"
            title="Exportar dados para Excel (.xlsx)"
          >
            <FileSpreadsheet size={16} className="text-emerald-600" />
            <span className="hidden sm:inline">Exportar</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportExcel}
            accept=".xlsx, .xls"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs sm:text-sm font-medium transition-colors"
            title="Importar materiais de planilha Excel"
          >
            <Upload size={16} className="text-blue-600" />
            <span className="hidden sm:inline">Importar</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs sm:text-sm font-medium transition-colors"
            title="Imprimir visualização atual"
          >
            <Printer size={16} className="text-purple-600" />
            <span className="hidden sm:inline">Imprimir</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between print:hidden">
        {/* Campo de Busca */}
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por código, material ou localização..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filtros Selecionáveis */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Categoria */}
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Filter size={14} />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="py-1.5 px-2.5 bg-gray-50/70 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="TODAS">Todas Categorias</option>
              {settings.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="py-1.5 px-2.5 bg-gray-50/70 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="TODOS">Todos Status</option>
            <option value="OK">OK</option>
            <option value="Baixo">Baixo</option>
            <option value="Crítico">Crítico</option>
            <option value="Zerado">Zerado</option>
          </select>

          {/* Período para Entradas/Saídas */}
          <div className="flex items-center gap-1.5 bg-gray-50/70 px-2 py-1 rounded-xl border border-gray-200 text-xs">
            <Calendar size={13} className="text-gray-400" />
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => setStartDateStr(e.target.value)}
              className="bg-transparent text-xs text-gray-700 focus:outline-none"
              title="Data inicial das movimentações"
            />
            <span className="text-gray-400">até</span>
            <input
              type="date"
              value={endDateStr}
              onChange={(e) => setEndDateStr(e.target.value)}
              className="bg-transparent text-xs text-gray-700 focus:outline-none"
              title="Data final das movimentações"
            />
            {(startDateStr || endDateStr) && (
              <button
                onClick={() => {
                  setStartDateStr('');
                  setEndDateStr('');
                }}
                className="text-gray-400 hover:text-gray-600"
                title="Limpar período"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabela Estilo Planilha */}
      <div className="bg-white rounded-2xl shadow-sige border border-gray-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            {/* Cabeçalho Fixo */}
            <thead>
              <tr className="bg-gray-100/80 border-b border-gray-200 text-gray-700 uppercase tracking-wider text-[11px] font-semibold select-none">
                <th
                  onClick={() => handleSort('code')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-gray-200/70 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Código</span>
                    <ArrowUpDown size={12} className="text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('name')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-gray-200/70 transition-colors min-w-[200px]"
                >
                  <div className="flex items-center gap-1">
                    <span>Material</span>
                    <ArrowUpDown size={12} className="text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('category')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-gray-200/70 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Categoria</span>
                    <ArrowUpDown size={12} className="text-gray-400" />
                  </div>
                </th>
                <th className="py-3.5 px-3 text-center">Un.</th>
                <th className="py-3.5 px-3 text-right">
                  Entradas {periodFilter ? '(período)' : ''}
                </th>
                <th className="py-3.5 px-3 text-right">
                  Saídas {periodFilter ? '(período)' : ''}
                </th>
                <th
                  onClick={() => handleSort('currentStock')}
                  className="py-3.5 px-4 text-right cursor-pointer hover:bg-gray-200/70 transition-colors bg-purple-50/40"
                  title="Saldo acumulado histórico total"
                >
                  <div className="flex items-center justify-end gap-1 font-bold text-purple-900">
                    <span>Saldo</span>
                    <ArrowUpDown size={12} className="text-purple-600" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('minStock')}
                  className="py-3.5 px-4 text-right cursor-pointer hover:bg-gray-200/70 transition-colors"
                  title="Clique duas vezes na célula para editar o mínimo"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Estoque Mínimo</span>
                    <ArrowUpDown size={12} className="text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3.5 px-4 text-center cursor-pointer hover:bg-gray-200/70 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>Status</span>
                    <ArrowUpDown size={12} className="text-gray-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center print:hidden">Ações Rápidas</th>
              </tr>
            </thead>

            {/* Linhas Zebradas */}
            <tbody className="divide-y divide-gray-100">
              {sortedMaterials.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-500">
                    <p className="font-semibold text-base">Nenhum material encontrado</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Tente ajustar os termos de pesquisa ou filtros.
                    </p>
                  </td>
                </tr>
              ) : (
                sortedMaterials.map((item, index) => {
                  const mat = item.material;
                  const isCriticalOrAlert = item.needsReplenishment;
                  const isEditingMin = editingMinId === mat.id;

                  return (
                    <tr
                      key={mat.id}
                      className={`transition-colors ${
                        isCriticalOrAlert
                          ? 'bg-red-50/40 hover:bg-red-50/70'
                          : index % 2 === 0
                          ? 'bg-white hover:bg-purple-50/20'
                          : 'bg-gray-50/40 hover:bg-purple-50/20'
                      }`}
                    >
                      {/* Código */}
                      <td className="py-3 px-4 font-mono font-medium text-xs text-gray-600">
                        {mat.code}
                      </td>

                      {/* Material com detalhes */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900 leading-snug">{mat.name}</div>
                        {mat.location && (
                          <div className="text-[11px] text-gray-400">
                            Local: {mat.location}
                          </div>
                        )}
                      </td>

                      {/* Categoria */}
                      <td className="py-3 px-4 text-gray-600">
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-xs">
                          {mat.category}
                        </span>
                      </td>

                      {/* Unidade */}
                      <td className="py-3 px-3 text-center font-mono text-xs text-gray-500">
                        {mat.unit}
                      </td>

                      {/* Entradas */}
                      <td className="py-3 px-3 text-right font-medium text-emerald-700">
                        +{formatNumber(item.totalIn)}
                      </td>

                      {/* Saídas */}
                      <td className="py-3 px-3 text-right font-medium text-amber-700">
                        -{formatNumber(item.totalOut)}
                      </td>

                      {/* Saldo Calculado (em negrito) */}
                      <td className="py-3 px-4 text-right font-bold text-sm bg-purple-50/30">
                        <span
                          className={
                            item.status === 'Zerado'
                              ? 'text-sige-zero'
                              : item.status === 'Crítico'
                              ? 'text-sige-critical'
                              : item.status === 'Baixo'
                              ? 'text-amber-600'
                              : 'text-gray-900'
                          }
                        >
                          {formatNumber(item.currentStock)}
                        </span>
                      </td>

                      {/* Estoque Mínimo com Edição In-Place (duplo clique) */}
                      <td
                        onDoubleClick={() => handleStartEditMin(mat.id, mat.minStock)}
                        className="py-3 px-4 text-right font-medium text-gray-600 relative group cursor-pointer"
                        title="Dê duplo clique para editar o estoque mínimo"
                      >
                        {isEditingMin ? (
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              autoFocus
                              value={editingMinValue}
                              onChange={(e) => setEditingMinValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveMin(mat.id);
                                if (e.key === 'Escape') handleCancelMin();
                              }}
                              className="w-16 px-1.5 py-0.5 text-right text-xs border border-purple-400 rounded focus:outline-none bg-white font-bold text-purple-900"
                            />
                            <button
                              onClick={() => handleSaveMin(mat.id)}
                              className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded"
                              title="Salvar (Enter)"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={handleCancelMin}
                              className="p-0.5 text-gray-400 hover:bg-gray-100 rounded"
                              title="Cancelar (Esc)"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <span>{formatNumber(mat.minStock)}</span>
                            <button
                              onClick={() => handleStartEditMin(mat.id, mat.minStock)}
                              className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-purple-600 transition-opacity p-0.5"
                              title="Editar estoque mínimo"
                            >
                              <Edit2 size={12} />
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Badge de Status */}
                      <td className="py-3 px-4 text-center">
                        <StatusBadge status={item.status} size="sm" />
                      </td>

                      {/* Ações Rápidas: + Entrada, - Saída, Editar, Inativar */}
                      <td className="py-3 px-4 text-center print:hidden">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Botão + Entrada */}
                          <button
                            onClick={() => openQuickMovement('IN', mat.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold border border-emerald-200 transition-colors"
                            title="Lançar entrada rápida para este material"
                          >
                            <ArrowDownLeft size={13} />
                            <span>Entrada</span>
                          </button>

                          {/* Botão - Saída */}
                          <button
                            onClick={() => openQuickMovement('OUT', mat.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-semibold border border-amber-200 transition-colors"
                            title="Lançar saída rápida para este material"
                          >
                            <ArrowUpRight size={13} />
                            <span>Saída</span>
                          </button>

                          {/* Botão Editar Material */}
                          <button
                            onClick={() => {
                              setMaterialToEdit(mat);
                              setIsModalOpen(true);
                            }}
                            className="p-1 rounded-lg text-gray-400 hover:text-purple-700 hover:bg-purple-50 transition-colors"
                            title="Editar dados cadastrais do material"
                          >
                            <Edit2 size={15} />
                          </button>

                          {/* Botão Inativar / Excluir */}
                          <button
                            onClick={() => setMaterialToDelete(mat)}
                            className="p-1 rounded-lg text-gray-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                            title="Remover ou inativar material"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Planilha com Totais */}
        <div className="bg-gray-50/90 px-4 py-3 border-t border-gray-200 text-xs sm:text-sm text-gray-600 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-gray-800">
              {filteredMaterials.length} materiais listados
            </span>
            <span className="text-gray-300">•</span>
            <span className={alertCount > 0 ? 'text-red-600 font-bold' : 'text-emerald-600'}>
              {alertCount} em alerta de reposição
            </span>
          </div>

          <div className="text-gray-700">
            <span>Valor estimado total em estoque: </span>
            <span className="font-bold text-gray-900">{formatCurrency(totalStockValue)}</span>
          </div>
        </div>
      </div>

      {/* Modal de Cadastro / Edição de Material */}
      <MaterialFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        materialToEdit={materialToEdit}
      />

      {/* Confirmação de Exclusão / Inativação */}
      {materialToDelete && (
        <ConfirmDialog
          isOpen={!!materialToDelete}
          title="Remover Material"
          message={`Tem certeza que deseja inativar ou excluir o material "${materialToDelete.name}" (${materialToDelete.code})? Caso possua movimentações históricas, ele será inativado para manter a integridade dos saldos.`}
          confirmLabel="Inativar/Excluir"
          onConfirm={() => {
            inactivateMaterial(materialToDelete.id);
            setMaterialToDelete(null);
          }}
          onCancel={() => setMaterialToDelete(null)}
        />
      )}
    </div>
  );
};
