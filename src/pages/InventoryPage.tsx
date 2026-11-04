import React, { useState, useMemo, useRef } from 'react';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { Material, StockStatus, UnitType } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { MaterialFormModal } from '../components/inventory/MaterialFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ImportPreviewModal, MaterialImportRow } from '../components/common/ImportPreviewModal';
import { PhysicalInventoryView } from '../components/inventory/PhysicalInventoryView';
import { useLayoutContext } from '../components/layout/Layout';
import { exportStockToExcel, parseMaterialsExcel } from '../lib/excel';
import { formatNumber, parseLocaleNumber } from '../lib/formatters';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/common/Icon';
import { Gauge } from '../components/ui/Gauge';
import { Tabs } from '../components/ui/Tabs';

type SortField = 'code' | 'name' | 'category' | 'currentStock' | 'minStock' | 'status';
type SortOrder = 'asc' | 'desc';

export const InventoryPage: React.FC = () => {
  const { openQuickMovement } = useLayoutContext();
  const materials = useInventoryStore((state) => state.materials);
  const inactivateMaterial = useInventoryStore((state) => state.inactivateMaterial);
  const updateMinStock = useInventoryStore((state) => state.updateMinStock);
  const addMaterial = useInventoryStore((state) => state.addMaterial);
  const showToast = useInventoryStore((state) => state.showToast);

  // Aba ativa: 'sheet' (Livro-Razão) ou 'count' (Inventário Físico)
  const [activeTab, setActiveTab] = useState<'sheet' | 'count'>('sheet');

  // Alternância de densidade da tabela (Confortável vs Compacta)
  const [density, setDensity] = useState<'confortavel' | 'compacta'>('confortavel');

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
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
      endDate: endDateStr ? new Date(`${endDateStr}T23:59:59.999`) : undefined,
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
        mat.category.toLowerCase().includes(searchLower) ||
        (mat.location && mat.location.toLowerCase().includes(searchLower)) ||
        (mat.defaultSupplier && mat.defaultSupplier.toLowerCase().includes(searchLower));

      const matchCategory = categoryFilter === 'TODAS' || mat.category === categoryFilter;
      const matchStatus = statusFilter === 'TODOS' || item.status === statusFilter;

      return matchSearch && matchCategory && matchStatus;
    });
  }, [computedMaterials, searchTerm, categoryFilter, statusFilter]);

  // Ordenação
  const sortedMaterials = useMemo(() => {
    return [...filteredMaterials].sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      switch (sortField) {
        case 'code':
          valA = a.material.code;
          valB = b.material.code;
          break;
        case 'name':
          valA = a.material.name;
          valB = b.material.name;
          break;
        case 'category':
          valA = a.material.category;
          valB = b.material.category;
          break;
        case 'currentStock':
          valA = a.currentStock;
          valB = b.currentStock;
          break;
        case 'minStock':
          valA = a.material.minStock;
          valB = b.material.minStock;
          break;
        case 'status':
          valA = a.status;
          valB = b.status;
          break;
      }

      if (typeof valA === 'string' && typeof valB === 'string') {
        const cmp = valA.localeCompare(valB);
        return sortOrder === 'asc' ? cmp : -cmp;
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredMaterials, sortField, sortOrder]);

  // Paginação
  const totalItems = sortedMaterials.length;
  const effectivePageSize = pageSize === -1 ? totalItems : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / (effectivePageSize || 1)));

  const paginatedMaterials = useMemo(() => {
    if (pageSize === -1) return sortedMaterials;
    const start = (currentPage - 1) * effectivePageSize;
    return sortedMaterials.slice(start, start + effectivePageSize);
  }, [sortedMaterials, currentPage, effectivePageSize, pageSize]);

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
    setEditingMinValue(String(currentMin));
  };

  const handleCancelMin = () => {
    setEditingMinId(null);
    setEditingMinValue('');
  };

  const handleSaveMin = (id: string) => {
    const parsed = parseLocaleNumber(editingMinValue, -1);
    if (parsed < 0) {
      showToast('Estoque mínimo inválido. Digite um número maior ou igual a zero.', 'error');
      return;
    }
    updateMinStock(id, parsed);
    setEditingMinId(null);
  };

  // Importação Excel com Prévia
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsedRows = await parseMaterialsExcel(file);
      if (parsedRows.length === 0) {
        showToast('Nenhum registro válido identificado na planilha.', 'error');
        return;
      }

      const existingCodes = new Set(materials.map((m) => m.code.toLowerCase()));
      const items: MaterialImportRow[] = parsedRows.map((p) => {
        const isDuplicate = p.code ? existingCodes.has(p.code.toLowerCase()) : false;
        return {
          code: p.code || 'SEM-COD',
          name: p.name || 'Sem Nome',
          category: p.category || 'Geral',
          unit: p.unit || 'un',
          minStock: p.minStock || 0,
          initialStock: p.initialStock || 0,
          location: p.location,
          defaultSupplier: p.defaultSupplier,
          unitCost: p.unitCost || 0,
          status: isDuplicate ? 'DUPLICADO' : 'NOVO',
        };
      });

      setPreviewItems(items);
      setImportPreviewOpen(true);
    } catch {
      showToast('Erro ao processar arquivo Excel. Verifique o formato.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = (selectedRows: MaterialImportRow[]) => {
    setIsImporting(true);
    try {
      let importedCount = 0;
      selectedRows.forEach((row) => {
        addMaterial({
          code: row.code,
          name: row.name,
          category: row.category || 'Geral',
          unit: (row.unit as UnitType) || 'un',
          initialStock: row.initialStock ?? 0,
          minStock: row.minStock ?? 0,
          location: row.location || '',
          defaultSupplier: row.defaultSupplier || '',
          unitCost: row.unitCost ?? 0,
        });
        importedCount++;
      });

      showToast(`${importedCount} materiais importados com sucesso!`, 'success');
      setImportPreviewOpen(false);
    } finally {
      setIsImporting(false);
    }
  };

  const belowMinCount = computedMaterials.filter((m) => m.needsReplenishment).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Cabeçalho Cartaz da Página */}
      <PageHeader
        title="LIVRO-RAZÃO DE ESTOQUE"
        contextLine={`${filteredMaterials.length} materiais listados · ${belowMinCount} pedem reposição`}
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx, .xls"
              className="hidden"
            />
            <Button
              variant="outline"
              size="sm"
              icon="upload"
              onClick={() => fileInputRef.current?.click()}
            >
              Importar
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon="excel"
              onClick={() => exportStockToExcel(computedMaterials)}
            >
              Exportar
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon="print"
              onClick={() => window.print()}
            >
              Imprimir
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon="plus"
              onClick={() => {
                setMaterialToEdit(null);
                setIsModalOpen(true);
              }}
            >
              Novo Material
            </Button>
          </div>
        }
      />

      {/* Navegação em Abas: Livro-Razão Geral vs Inventário Físico */}
      <Tabs
        tabs={[
          { id: 'sheet', label: 'PLANILHA GERAL (LIVRO-RAZÃO)', count: filteredMaterials.length, icon: 'table' },
          { id: 'count', label: 'INVENTÁRIO FÍSICO / CONTAGEM', icon: 'tray' },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'sheet' | 'count')}
      />

      {activeTab === 'count' ? (
        <PhysicalInventoryView
          computedMaterials={computedMaterials}
          onFinish={() => setActiveTab('sheet')}
        />
      ) : (
        <>
          {/* BARRA DE FILTROS E CONTROLE DE DENSIDADE */}
          <div className="bg-almox-papel-2 border-2 border-almox-tinta rounded-almox p-4 shadow-hard-sm space-y-3 select-none print:hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Campo de Busca Rápida */}
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Buscar material por nome, código, categoria, localização..."
                  className="w-full pl-9 pr-8 py-2 bg-almox-papel border border-almox-linha hover:border-almox-tinta rounded-almox text-xs sm:text-sm font-mono text-almox-tinta focus:outline-none focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta"
                />
                <Icon name="search" size="xs" className="absolute left-3 top-3 text-almox-aco pointer-events-none" />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-2.5 text-almox-aco hover:text-almox-tinta"
                  >
                    <Icon name="close" size="xs" />
                  </button>
                )}
              </div>

              {/* Filtros em Linha: Categoria, Status, Período e Densidade */}
              <div className="flex items-center flex-wrap gap-2 text-xs">
                {/* Categoria */}
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="py-1.5 px-2.5 bg-almox-papel border border-almox-linha hover:border-almox-tinta rounded-almox font-condensed uppercase font-bold text-almox-tinta focus:ring-2 focus:ring-almox-sinal"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'TODAS' ? 'TODAS AS CATEGORIAS' : cat}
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
                  className="py-1.5 px-2.5 bg-almox-papel border border-almox-linha hover:border-almox-tinta rounded-almox font-condensed uppercase font-bold text-almox-tinta focus:ring-2 focus:ring-almox-sinal"
                >
                  <option value="TODOS">TODOS OS STATUS</option>
                  <option value="Zerado">ZERADO</option>
                  <option value="Crítico">CRÍTICO</option>
                  <option value="Baixo">BAIXO</option>
                  <option value="OK">OK</option>
                </select>

                {/* Período de movimentação */}
                <div className="flex items-center gap-1.5 bg-almox-papel px-2 py-1 rounded-almox border border-almox-linha text-xs font-mono">
                  <Icon name="calendar" size="xs" className="text-almox-aco" />
                  <input
                    type="date"
                    value={startDateStr}
                    onChange={(e) => setStartDateStr(e.target.value)}
                    className="bg-transparent text-[11px] text-almox-tinta focus:outline-none"
                    title="Data inicial"
                  />
                  <span className="text-almox-aco">→</span>
                  <input
                    type="date"
                    value={endDateStr}
                    onChange={(e) => setEndDateStr(e.target.value)}
                    className="bg-transparent text-[11px] text-almox-tinta focus:outline-none"
                    title="Data final"
                  />
                  {(startDateStr || endDateStr) && (
                    <button
                      onClick={() => {
                        setStartDateStr('');
                        setEndDateStr('');
                      }}
                      className="text-almox-aco hover:text-almox-tinta"
                      title="Limpar período"
                    >
                      <Icon name="close" size="xs" />
                    </button>
                  )}
                </div>

                {/* Alternador de Densidade (Confortável vs Compacta) */}
                <div className="inline-flex border border-almox-tinta rounded-almox-sm p-0.5 bg-almox-papel font-mono text-[11px]">
                  <button
                    onClick={() => setDensity('confortavel')}
                    className={`px-2 py-0.5 font-bold uppercase rounded-[2px] transition-colors ${
                      density === 'confortavel'
                        ? 'bg-almox-tinta text-almox-papel'
                        : 'text-almox-aco hover:text-almox-tinta'
                    }`}
                    title="Exibição Confortável com medidor e detalhes"
                  >
                    Conforto
                  </button>
                  <button
                    onClick={() => setDensity('compacta')}
                    className={`px-2 py-0.5 font-bold uppercase rounded-[2px] transition-colors ${
                      density === 'compacta'
                        ? 'bg-almox-tinta text-almox-papel'
                        : 'text-almox-aco hover:text-almox-tinta'
                    }`}
                    title="Exibição Compacta em alta densidade"
                  >
                    Compacta
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* TABELA LIVRO-RAZÃO */}
          <div className="border-2 border-almox-tinta rounded-almox bg-almox-papel-2 shadow-hard overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm font-sans">
                {/* Cabeçalho Fixo em Tinta */}
                <thead>
                  <tr className="bg-almox-tinta text-almox-papel border-b-2 border-almox-tinta font-condensed font-bold uppercase tracking-wider text-xs select-none">
                    <th
                      onClick={() => handleSort('code')}
                      className="py-3 px-3 cursor-pointer hover:bg-almox-papel-3/20 transition-colors w-24"
                    >
                      <div className="flex items-center gap-1">
                        <span>Código</span>
                        <Icon name="sort" size="xs" className="opacity-70" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('name')}
                      className="py-3 px-3 cursor-pointer hover:bg-almox-papel-3/20 transition-colors min-w-[200px]"
                    >
                      <div className="flex items-center gap-1">
                        <span>Material</span>
                        <Icon name="sort" size="xs" className="opacity-70" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('category')}
                      className="py-3 px-3 cursor-pointer hover:bg-almox-papel-3/20 transition-colors"
                    >
                      <div className="flex items-center gap-1">
                        <span>Categoria</span>
                        <Icon name="sort" size="xs" className="opacity-70" />
                      </div>
                    </th>
                    <th className="py-3 px-2 text-center w-12">Un.</th>
                    <th className="py-3 px-3 text-right w-24">
                      Entradas {periodFilter ? '(P)' : ''}
                    </th>
                    <th className="py-3 px-3 text-right w-24">
                      Saídas {periodFilter ? '(P)' : ''}
                    </th>
                    <th
                      onClick={() => handleSort('currentStock')}
                      className="py-3 px-4 text-right cursor-pointer bg-almox-sinal/20 text-almox-tinta border-x border-almox-tinta/20 min-w-[130px]"
                      title="Saldo acumulado em tempo real"
                    >
                      <div className="flex items-center justify-end gap-1 font-bold">
                        <span>Saldo</span>
                        <Icon name="sort" size="xs" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('minStock')}
                      className="py-3 px-3 text-right cursor-pointer hover:bg-almox-papel-3/20 transition-colors w-28"
                      title="Duplo clique para editar o mínimo"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Mínimo</span>
                        <Icon name="sort" size="xs" className="opacity-70" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('status')}
                      className="py-3 px-3 text-center cursor-pointer hover:bg-almox-papel-3/20 transition-colors w-28"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>Status</span>
                        <Icon name="sort" size="xs" className="opacity-70" />
                      </div>
                    </th>
                    <th className="py-3 px-3 text-center print:hidden w-36">Ações Rápidas</th>
                  </tr>
                </thead>

                {/* Linhas do Livro-Razão com barra de status de 4px na borda esquerda */}
                <tbody className="divide-y divide-almox-linha">
                  {paginatedMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-almox-aco font-mono text-sm">
                        Nenhum material encontrado com os filtros atuais.
                      </td>
                    </tr>
                  ) : (
                    paginatedMaterials.map((item, index) => {
                      const mat = item.material;
                      const isEditingMin = editingMinId === mat.id;

                      // Barra lateral de 4px de status
                      const statusBarClass =
                        item.status === 'Zerado'
                          ? 'border-l-4 border-l-almox-tinta hazard-stripes'
                          : item.status === 'Crítico'
                          ? 'border-l-4 border-l-almox-critico'
                          : item.status === 'Baixo'
                          ? 'border-l-4 border-l-almox-baixo'
                          : 'border-l-4 border-l-almox-ok';

                      const rowPad = density === 'compacta' ? 'py-1.5' : 'py-3';

                      return (
                        <tr
                          key={mat.id}
                          className={`transition-colors ${statusBarClass} ${
                            index % 2 === 0 ? 'bg-almox-papel-2' : 'bg-almox-papel/40'
                          } hover:bg-almox-papel-3/70`}
                        >
                          {/* Código em Mono */}
                          <td className={`${rowPad} px-3 font-mono font-bold text-xs text-almox-tinta`}>
                            {mat.code}
                          </td>

                          {/* Nome do Material e Localização */}
                          <td className={`${rowPad} px-3`}>
                            <div className="font-condensed font-bold uppercase text-sm sm:text-base text-almox-tinta leading-tight">
                              {mat.name}
                            </div>
                            {mat.location && density === 'confortavel' && (
                              <div className="font-mono text-[10px] text-almox-aco mt-0.5">
                                LOC: {mat.location}
                              </div>
                            )}
                          </td>

                          {/* Categoria */}
                          <td className={`${rowPad} px-3 font-mono text-xs text-almox-aco uppercase truncate max-w-[120px]`}>
                            {mat.category}
                          </td>

                          {/* Unidade */}
                          <td className={`${rowPad} px-2 text-center font-mono text-xs text-almox-aco uppercase font-medium`}>
                            {mat.unit}
                          </td>

                          {/* Entradas */}
                          <td className={`${rowPad} px-3 text-right font-mono font-semibold text-xs text-almox-ok tabular-nums`}>
                            +{formatNumber(item.totalIn)}
                          </td>

                          {/* Saídas */}
                          <td className={`${rowPad} px-3 text-right font-mono font-semibold text-xs text-almox-saida tabular-nums`}>
                            -{formatNumber(item.totalOut)}
                          </td>

                          {/* Saldo com Microgauge integrado */}
                          <td className={`${rowPad} px-4 text-right bg-almox-sinal/10 border-x border-almox-linha`}>
                            <div className="flex flex-col items-end">
                              <span
                                className={`font-mono font-black text-sm sm:text-base tabular-nums leading-none ${
                                  item.status === 'Zerado'
                                    ? 'text-almox-tinta'
                                    : item.status === 'Crítico'
                                    ? 'text-almox-critico'
                                    : item.status === 'Baixo'
                                    ? 'text-almox-baixo'
                                    : 'text-almox-tinta'
                                }`}
                              >
                                {formatNumber(item.currentStock)}
                              </span>

                              {density === 'confortavel' && (
                                <div className="mt-1">
                                  <Gauge
                                    compact
                                    currentStock={item.currentStock}
                                    minStock={mat.minStock}
                                    status={item.status}
                                  />
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Estoque Mínimo com Sublinhado Tracejado (Duplo clique para editar) */}
                          <td
                            onDoubleClick={() => handleStartEditMin(mat.id, mat.minStock)}
                            className={`${rowPad} px-3 text-right font-mono text-xs text-almox-tinta cursor-pointer tabular-nums`}
                            title="Dê duplo clique para editar o mínimo"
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
                                  className="w-16 px-1.5 py-0.5 text-right text-xs border-2 border-almox-tinta rounded-almox-sm bg-almox-papel-2 font-mono font-bold text-almox-tinta focus:outline-none"
                                />
                                <button
                                  onClick={() => handleSaveMin(mat.id)}
                                  className="p-1 bg-almox-ok text-white rounded-almox-sm"
                                  title="Salvar"
                                >
                                  <Icon name="check" size="xs" />
                                </button>
                                <button
                                  onClick={handleCancelMin}
                                  className="p-1 bg-almox-papel-3 text-almox-aco rounded-almox-sm"
                                  title="Cancelar"
                                >
                                  <Icon name="close" size="xs" />
                                </button>
                              </div>
                            ) : (
                              <span className="border-b-2 border-dashed border-almox-aco hover:border-almox-tinta font-bold pb-0.5">
                                {formatNumber(mat.minStock)}
                              </span>
                            )}
                          </td>

                          {/* Status Badge */}
                          <td className={`${rowPad} px-3 text-center`}>
                            <StatusBadge status={item.status} size="sm" />
                          </td>

                          {/* Ações Rápidas */}
                          <td className={`${rowPad} px-3 text-center print:hidden`}>
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => openQuickMovement('IN', mat.id)}
                                className="p-1.5 rounded-almox-sm bg-almox-ok/10 text-almox-ok border border-almox-ok/30 hover:bg-almox-ok hover:text-white transition-colors"
                                title="Entrada Rápida"
                              >
                                <Icon name="arrow-down" size="xs" />
                              </button>
                              <button
                                onClick={() => openQuickMovement('OUT', mat.id)}
                                className="p-1.5 rounded-almox-sm bg-almox-saida/10 text-almox-saida border border-almox-saida/30 hover:bg-almox-saida hover:text-white transition-colors"
                                title="Saída Rápida"
                              >
                                <Icon name="arrow-up" size="xs" />
                              </button>
                              <button
                                onClick={() => {
                                  setMaterialToEdit(mat);
                                  setIsModalOpen(true);
                                }}
                                className="p-1.5 rounded-almox-sm bg-almox-papel-3 text-almox-tinta border border-almox-linha hover:border-almox-tinta transition-colors"
                                title="Editar Cadastro"
                              >
                                <Icon name="edit" size="xs" />
                              </button>
                              <button
                                onClick={() => setMaterialToDelete(mat)}
                                className="p-1.5 rounded-almox-sm bg-almox-critico/10 text-almox-critico border border-almox-critico/30 hover:bg-almox-critico hover:text-white transition-colors"
                                title="Inativar/Excluir"
                              >
                                <Icon name="trash" size="xs" />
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
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-almox-papel-3 border-t-2 border-almox-tinta text-xs font-mono text-almox-aco select-none print:hidden">
              <div className="flex items-center gap-2">
                <span>Linhas:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="py-1 px-2 border border-almox-linha rounded-almox-sm bg-almox-papel-2 text-almox-tinta font-bold text-xs"
                >
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="-1">Todas ({totalItems})</option>
                </select>
                <span>·</span>
                <span className="tabular-nums">
                  Exibindo {totalItems > 0 ? (currentPage - 1) * effectivePageSize + 1 : 0} -{' '}
                  {Math.min(currentPage * effectivePageSize, totalItems)} de {totalItems} materiais
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  Anterior
                </Button>
                <span className="px-2 font-bold text-almox-tinta tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                >
                  Próxima
                </Button>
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
        title="CONFERÊNCIA DE PLANILHA EXCEL"
        subtitle="Valide as colunas e integridade antes de incorporar ao almoxarifado"
        items={previewItems}
        onConfirm={handleConfirmImport}
        isSubmitting={isImporting}
      />

      {/* Confirmação de Exclusão / Inativação */}
      <ConfirmDialog
        isOpen={!!materialToDelete}
        title="INATIVAR MATERIAL"
        message={`Deseja realmente remover o material "${materialToDelete?.name}" (${materialToDelete?.code})? Se ele possuir histórico contábil, será inativado preservando todas as movimentações passadas.`}
        confirmLabel="Sim, Inativar"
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
