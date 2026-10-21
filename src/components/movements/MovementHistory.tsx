import React, { useState, useMemo } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { Movement } from '../../types';
import { formatDateTime, formatNumber } from '../../lib/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Trash2,
  Search,
  Calendar,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const MovementHistory: React.FC = () => {
  const movements = useInventoryStore((state) => state.movements);
  const materials = useInventoryStore((state) => state.materials);
  const deleteMovement = useInventoryStore((state) => state.deleteMovement);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState('TODOS');
  const [typeFilter, setTypeFilter] = useState<'TODOS' | 'IN' | 'OUT' | 'ADJUST'>('TODOS');
  const [startDateStr, setStartDateStr] = useState('');
  const [endDateStr, setEndDateStr] = useState('');

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(50);

  const [movementToDelete, setMovementToDelete] = useState<Movement | null>(null);

  // Mapeamento rápido de materiais
  const materialsMap = useMemo(() => {
    return new Map(materials.map((m) => [m.id, m]));
  }, [materials]);

  // Filtragem
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const mat = materialsMap.get(m.materialId);

      // Busca texto
      const searchLower = searchTerm.toLowerCase();
      const matchSearch =
        m.document.toLowerCase().includes(searchLower) ||
        m.counterparty.toLowerCase().includes(searchLower) ||
        m.responsible.toLowerCase().includes(searchLower) ||
        (m.notes && m.notes.toLowerCase().includes(searchLower)) ||
        (mat && mat.name.toLowerCase().includes(searchLower)) ||
        (mat && mat.code.toLowerCase().includes(searchLower));

      // Filtro Material
      const matchMaterial =
        selectedMaterialId === 'TODOS' || m.materialId === selectedMaterialId;

      // Filtro Tipo
      let matchType = true;
      if (typeFilter === 'IN') matchType = m.type === 'IN' && !m.isAdjustment;
      else if (typeFilter === 'OUT') matchType = m.type === 'OUT' && !m.isAdjustment;
      else if (typeFilter === 'ADJUST') matchType = m.isAdjustment;

      // Filtro Período
      const mDate = new Date(m.date);
      if (startDateStr && mDate < new Date(`${startDateStr}T00:00:00`)) return false;
      if (endDateStr && mDate > new Date(`${endDateStr}T23:59:59`)) return false;

      return matchSearch && matchMaterial && matchType;
    });
  }, [movements, materialsMap, searchTerm, selectedMaterialId, typeFilter, startDateStr, endDateStr]);

  // Paginação
  const totalItems = filteredMovements.length;
  const effectivePageSize = pageSize > 0 ? pageSize : totalItems;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));

  const paginatedMovements = useMemo(() => {
    if (pageSize <= 0) return filteredMovements;
    const start = (currentPage - 1) * pageSize;
    return filteredMovements.slice(start, start + pageSize);
  }, [filteredMovements, currentPage, pageSize]);

  return (
    <div className="space-y-4">
      {/* Barra de Filtros */}
      <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Busca */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Buscar por documento, fornecedor, destino..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filtros Dropdown */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Material */}
          <select
            value={selectedMaterialId}
            onChange={(e) => {
              setSelectedMaterialId(e.target.value);
              setCurrentPage(1);
            }}
            className="py-1.5 px-2.5 bg-gray-50/70 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500 max-w-[200px] truncate"
          >
            <option value="TODOS">Todos Materiais</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} - {m.name}
              </option>
            ))}
          </select>

          {/* Tipo */}
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'TODOS' | 'IN' | 'OUT' | 'ADJUST');
              setCurrentPage(1);
            }}
            className="py-1.5 px-2.5 bg-gray-50/70 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="TODOS">Todos os Tipos</option>
            <option value="IN">Apenas Entradas</option>
            <option value="OUT">Apenas Saídas</option>
            <option value="ADJUST">Apenas Ajustes</option>
          </select>

          {/* Período */}
          <div className="flex items-center gap-1.5 bg-gray-50/70 px-2 py-1 rounded-xl border border-gray-200 text-xs">
            <Calendar size={13} className="text-gray-400" />
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => {
                setStartDateStr(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-xs text-gray-700 focus:outline-none"
            />
            <span className="text-gray-400">até</span>
            <input
              type="date"
              value={endDateStr}
              onChange={(e) => {
                setEndDateStr(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-xs text-gray-700 focus:outline-none"
            />
            {(startDateStr || endDateStr) && (
              <button
                onClick={() => {
                  setStartDateStr('');
                  setEndDateStr('');
                  setCurrentPage(1);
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

      {/* Tabela de Movimentações */}
      <div className="bg-white rounded-2xl shadow-sige border border-gray-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-gray-100/80 border-b border-gray-200 text-gray-700 uppercase tracking-wider text-[11px] font-semibold">
                <th className="py-3 px-4">Data / Hora</th>
                <th className="py-3 px-3 text-center">Tipo</th>
                <th className="py-3 px-3 font-mono">Documento</th>
                <th className="py-3 px-4 min-w-[180px]">Material</th>
                <th className="py-3 px-3 text-right">Quantidade</th>
                <th className="py-3 px-4">Contraparte (Fornecedor/Destino)</th>
                <th className="py-3 px-3">Responsável</th>
                <th className="py-3 px-4">Observações</th>
                <th className="py-3 px-3 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginatedMovements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-500">
                    Nenhuma movimentação encontrada com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedMovements.map((m) => {
                  const mat = materialsMap.get(m.materialId);

                  return (
                    <tr key={m.id} className="hover:bg-purple-50/20 transition-colors">
                      {/* Data / Hora */}
                      <td className="py-3 px-4 whitespace-nowrap text-gray-600 text-xs tabular-nums">
                        {formatDateTime(m.date)}
                      </td>

                      {/* Tipo com badge */}
                      <td className="py-3 px-3 text-center">
                        {m.isAdjustment ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                            <SlidersHorizontal size={11} />
                            <span>Ajuste</span>
                          </span>
                        ) : m.type === 'IN' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <ArrowDownLeft size={11} />
                            <span>Entrada</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                            <ArrowUpRight size={11} />
                            <span>Saída</span>
                          </span>
                        )}
                      </td>

                      {/* Documento */}
                      <td className="py-3 px-3 font-mono font-medium text-xs text-gray-800">
                        {m.document}
                      </td>

                      {/* Material */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-gray-900 block">{mat?.name || 'Item Excluído'}</span>
                        <span className="text-[11px] font-mono text-gray-400">{mat?.code}</span>
                      </td>

                      {/* Quantidade */}
                      <td className="py-3 px-3 text-right font-bold text-sm tabular-nums">
                        <span
                          className={
                            m.type === 'IN' ? 'text-emerald-700' : 'text-amber-700'
                          }
                        >
                          {m.type === 'IN' ? '+' : '-'}
                          {formatNumber(m.quantity)} {mat?.unit || 'un'}
                        </span>
                      </td>

                      {/* Contraparte */}
                      <td className="py-3 px-4 text-gray-700">{m.counterparty}</td>

                      {/* Responsável */}
                      <td className="py-3 px-3 text-gray-600">{m.responsible}</td>

                      {/* Observações */}
                      <td className="py-3 px-4 text-xs text-gray-500 max-w-xs truncate" title={m.notes}>
                        {m.notes || '-'}
                      </td>

                      {/* Excluir */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => setMovementToDelete(m)}
                          className="p-1 rounded-lg text-gray-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                          title="Excluir movimentação e recalcular saldos"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé da tabela com paginação */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-gray-50/70 border-t border-gray-200 text-xs text-gray-600">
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
              {Math.min(currentPage * effectivePageSize, totalItems)} de {totalItems} movimentações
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

      {/* Confirmação de Exclusão */}
      {movementToDelete && (
        <ConfirmDialog
          isOpen={!!movementToDelete}
          title="Excluir Movimentação"
          message={`Tem certeza que deseja excluir este lançamento de ${
            movementToDelete.type === 'IN' ? 'Entrada' : 'Saída'
          } de ${movementToDelete.quantity} unidades (Doc: ${
            movementToDelete.document
          })? O saldo será recalculado e a exclusão será bloqueada se deixar o saldo negativo.`}
          confirmLabel="Excluir Movimentação"
          onConfirm={() => {
            deleteMovement(movementToDelete.id);
            setMovementToDelete(null);
          }}
          onCancel={() => setMovementToDelete(null)}
        />
      )}
    </div>
  );
};
