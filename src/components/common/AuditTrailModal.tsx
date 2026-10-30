import React, { useState, useMemo } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { AuditEntry } from '../../types';
import { formatDateTime } from '../../lib/formatters';
import { Modal } from './Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon } from './Icon';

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
      title="TRILHA DE AUDITORIA DO ALMOXARIFADO"
      subtitle="REGISTRO CRONOLÓGICO E IMUTÁVEL DE AÇÕES DE ESTOQUE E COMPRAS"
      maxWidth="4xl"
    >
      <div className="space-y-4 font-mono text-xs">
        {/* Barra de Filtros e Ações */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-almox-papel border border-almox-tinta">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-almox-aco pointer-events-none">
                <Icon name="search" size={14} />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar descrição, responsável..."
                className="w-full h-8 pl-8 pr-3 text-xs bg-almox-papel-2 border border-almox-linha text-almox-tinta focus:border-almox-tinta focus:outline-none"
              />
            </div>

            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value as 'TODAS' | AuditEntry['entity'])}
              className="h-8 px-2.5 bg-almox-papel-2 border border-almox-linha text-xs font-bold text-almox-tinta focus:border-almox-tinta focus:outline-none uppercase"
            >
              <option value="TODAS">Todas as Entidades</option>
              <option value="MATERIAL">Materiais</option>
              <option value="MOVIMENTACAO">Movimentações</option>
              <option value="SOLICITACAO">Solicitações de Compra</option>
              <option value="SISTEMA">Sistema</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              icon="print"
            >
              IMPRIMIR
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setClearConfirmOpen(true)}
              icon="trash"
              className="text-almox-status-critico hover:bg-red-50"
            >
              LIMPAR LOG
            </Button>
          </div>
        </div>

        {/* Tabela de Logs */}
        <div className="border border-almox-tinta bg-almox-papel-2 overflow-hidden max-h-[55vh] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse font-mono">
            <thead className="bg-almox-papel sticky top-0 border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2 px-3">DATA / HORA</th>
                <th className="py-2 px-2.5 text-center">AÇÃO</th>
                <th className="py-2 px-3">ENTIDADE</th>
                <th className="py-2 px-3 font-sans font-semibold">DESCRIÇÃO</th>
                <th className="py-2 px-3 font-sans font-semibold">RESPONSÁVEL</th>
                <th className="py-2 px-3 font-sans font-semibold">DETALHES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-almox-linha">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-almox-aco font-sans">
                    Nenhum registro de auditoria encontrado.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-almox-papel transition-colors">
                    <td className="py-2 px-3 text-almox-aco whitespace-nowrap text-[11px] tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-2 px-2.5 text-center">
                      <Badge variant={getActionBadgeVariant(log.action)} size="xs">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 font-bold text-almox-tinta text-[10px] uppercase">
                      {log.entity}
                    </td>
                    <td className="py-2 px-3 text-almox-tinta font-sans text-xs">
                      {log.description}
                    </td>
                    <td className="py-2 px-3 text-almox-aco font-sans text-xs">
                      {log.responsible}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-almox-aco font-mono truncate max-w-xs" title={log.details}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {clearConfirmOpen && (
        <ConfirmDialog
          isOpen={clearConfirmOpen}
          title="Limpar Trilha de Auditoria"
          message="Tem certeza que deseja apagar os registros cronológicos de auditoria? Esta ação não pode ser desfeita."
          confirmLabel="Limpar Trilha"
          isDestructive={true}
          onConfirm={() => {
            clearAuditLogs();
            setClearConfirmOpen(false);
          }}
          onCancel={() => setClearConfirmOpen(false)}
        />
      )}
    </Modal>
  );
};
