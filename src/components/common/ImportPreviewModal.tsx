import React from 'react';
import { Modal } from './Modal';
import { CheckCircle2, AlertCircle, Upload, FileSpreadsheet } from 'lucide-react';
import { formatNumber, formatCurrency } from '../../lib/formatters';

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
  onConfirm: () => void;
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
      <div className="space-y-4">
        {/* Resumo de Validação */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-purple-50/70 border border-purple-200/80 p-3 rounded-xl flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-purple-100 text-sige-purple flex items-center justify-center shrink-0">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Total Identificado</span>
              <span className="text-base font-bold text-purple-950 tabular-nums">{items.length} itens</span>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/80 p-3 rounded-xl flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Novos Materiais</span>
              <span className="text-base font-bold text-emerald-950 tabular-nums">{newCount} novos</span>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200/80 p-3 rounded-xl flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertCircle size={18} />
            </div>
            <div>
              <span className="text-[11px] text-gray-500 font-medium block">Já Cadastrados</span>
              <span className="text-base font-bold text-amber-950 tabular-nums">{existingCount} existentes</span>
            </div>
          </div>
        </div>

        {existingCount > 0 && (
          <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
            <strong>Aviso:</strong> {existingCount} materiais já possuem código cadastrado no sistema. Ao confirmar, apenas novos itens serão inseridos para preservar o histórico.
          </p>
        )}

        {/* Tabela de Pré-visualização (Primeiros 10 itens) */}
        <div>
          <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider block mb-2">
            Prévia dos Primeiros Itens ({Math.min(items.length, 10)} de {items.length})
          </span>

          <div className="border border-gray-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gray-100 text-gray-700 uppercase text-[10px] font-semibold sticky top-0">
                <tr>
                  <th className="py-2 px-3">Código</th>
                  <th className="py-2 px-3">Nome</th>
                  <th className="py-2 px-2">Unidade</th>
                  <th className="py-2 px-3 text-right">Mínimo</th>
                  <th className="py-2 px-3 text-right">Estoque Inicial</th>
                  <th className="py-2 px-3 text-right">Custo Unit.</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.slice(0, 10).map((row, idx) => (
                  <tr key={`${row.code}-${idx}`} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-2 px-3 font-mono font-bold text-gray-900">{row.code}</td>
                    <td className="py-2 px-3 font-medium text-gray-800 max-w-xs truncate">{row.name}</td>
                    <td className="py-2 px-2 uppercase font-semibold text-gray-600">{row.unit || 'un'}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-gray-700">{formatNumber(row.minStock || 0)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-gray-700">{formatNumber(row.initialStock || 0)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-gray-700">{formatCurrency(row.unitCost || 0)}</td>
                    <td className="py-2 px-3 text-center">
                      {row.isExisting ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          Existente
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Novo
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Rodapé de Ações */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting || items.length === 0}
            className="flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-sige-purple hover:bg-purple-800 rounded-xl shadow-md transition-colors disabled:opacity-50"
          >
            <Upload size={16} />
            <span>{isSubmitting ? 'Importando...' : `Confirmar Importação (${items.length})`}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
