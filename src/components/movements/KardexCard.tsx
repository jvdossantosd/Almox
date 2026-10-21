import React, { useState, useMemo } from 'react';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../../store/useInventoryStore';
import { exportKardexToExcel } from '../../lib/excel';
import { formatNumber, formatDate, formatCurrency } from '../../lib/formatters';
import { Printer, FileSpreadsheet, Calendar } from 'lucide-react';

export const KardexCard: React.FC = () => {
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const settings = useInventoryStore((state) => state.settings);
  const computedList = useComputedMaterials();

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    materials[0]?.id || ''
  );
  const [startDateStr, setStartDateStr] = useState<string>('');
  const [endDateStr, setEndDateStr] = useState<string>('');

  const currentComputed = computedList.find(
    (c) => c.material.id === selectedMaterialId
  );
  const currentMaterial = currentComputed?.material;

  // Filtragem e ordenação cronológica das movimentações do material
  const { ledgerRows, initialBalanceForPeriod } = useMemo(() => {
    if (!currentMaterial) return { ledgerRows: [], initialBalanceForPeriod: 0 };

    const matMovements = movements
      .filter((m) => m.materialId === currentMaterial.id)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const startDate = startDateStr ? new Date(`${startDateStr}T00:00:00`) : null;
    const endDate = endDateStr ? new Date(`${endDateStr}T23:59:59`) : null;

    // Calcular saldo acumulado até a data inicial do filtro
    let runningBalance = currentMaterial.initialStock;
    const rowsBeforePeriod: typeof matMovements = [];
    const rowsInPeriod: typeof matMovements = [];

    matMovements.forEach((m) => {
      const mDate = new Date(m.date);
      if (startDate && mDate < startDate) {
        rowsBeforePeriod.push(m);
        if (m.type === 'IN') runningBalance += m.quantity;
        if (m.type === 'OUT') runningBalance -= m.quantity;
      } else if (!endDate || mDate <= endDate) {
        rowsInPeriod.push(m);
      }
    });

    const initialBal = runningBalance;

    // Gerar linhas da tabela com saldo acumulado passo a passo
    const rows = rowsInPeriod.map((m) => {
      const inQty = m.type === 'IN' ? m.quantity : 0;
      const outQty = m.type === 'OUT' ? m.quantity : 0;
      runningBalance = runningBalance + inQty - outQty;

      let historyText = m.counterparty || '';
      if (m.isAdjustment) {
        historyText = `[Ajuste de Balanço] ${m.notes || historyText}`;
      } else if (m.notes) {
        historyText += ` (${m.notes})`;
      }

      return {
        id: m.id,
        date: formatDate(m.date),
        document: m.document,
        description: historyText,
        inQty: inQty > 0 ? formatNumber(inQty) : '-',
        outQty: outQty > 0 ? formatNumber(outQty) : '-',
        rawIn: inQty,
        rawOut: outQty,
        balance: runningBalance,
        responsible: m.responsible,
      };
    });

    return { ledgerRows: rows, initialBalanceForPeriod: initialBal };
  }, [currentMaterial, movements, startDateStr, endDateStr]);

  const handleExportExcel = () => {
    if (!currentMaterial) return;
    const rowsToExport = [
      {
        date: startDateStr ? formatDate(startDateStr) : 'Início',
        document: 'SALDO-INICIAL',
        description: 'Saldo anterior / inicial acumulado',
        inQty: '-',
        outQty: '-',
        balance: initialBalanceForPeriod,
        responsible: 'Sistema',
      },
      ...ledgerRows,
    ];
    exportKardexToExcel(
      currentMaterial,
      rowsToExport,
      `Kardex_${currentMaterial.code}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  if (!currentMaterial) {
    return (
      <div className="bg-white p-8 rounded-2xl shadow-sige text-center text-gray-500">
        Nenhum material cadastrado para exibir ficha Kardex.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Controles de Seleção e Período */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 print:hidden">
        <div className="flex-1 max-w-md">
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Selecione o Material para a Ficha
          </label>
          <select
            value={selectedMaterialId}
            onChange={(e) => setSelectedMaterialId(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-gray-50/70 border border-gray-300 rounded-xl text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            {materials
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} - {m.name} ({m.unit})
                </option>
              ))}
          </select>
        </div>

        {/* Filtro de Período */}
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Data De
            </label>
            <div className="flex items-center gap-1.5 bg-gray-50/70 px-3 py-2 rounded-xl border border-gray-300 text-xs">
              <Calendar size={14} className="text-gray-400" />
              <input
                type="date"
                value={startDateStr}
                onChange={(e) => setStartDateStr(e.target.value)}
                className="bg-transparent text-xs text-gray-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Data Até
            </label>
            <div className="flex items-center gap-1.5 bg-gray-50/70 px-3 py-2 rounded-xl border border-gray-300 text-xs">
              <Calendar size={14} className="text-gray-400" />
              <input
                type="date"
                value={endDateStr}
                onChange={(e) => setEndDateStr(e.target.value)}
                className="bg-transparent text-xs text-gray-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Botões Imprimir e Exportar */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sige-purple text-white hover:bg-purple-800 text-xs sm:text-sm font-semibold shadow-md transition-colors"
              title="Imprimir Ficha Kardex em folha A4"
            >
              <Printer size={16} />
              <span>Imprimir A4</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs sm:text-sm font-medium transition-colors"
              title="Exportar para Excel"
            >
              <FileSpreadsheet size={16} className="text-emerald-600" />
              <span className="hidden sm:inline">Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* DOCUMENTO KARDEX FORMATADO PARA TELA E IMPRESSÃO A4 */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sige border border-gray-200/90 print:border-none print:shadow-none print:p-0">
        {/* Cabeçalho Oficial do Kardex */}
        <div className="border-b-2 border-purple-900/40 pb-4 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs uppercase tracking-widest text-purple-800 font-bold">
                {settings.companyName || 'EstoqueLite ERP'}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-gray-900">
                FICHA DE PRATELEIRA / KARDEX DE MATERIAL
              </h2>
            </div>
            <div className="text-right text-xs text-gray-500">
              <p>Emissão: {formatDate(new Date())}</p>
              <p>Controle Individual de Estoque</p>
            </div>
          </div>

          {/* Dados Mestres do Material */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mt-4 p-3.5 bg-purple-50/40 border border-purple-100 rounded-xl text-xs">
            <div>
              <span className="text-gray-500 block">Código:</span>
              <span className="font-mono font-bold text-gray-900 text-sm">
                {currentMaterial.code}
              </span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-gray-500 block">Material:</span>
              <span className="font-semibold text-gray-900 text-sm">
                {currentMaterial.name}
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Unidade:</span>
              <span className="font-bold text-gray-800 uppercase">{currentMaterial.unit}</span>
            </div>

            <div>
              <span className="text-gray-500 block">Estoque Mínimo:</span>
              <span className="font-bold text-amber-800">
                {formatNumber(currentMaterial.minStock)} {currentMaterial.unit}
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Saldo Atual:</span>
              <span className="font-bold text-purple-900 text-sm">
                {formatNumber(currentComputed?.currentStock ?? 0)} {currentMaterial.unit}
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Localização:</span>
              <span className="font-medium text-gray-800">
                {currentMaterial.location || 'Não definida'}
              </span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-gray-500 block">Fornecedor Padrão:</span>
              <span className="font-medium text-gray-800 truncate block">
                {currentMaterial.defaultSupplier || 'Geral'}
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Custo Unitário:</span>
              <span className="font-medium text-gray-800">
                {formatCurrency(currentMaterial.unitCost || 0)}
              </span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-gray-500 block">Valor em Estoque:</span>
              <span className="font-bold text-emerald-700">
                {formatCurrency(currentComputed?.totalValue || 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Tabela do Livro Razão Kardex */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100 border-y border-gray-300 text-gray-700 uppercase font-semibold text-[11px]">
                <th className="py-2.5 px-3">Data</th>
                <th className="py-2.5 px-3">Documento</th>
                <th className="py-2.5 px-4">Histórico / Contraparte</th>
                <th className="py-2.5 px-3 text-right">Entrada</th>
                <th className="py-2.5 px-3 text-right">Saída</th>
                <th className="py-2.5 px-4 text-right bg-purple-50/70 font-bold">
                  Saldo Acumulado
                </th>
                <th className="py-2.5 px-3">Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {/* Linha de Saldo Inicial / Anterior */}
              <tr className="bg-gray-50/80 font-medium italic text-gray-600">
                <td className="py-2 px-3">{startDateStr ? formatDate(startDateStr) : 'Início'}</td>
                <td className="py-2 px-3 font-mono text-[11px]">SALDO INICIAL</td>
                <td className="py-2 px-4">Saldo anterior acumulado em estoque</td>
                <td className="py-2 px-3 text-right">-</td>
                <td className="py-2 px-3 text-right">-</td>
                <td className="py-2 px-4 text-right font-bold text-gray-900 bg-purple-50/40">
                  {formatNumber(initialBalanceForPeriod)} {currentMaterial.unit}
                </td>
                <td className="py-2 px-3 text-gray-400">Sistema</td>
              </tr>

              {/* Movimentações do Período */}
              {ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    Nenhuma movimentação registrada no período selecionado.
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap text-gray-700">{row.date}</td>
                    <td className="py-2.5 px-3 font-mono font-medium text-gray-900">
                      {row.document}
                    </td>
                    <td className="py-2.5 px-4 text-gray-700">{row.description}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                      {row.inQty !== '-' ? `+${row.inQty}` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                      {row.outQty !== '-' ? `-${row.outQty}` : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-purple-950 bg-purple-50/30">
                      {formatNumber(row.balance)} {currentMaterial.unit}
                    </td>
                    <td className="py-2.5 px-3 text-gray-600">{row.responsible}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé com Assinaturas para Impressão A4 */}
        <div className="mt-12 pt-6 border-t border-gray-300 grid grid-cols-2 gap-8 text-center">
          <div>
            <div className="border-b border-gray-400 mx-auto w-3/4 mb-2"></div>
            <p className="text-xs font-semibold text-gray-800">Responsável pelo Estoque</p>
            <p className="text-[10px] text-gray-500">Almoxarifado Central</p>
          </div>
          <div>
            <div className="border-b border-gray-400 mx-auto w-3/4 mb-2"></div>
            <p className="text-xs font-semibold text-gray-800">Conferido por</p>
            <p className="text-[10px] text-gray-500">Auditoria / Controle Interno</p>
          </div>
        </div>
      </div>
    </div>
  );
};
