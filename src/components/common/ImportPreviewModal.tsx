import React from 'react';
import { Modal } from './Modal';
import { formatNumber, formatCurrency } from '../../lib/formatters';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Icon } from './Icon';

export interface MaterialImportRow {
  code: string;
  name: string;
  category?: string;
  unit?: string;
  minStock?: number;
  initialStock?: number;
  location?: string;
  defaultSupplier?: string;
  unitCost?: number;
  isExisting?: boolean;
}

interface ImportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  items: MaterialImportRow[];
  onConfirm: (itemsToImport: MaterialImportRow[]) => void;
  isSubmitting?: boolean;
}

export const ImportPreviewModal: React.FC<ImportPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  items,
  onConfirm,
  isSubmitting = false,
}) => {
  const existingCount = items.filter((i) => i.isExisting).length;
  const newCount = items.length - existingCount;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle} maxWidth="4xl">
      <div className="space-y-4 font-mono text-xs">
        {/* Resumo de Validação Industrial */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-almox-papel border border-almox-tinta p-3 flex items-center gap-3">
            <span className="p-2 bg-almox-papel-3 border border-almox-linha text-almox-tinta">
              <Icon name="table" size={18} />
            </span>
            <div>
              <span className="text-[10px] text-almox-aco uppercase font-bold block">TOTAL IDENTIFICADO</span>
              <span className="text-sm font-bold text-almox-tinta tabular-nums">{items.length} ITENS</span>
            </div>
          </div>

          <div className="bg-almox-papel border border-almox-status-ok p-3 flex items-center gap-3">
            <span className="p-2 bg-almox-papel-3 border border-almox-status-ok text-almox-status-ok">
              <Icon name="check" size={18} />
            </span>
            <div>
              <span className="text-[10px] text-almox-status-ok uppercase font-bold block">NOVOS MATERIAIS</span>
              <span className="text-sm font-bold text-almox-status-ok tabular-nums">{newCount} A CADASTRAR</span>
            </div>
          </div>

          <div className="bg-almox-papel border border-almox-status-baixo p-3 flex items-center gap-3">
            <span className="p-2 bg-almox-papel-3 border border-almox-status-baixo text-almox-status-baixo">
              <Icon name="warning" size={18} />
            </span>
            <div>
              <span className="text-[10px] text-almox-status-baixo uppercase font-bold block">JÁ CADASTRADOS</span>
              <span className="text-sm font-bold text-almox-status-baixo tabular-nums">{existingCount} EXISTENTES</span>
            </div>
          </div>
        </div>

        {existingCount > 0 && (
          <div className="p-2.5 bg-almox-papel border-l-4 border-almox-status-baixo text-almox-tinta text-[11px] font-sans">
            <strong>Aviso de integridade:</strong> {existingCount} materiais já possuem código registrado no sistema. Ao confirmar, apenas novos itens serão inseridos para preservar as movimentações existentes.
          </div>
        )}

        {/* Tabela de Pré-visualização (Primeiros 10 itens) */}
        <div>
          <span className="text-[11px] font-display uppercase tracking-wider text-almox-tinta font-bold block mb-1.5">
            PRÉVIA DOS REGISTROS ({Math.min(items.length, 10)} DE {items.length} ITENS)
          </span>

          <div className="border border-almox-tinta bg-almox-papel-2 max-h-64 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta uppercase text-[10px] font-bold sticky top-0">
                <tr>
                  <th className="py-2 px-3">CÓDIGO</th>
                  <th className="py-2 px-3 font-sans font-semibold">NOME</th>
                  <th className="py-2 px-2">UNID</th>
                  <th className="py-2 px-3 text-right">MÍNIMO</th>
                  <th className="py-2 px-3 text-right">INICIAL</th>
                  <th className="py-2 px-3 text-right">CUSTO</th>
                  <th className="py-2 px-3 text-center">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-almox-linha">
                {items.slice(0, 10).map((row, idx) => (
                  <tr key={`${row.code}-${idx}`} className="hover:bg-almox-papel transition-colors">
                    <td className="py-2 px-3 font-bold text-almox-tinta">{row.code}</td>
                    <td className="py-2 px-3 font-sans font-medium text-almox-tinta max-w-xs truncate">{row.name}</td>
                    <td className="py-2 px-2 uppercase font-bold text-almox-aco">{row.unit || 'un'}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-almox-tinta">{formatNumber(row.minStock || 0)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-almox-tinta">{formatNumber(row.initialStock || 0)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-almox-tinta">{formatCurrency(row.unitCost || 0)}</td>
                    <td className="py-2 px-3 text-center">
                      {row.isExisting ? (
                        <Badge variant="warning" size="xs">
                          EXISTENTE
                        </Badge>
                      ) : (
                        <Badge variant="success" size="xs">
                          NOVO
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Rodapé de Ações */}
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
            type="button"
            variant="primary"
            size="md"
            onClick={() => onConfirm(items)}
            disabled={isSubmitting || items.length === 0}
            isLoading={isSubmitting}
            icon="upload"
          >
            CONFIRMAR IMPORTAÇÃO ({items.length})
          </Button>
        </div>
      </div>
    </Modal>
  );
};
