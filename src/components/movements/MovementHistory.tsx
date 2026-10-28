import React, { useState, useMemo } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { Movement } from '../../types';
import { formatDateTime, formatNumber } from '../../lib/formatters';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Icon } from '../common/Icon';
import { Badge } from '../ui/Badge';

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
      {/* Barra de Filtros Técnica */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Busca com ícone */}
        <div className="relative flex-1 min-w-[220px]">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-almox-aco pointer-events-none">
            <Icon name="magnifyingGlass" size={15} />
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Buscar por doc, fornecedor, destino ou item..."
            className="w-full h-9 pl-9 pr-8 text-xs bg-almox-papel border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
          />
          {searchTerm && (
            <button
              onClick={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-almox-aco hover:text-almox-tinta"
            >
              <Icon name="x" size={13} />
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
            className="h-9 px-2.5 bg-almox-papel border border-almox-linha text-xs font-mono text-almox-tinta focus:border-almox-tinta focus:outline-none max-w-[190px] truncate"
          >
            <option value="TODOS">Todos Materiais</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.code}] {m.name}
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
            className="h-9 px-2.5 bg-almox-papel border border-almox-linha text-xs uppercase font-display font-semibold text-almox-tinta focus:border-almox-tinta focus:outline-none"
          >
            <option value="TODOS">Todos os Tipos</option>
            <option value="IN">Entradas</option>
            <option value="OUT">Saídas</option>
            <option value="ADJUST">Ajustes</option>
          </select>

          {/* Período */}
          <div className="flex items-center gap-1.5 bg-almox-papel px-2.5 h-9 border border-almox-linha font-mono text-xs">
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => {
                setStartDateStr(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-xs text-almox-tinta focus:outline-none"
            />
            <span className="text-almox-aco text-[11px]">ATÉ</span>
            <input
              type="date"
              value={endDateStr}
              onChange={(e) => {
                setEndDateStr(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-xs text-almox-tinta focus:outline-none"
            />
            {(startDateStr || endDateStr) && (
              <button
                onClick={() => {
                  setStartDateStr('');
                  setEndDateStr('');
                  setCurrentPage(1);
                }}
                className="text-almox-aco hover:text-almox-tinta"
                title="Limpar período"
              >
                <Icon name="x" size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabela de Movimentações em Livro de Registro */}
      <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-almox-papel border-b-2 border-almox-tinta font-mono text-[11px] font-bold text-almox-tinta uppercase">
                <th className="py-2.5 px-3 whitespace-nowrap">DATA / HORA</th>
                <th className="py-2.5 px-2.5 text-center">TIPO</th>
                <th className="py-2.5 px-3">DOCUMENTO</th>
                <th className="py-2.5 px-4 min-w-[190px] font-sans font-semibold">MATERIAL</th>
                <th className="py-2.5 px-3 text-right">QUANTIDADE</th>
                <th className="py-2.5 px-4 font-sans font-semibold">CONTRAPARTE</th>
                <th className="py-2.5 px-3 font-sans font-semibold">RESPONSÁVEL</th>
                <th className="py-2.5 px-4 font-sans font-semibold">OBSERVAÇÕES</th>
                <th className="py-2.5 px-2.5 text-center">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-almox-linha font-mono">
              {paginatedMovements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-almox-aco font-sans">
                    Nenhuma movimentação encontrada com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedMovements.map((m) => {
                  const mat = materialsMap.get(m.materialId);

                  return (
                    <tr key={m.id} className="hover:bg-almox-papel transition-colors">
                      {/* Data / Hora */}
                      <td className="py-2.5 px-3 whitespace-nowrap text-almox-aco text-[11px] tabular-nums">
                        {formatDateTime(m.date)}
                      </td>

                      {/* Tipo com badge industrial */}
                      <td className="py-2.5 px-2.5 text-center">
                        {m.isAdjustment ? (
                          <Badge variant="neutral" size="sm">
                            AJUSTE
                          </Badge>
                        ) : m.type === 'IN' ? (
                          <Badge variant="success" size="sm">
                            + ENTRADA
                          </Badge>
                        ) : (
                          <Badge variant="saida" size="sm">
                            - SAÍDA
                          </Badge>
                        )}
                      </td>

                      {/* Documento */}
                      <td className="py-2.5 px-3 font-bold text-almox-tinta">
                        {m.document}
                      </td>

                      {/* Material */}
                      <td className="py-2.5 px-4 font-sans">
                        <span className="font-semibold text-almox-tinta block">{mat?.name || 'Item Excluído'}</span>
                        <span className="text-[11px] font-mono text-almox-aco">[{mat?.code}]</span>
                      </td>

                      {/* Quantidade */}
                      <td className="py-2.5 px-3 text-right font-bold text-sm tabular-nums">
                        <span
                          className={
                            m.type === 'IN' ? 'text-almox-status-ok' : 'text-almox-saida'
                          }
                        >
                          {m.type === 'IN' ? '+' : '-'}
                          {formatNumber(m.quantity)} {mat?.unit || 'un'}
                        </span>
                      </td>

                      {/* Contraparte */}
                      <td className="py-2.5 px-4 font-sans text-almox-tinta">{m.counterparty}</td>

                      {/* Responsável */}
                      <td className="py-2.5 px-3 font-sans text-almox-aco">{m.responsible}</td>

                      {/* Observações */}
                      <td className="py-2.5 px-4 font-sans text-xs text-almox-aco max-w-xs truncate" title={m.notes}>
                        {m.notes || '-'}
                      </td>

                      {/* Excluir */}
                      <td className="py-2.5 px-2.5 text-center">
                        <button
                          onClick={() => setMovementToDelete(m)}
                          className="p-1.5 border border-transparent hover:border-almox-status-critico text-almox-aco hover:text-almox-status-critico bg-transparent transition-colors"
                          title="Excluir movimentação e recalcular saldos"
                        >
                          <Icon name="trash" size={14} />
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
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-almox-papel border-t border-almox-tinta text-xs font-mono text-almox-aco">
          <div className="flex items-center gap-2">
            <span className="font-sans uppercase text-[11px] font-semibold">Linhas por página:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="h-7 px-2 border border-almox-linha bg-almox-papel-2 text-almox-tinta font-mono text-xs focus:outline-none"
            >
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="-1">Todas ({totalItems})</option>
            </select>
            <span className="text-almox-linha">|</span>
            <span className="tabular-nums">
              Exibindo {totalItems > 0 ? (currentPage - 1) * effectivePageSize + 1 : 0} -{' '}
              {Math.min(currentPage * effectivePageSize, totalItems)} de {totalItems} movimentações
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="h-7 px-2.5 border border-almox-linha bg-almox-papel-2 text-almox-tinta hover:border-almox-tinta disabled:opacity-40 disabled:pointer-events-none font-bold uppercase text-[10px] tracking-wider transition-colors"
            >
              Anterior
            </button>
            <span className="px-2 font-bold text-almox-tinta tabular-nums">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="h-7 px-2.5 border border-almox-linha bg-almox-papel-2 text-almox-tinta hover:border-almox-tinta disabled:opacity-40 disabled:pointer-events-none font-bold uppercase text-[10px] tracking-wider transition-colors"
            >
              Próxima
            </button>
          </div>
        </div>
      </div>

      {/* Confirmação de Exclusão */}
      {movementToDelete && (
        <ConfirmDialog
          isOpen={!!movementToDelete}
          title="Excluir Lançamento Contábil"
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
