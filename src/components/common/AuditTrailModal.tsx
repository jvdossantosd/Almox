import React, { useState, useMemo } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { AuditEntry } from '../../types';
import { formatDateTime } from '../../lib/formatters';
import { Modal } from './Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from './ConfirmDialog';
import {
  Search,
  Printer,
  Trash2,
  Filter,
} from 'lucide-react';

interface AuditTrailModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuditTrailModal: React.FC<AuditTrailModalProps> = ({ isOpen, onClose }) => {
  const auditLogs = useInventoryStore((state) => state.auditLogs || []);
  const clearAuditLogs = useInventoryStore((state) => state.clearAuditLogs);

  const [searchTerm, setSearchTerm] = useState('');
  const [entityFilter, setEntityFilter] = useState<'TODAS' | AuditEntry['entity']>('TODAS');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const q = searchTerm.toLowerCase();
      const matchSearch =
        log.description.toLowerCase().includes(q) ||
        log.responsible.toLowerCase().includes(q) ||
        (log.details && log.details.toLowerCase().includes(q)) ||
        log.action.toLowerCase().includes(q);

      const matchEntity = entityFilter === 'TODAS' || log.entity === entityFilter;
      return matchSearch && matchEntity;
    });
  }, [auditLogs, searchTerm, entityFilter]);

  const getActionBadgeVariant = (action: AuditEntry['action']): 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral' => {
    switch (action) {
      case 'CADASTRO':
      case 'ENTRADA':
        return 'success';
      case 'SAIDA':
        return 'warning';
      case 'EXCLUSAO':
        return 'danger';
      case 'AJUSTE':
        return 'purple';
      case 'STATUS_SC':
        return 'info';
      default:
        return 'neutral';
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Trilha de Auditoria do Sistema"
      subtitle="Registro cronológico e imutável de todas as ações de estoque e compras"
      maxWidth="4xl"
    >
      <div className="space-y-4">
        {/* Barra de Filtros e Ações */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por descrição, responsável ou ação..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs text-gray-600">
              <Filter size={14} />
              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value as 'TODAS' | AuditEntry['entity'])}
                className="py-1.5 px-2.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none"
              >
                <option value="TODAS">Todas as Entidades</option>
                <option value="MATERIAL">Materiais</option>
                <option value="MOVIMENTACAO">Movimentações</option>
                <option value="SOLICITACAO">Solicitações de Compra</option>
                <option value="SISTEMA">Sistema</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              icon={Printer}
            >
              Imprimir
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setClearConfirmOpen(true)}
              icon={Trash2}
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              Limpar Log
            </Button>
          </div>
        </div>

        {/* Tabela de Logs */}
        <div className="border border-gray-200 rounded-xl overflow-hidden max-h-[55vh] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-gray-100/80 sticky top-0 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Data e Hora</th>
                <th className="py-2.5 px-3 text-center">Ação</th>
                <th className="py-2.5 px-3">Entidade</th>
                <th className="py-2.5 px-3">Descrição</th>
                <th className="py-2.5 px-3">Responsável</th>
                <th className="py-2.5 px-3">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    Nenhum registro de auditoria encontrado.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-purple-50/20 transition-colors">
                    <td className="py-2 px-3 text-gray-500 whitespace-nowrap font-mono">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <Badge variant={getActionBadgeVariant(log.action)} size="sm">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 font-semibold text-gray-700">
                      {log.entity}
                    </td>
                    <td className="py-2 px-3 text-gray-900 font-medium">
                      {log.description}
                    </td>
                    <td className="py-2 px-3 text-purple-900 font-semibold whitespace-nowrap">
                      {log.responsible}
                    </td>
                    <td className="py-2 px-3 text-gray-500 text-[11px] max-w-xs truncate" title={log.details}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
          <span>
            Total de registros: <strong>{filteredLogs.length}</strong> de {auditLogs.length}
          </span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={clearConfirmOpen}
        title="Limpar Trilha de Auditoria"
        message="Deseja realmente esvaziar todos os registros históricos de auditoria? Esta ação não pode ser desfeita."
        confirmLabel="Sim, Limpar Log"
        isDestructive={true}
        onConfirm={() => {
          clearAuditLogs();
          setClearConfirmOpen(false);
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </Modal>
  );
};
