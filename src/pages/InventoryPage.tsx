import React, { useState, useMemo, useRef } from 'react';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { Material, StockStatus } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { MaterialFormModal } from '../components/inventory/MaterialFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ImportPreviewModal, MaterialImportRow } from '../components/common/ImportPreviewModal';
import { PhysicalInventoryView } from '../components/inventory/PhysicalInventoryView';
import { useLayoutContext } from '../components/layout/Layout';
import { exportStockToExcel, parseMaterialsExcel } from '../lib/excel';
import { formatNumber, formatCurrency, parseLocaleNumber } from '../lib/formatters';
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
  Check,
  X,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  TableProperties,
} from 'lucide-react';

type SortField = 'code' | 'name' | 'category' | 'currentStock' | 'minStock' | 'status';
type SortOrder = 'asc' | 'desc';

export const InventoryPage: React.FC = () => {
  const { openQuickMovement } = useLayoutContext();
  const materials = useInventoryStore((state) => state.materials);
  const inactivateMaterial = useInventoryStore((state) => state.inactivateMaterial);
  const updateMinStock = useInventoryStore((state) => state.updateMinStock);
  const addMaterial = useInventoryStore((state) => state.addMaterial);
  const showToast = useInventoryStore((state) => state.showToast);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'sheet' | 'count'>('sheet');
  const [categoryFilter, setCategoryFilter] = useState('TODAS');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | StockStatus>('TODOS');
  const [startDateStr, setStartDateStr] = useState('');
  const [endDateStr, setEndDateStr] = useState('');

  // Ordenação
  const [sortField, setSortField] = useState<SortField>('code');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(50);

  // Modais e Diálogos
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [materialToEdit, setMaterialToEdit] = useState<Material | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);

  // Edição rápida de estoque mínimo inline
  const [editingMinId, setEditingMinId] = useState<string | null>(null);
  const [editingMinValue, setEditingMinValue] = useState<string>('');

  // Pré-visualização de Importação de Excel
  const [importPreviewOpen, setImportPreviewOpen] = useState(false);
  const [previewItems, setPreviewItems] = useState<MaterialImportRow[]>([]);
  const [isImporting, setIsImporting] = useState(false);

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

  // Categorias únicas disponíveis
  const availableCategories = useMemo(() => {
    const cats = new Set(materials.map((m) => m.category));
    return ['TODAS', ...Array.from(cats).sort()];
  }, [materials]);

  // Filtragem
  const filteredMaterials = useMemo(() => {
    return computedMaterials.filter((item) => {
      const mat = item.material;
      const searchLower = searchTerm.toLowerCase();
      const matchSearch =
        mat.name.toLowerCase().includes(searchLower) ||
        mat.code.toLowerCase().includes(searchLower) ||
        (mat.location && mat.location.toLowerCase().includes(searchLower));

      const matchCategory =
        categoryFilter === 'TODAS' || mat.category === categoryFilter;

      const matchStatus =
        statusFilter === 'TODOS' || item.status === statusFilter;

      return matchSearch && matchCategory && matchStatus;
    });
  }, [computedMaterials, searchTerm, categoryFilter, statusFilter]);

  // Ordenação
  const sortedMaterials = useMemo(() => {
    return [...filteredMaterials].sort((a, b) => {
      if (sortField === 'currentStock') {
        return sortOrder === 'asc' ? a.currentStock - b.currentStock : b.currentStock - a.currentStock;
      }
      if (sortField === 'minStock') {
        return sortOrder === 'asc' ? a.material.minStock - b.material.minStock : b.material.minStock - a.material.minStock;
      }
      if (sortField === 'status') {
        return sortOrder === 'asc' ? a.status.localeCompare(b.status) : b.status.localeCompare(a.status);
      }

      const valA = a.material[sortField];
      const valB = b.material[sortField];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return 0;
    });
  }, [filteredMaterials, sortField, sortOrder]);

  // Paginação dos itens ordenados
  const totalItems = sortedMaterials.length;
  const effectivePageSize = pageSize > 0 ? pageSize : totalItems;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));

  const paginatedMaterials = useMemo(() => {
    if (pageSize <= 0) return sortedMaterials;
    const start = (currentPage - 1) * pageSize;
    return sortedMaterials.slice(start, start + pageSize);
  }, [sortedMaterials, currentPage, pageSize]);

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
    const num = parseLocaleNumber(editingMinValue, -1);
    if (num >= 0) {
      updateMinStock(id, num);
    } else {
      showToast('Estoque mínimo inválido.', 'error');
    }
    setEditingMinId(null);
  };

  const handleCancelMin = () => {
    setEditingMinId(null);
  };

  const handleExportExcel = () => {
    exportStockToExcel(sortedMaterials, `Estoque_Materiais_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const imported = await parseMaterialsExcel(file);
      if (imported.length === 0) {
        showToast('Nenhum material válido com código e nome encontrado na planilha.', 'error');
        return;
      }

      // Preparar lista de pré-visualização identificando duplicatas de código
      const existingCodes = new Set(materials.map((m) => m.code.toUpperCase()));
      const previewRows: MaterialImportRow[] = imported.map((m) => ({
        code: m.code || '',
        name: m.name || '',
        category: m.category || 'Geral',
        unit: m.unit || 'un',
        minStock: m.minStock || 0,
        initialStock: m.initialStock || 0,
        location: m.location || '',
        defaultSupplier: m.defaultSupplier || '',
        unitCost: m.unitCost || 0,
        isExisting: existingCodes.has((m.code || '').toUpperCase()),
      }));

      setPreviewItems(previewRows);
      setImportPreviewOpen(true);
    } catch {
      showToast('Erro ao ler arquivo Excel. Verifique se o formato é válido (.xlsx ou .xls).', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = () => {
    setIsImporting(true);
    try {
      let added = 0;
      previewItems.forEach((row) => {
        if (!row.isExisting && row.code && row.name) {
          addMaterial({
            code: row.code,
            name: row.name,
            category: row.category || 'Geral',
            unit: (row.unit as Material['unit']) || 'un',
            initialStock: row.initialStock || 0,
            minStock: row.minStock || 0,
            location: row.location || '',
            defaultSupplier: row.defaultSupplier || '',
            unitCost: row.unitCost || 0,
          });
          added++;
        }
      });

      showToast(`Importação concluída! ${added} novos materiais cadastrados.`, 'success');
      setImportPreviewOpen(false);
      setPreviewItems([]);
    } finally {
      setIsImporting(false);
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
            onChange={handleFileSelect}
            accept=".xlsx, .xls"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs sm:text-sm font-medium transition-colors"
            title="Importar materiais de planilha Excel com prévia"
          >
            <Upload size={16} className="text-blue-600" />
            <span className="hidden sm:inline">Importar</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs sm:text-sm font-medium transition-colors"
            title="Imprimir relatório da planilha em A4"
          >
            <Printer size={16} />
            <span className="hidden sm:inline">Imprimir</span>
          </button>
        </div>
      </div>

      {/* Abas de Navegação entre Planilha e Inventário Físico */}
      <div className="flex border-b border-gray-200 bg-white px-4 rounded-xl shadow-sige print:hidden">
        <button
          onClick={() => setActiveTab('sheet')}
          className={`py-3 px-4 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'sheet'
              ? 'border-purple-600 text-purple-700 font-bold'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <TableProperties size={16} />
          <span>Planilha de Estoque</span>
        </button>

        <button
          onClick={() => setActiveTab('count')}
          className={`py-3 px-4 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'count'
              ? 'border-purple-600 text-purple-700 font-bold'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <ClipboardCheck size={16} />
          <span>Inventário Físico (Contagem)</span>
        </button>
      </div>

      {activeTab === 'count' ? (
        <PhysicalInventoryView computedMaterials={computedMaterials} />
      ) : (
        <>
          {/* Cartões de Indicadores Rápidos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
        <div className="bg-white p-3.5 sm:p-4 rounded-xl shadow-sige border border-gray-100">
          <span className="text-xs text-gray-500 font-medium block">Total de Materiais</span>
          <span className="text-lg sm:text-2xl font-bold text-gray-900 font-display tabular-nums">
            {computedMaterials.length}
          </span>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl shadow-sige border border-gray-100">
          <span className="text-xs text-gray-500 font-medium block">Itens em Alerta</span>
          <span className={`text-lg sm:text-2xl font-bold font-display tabular-nums ${alertCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {alertCount}
          </span>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl shadow-sige border border-gray-100">
          <span className="text-xs text-gray-500 font-medium block">Valor Total em Estoque</span>
          <span className="text-lg sm:text-2xl font-bold text-emerald-700 font-display tabular-nums">
            {formatCurrency(totalStockValue)}
          </span>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl shadow-sige border border-gray-100">
          <span className="text-xs text-gray-500 font-medium block">Filtrados na Tela</span>
          <span className="text-lg sm:text-2xl font-bold text-purple-900 font-display tabular-nums">
            {sortedMaterials.length}
          </span>
        </div>
      </div>

      {/* Barra de Filtros e Pesquisa */}
      <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 space-y-3 print:hidden">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Campo de Busca */}
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Buscar por código, nome do material ou localização..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filtros em Dropdown */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Categoria */}
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="py-1.5 px-3 bg-gray-50/70 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'TODAS' ? 'Todas Categorias' : cat}
                </option>
              ))}
            </select>

            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'TODOS' | StockStatus);
                setCurrentPage(1);
              }}
              className="py-1.5 px-3 bg-gray-50/70 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="TODOS">Todos Status</option>
              <option value="Zerado">Zerado</option>
              <option value="Crítico">Crítico</option>
              <option value="Baixo">Baixo</option>
              <option value="OK">OK</option>
            </select>

            {/* Filtro de Período para colunas Entradas/Saídas */}
            <div className="flex items-center gap-1.5 bg-gray-50/70 px-2 py-1 rounded-xl border border-gray-200 text-xs">
              <Calendar size={13} className="text-gray-400" />
              <input
                type="date"
                value={startDateStr}
                onChange={(e) => setStartDateStr(e.target.value)}
                title="Data inicial para somar movimentações de entrada e saída"
                className="bg-transparent text-xs text-gray-700 focus:outline-none"
              />
              <span className="text-gray-400">até</span>
              <input
                type="date"
                value={endDateStr}
                onChange={(e) => setEndDateStr(e.target.value)}
                title="Data final para somar movimentações de entrada e saída"
                className="bg-transparent text-xs text-gray-700 focus:outline-none"
              />
              {(startDateStr || endDateStr) && (
                <button
                  onClick={() => {
                    setStartDateStr('');
                    setEndDateStr('');
                  }}
                  className="p-0.5 text-gray-400 hover:text-gray-600 rounded"
                  title="Limpar período"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* TABELA PRINCIPAL DE MATERIAIS */}
      <div className="bg-white rounded-2xl shadow-sige border border-gray-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-gray-100/90 border-b border-gray-200 text-gray-700 uppercase tracking-wider text-[11px] font-semibold select-none">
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
                  className="py-3.5 px-4 cursor-pointer hover:bg-gray-200/70 transition-colors"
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
              {paginatedMaterials.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-500">
                    <p className="font-semibold text-base">Nenhum material encontrado</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Tente ajustar os termos de pesquisa ou filtros.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedMaterials.map((item, index) => {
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
                      <td className="py-3 px-3 text-center font-mono text-xs text-gray-500 uppercase">
                        {mat.unit}
                      </td>

                      {/* Entradas */}
                      <td className="py-3 px-3 text-right font-medium text-emerald-700 tabular-nums">
                        +{formatNumber(item.totalIn)}
                      </td>

                      {/* Saídas */}
                      <td className="py-3 px-3 text-right font-medium text-amber-700 tabular-nums">
                        -{formatNumber(item.totalOut)}
                      </td>

                      {/* Saldo Calculado (em negrito) */}
                      <td className="py-3 px-4 text-right font-bold text-sm bg-purple-50/30 tabular-nums">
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
                        className="py-3 px-4 text-right font-medium text-gray-600 relative group cursor-pointer tabular-nums"
                        title="Dê duplo clique para editar o estoque mínimo"
                      >
                        {isEditingMin ? (
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              autoFocus
                              value={editingMinValue}
                              onChange={(e) => setEditingMinValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveMin(mat.id);
                                if (e.key === 'Escape') handleCancelMin();
                              }}
                              className="w-16 px-1.5 py-0.5 text-right text-xs border border-purple-400 rounded focus:outline-none bg-white font-bold text-purple-900 tabular-nums"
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

                      {/* Ações Rápidas */}
                      <td className="py-3 px-4 text-center print:hidden">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => openQuickMovement('IN', mat.id)}
                            className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-50 transition-colors"
                            title="Entrada rápida"
                          >
                            <ArrowDownLeft size={16} />
                          </button>
                          <button
                            onClick={() => openQuickMovement('OUT', mat.id)}
                            className="p-1 rounded-lg text-amber-700 hover:bg-amber-50 transition-colors"
                            title="Saída rápida"
                          >
                            <ArrowUpRight size={16} />
                          </button>
                          <button
                            onClick={() => {
                              setMaterialToEdit(mat);
                              setIsModalOpen(true);
                            }}
                            className="p-1 rounded-lg text-purple-700 hover:bg-purple-50 transition-colors"
                            title="Editar material"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => setMaterialToDelete(mat)}
                            className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Inativar ou excluir material"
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

        {/* Rodapé de Paginação */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-gray-50/70 border-t border-gray-200 text-xs text-gray-600 print:hidden">
          <div className="flex items-center gap-2">
            <span>Linhas por página:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="py-1 px-2 border border-gray-300 rounded-lg bg-white font-medium text-xs focus:ring-1 focus:ring-purple-500"
            >
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="-1">Todas ({totalItems})</option>
            </select>
            <span className="text-gray-400">|</span>
            <span className="tabular-nums">
              Exibindo {totalItems > 0 ? (currentPage - 1) * effectivePageSize + 1 : 0} -{' '}
              {Math.min(currentPage * effectivePageSize, totalItems)} de {totalItems} materiais
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none font-medium transition-colors"
            >
              <ChevronLeft size={14} />
              <span>Anterior</span>
            </button>
            <span className="px-2 font-semibold text-gray-800 tabular-nums">
              {currentPage} de {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none font-medium transition-colors"
            >
              <span>Próxima</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
      </>
      )}

      {/* Modal de Cadastro / Edição */}
      <MaterialFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        materialToEdit={materialToEdit}
      />

      {/* Modal de Prévia de Importação Excel */}
      <ImportPreviewModal
        isOpen={importPreviewOpen}
        onClose={() => setImportPreviewOpen(false)}
        title="Prévia da Importação da Planilha Excel"
        subtitle="Confira os materiais identificados antes de cadastrá-los no sistema"
        items={previewItems}
        onConfirm={handleConfirmImport}
        isSubmitting={isImporting}
      />

      {/* Confirmação de Exclusão / Inativação */}
      <ConfirmDialog
        isOpen={!!materialToDelete}
        title="Inativar ou Excluir Material"
        message={`Deseja realmente remover o material "${materialToDelete?.name}" (${materialToDelete?.code})? Se ele possuir histórico de movimentações, será inativado preservando todos os lançamentos passados.`}
        confirmLabel="Sim, Confirmar"
        cancelLabel="Cancelar"
        onConfirm={() => {
          if (materialToDelete) {
            inactivateMaterial(materialToDelete.id);
            setMaterialToDelete(null);
          }
        }}
        onCancel={() => setMaterialToDelete(null)}
      />
    </div>
  );
};
