import * as XLSX from 'xlsx';
import { MaterialStockComputed, PurchaseRequest, Material } from '../types';

/**
 * Exporta a planilha de estoque para arquivo .xlsx
 */
export function exportStockToExcel(stockList: MaterialStockComputed[], fileName = 'estoque_materiais.xlsx') {
  const data = stockList.map((item) => ({
    'Código': item.material.code,
    'Material': item.material.name,
    'Categoria': item.material.category,
    'Unidade': item.material.unit,
    'Entradas': item.totalIn,
    'Saídas': item.totalOut,
    'Saldo Atual': item.currentStock,
    'Estoque Mínimo': item.material.minStock,
    'Status': item.status,
    'Localização': item.material.location || '-',
    'Fornecedor Padrão': item.material.defaultSupplier || '-',
    'Custo Unit. (R$)': item.material.unitCost,
    'Valor Total (R$)': item.totalValue,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Estoque');

  // Ajustar largura das colunas
  const colWidths = [
    { wch: 12 }, // Código
    { wch: 30 }, // Material
    { wch: 18 }, // Categoria
    { wch: 8 },  // Unidade
    { wch: 10 }, // Entradas
    { wch: 10 }, // Saídas
    { wch: 12 }, // Saldo
    { wch: 15 }, // Mínimo
    { wch: 12 }, // Status
    { wch: 16 }, // Localização
    { wch: 22 }, // Fornecedor
    { wch: 15 }, // Custo
    { wch: 16 }, // Total
  ];
  worksheet['!cols'] = colWidths;

  XLSX.writeFile(workbook, fileName);
}

/**
 * Exporta a ficha Kardex de movimentações para arquivo .xlsx
 */
export function exportKardexToExcel(
  material: Material,
  ledgerRows: Array<{
    date: string;
    document: string;
    description: string;
    inQty: number | string;
    outQty: number | string;
    balance: number;
    responsible: string;
  }>,
  fileName?: string
) {
  const data = ledgerRows.map((r) => ({
    'Data': r.date,
    'Documento': r.document,
    'Histórico': r.description,
    'Entrada': r.inQty,
    'Saída': r.outQty,
    'Saldo Acumulado': r.balance,
    'Responsável': r.responsible,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `Kardex - ${material.code}`);

  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 16 },
    { wch: 35 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
  ];

  XLSX.writeFile(workbook, fileName || `Kardex_${material.code}.xlsx`);
}

/**
 * Exporta a solicitação de compra para arquivo .xlsx
 */
export function exportPurchaseRequestToExcel(
  request: PurchaseRequest,
  materialsMap: Map<string, Material>,
  fileName?: string
) {
  const data = request.items.map((item, index) => {
    const mat = materialsMap.get(item.materialId);
    const total = item.quantity * item.estimatedUnitCost;
    return {
      'Item': index + 1,
      'Código': mat?.code || '-',
      'Material': mat?.name || 'Item não encontrado',
      'Unidade': mat?.unit || 'un',
      'Qtd. Solicitada': item.quantity,
      'Custo Unit. Estimado': item.estimatedUnitCost,
      'Total (R$)': total,
      'Observações': item.notes || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, request.number);

  XLSX.writeFile(workbook, fileName || `Solicitacao_${request.number}.xlsx`);
}

/**
 * Importa materiais de arquivo Excel (.xlsx ou .xls)
 */
export function parseMaterialsExcel(file: File): Promise<Partial<Material>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result;
        const workbook = XLSX.read(buffer, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson: any[] = XLSX.utils.sheet_to_json(worksheet);

        const parsed: Partial<Material>[] = rawJson.map((row) => ({
          code: String(row['Código'] || row['Codigo'] || row['code'] || '').trim(),
          name: String(row['Material'] || row['Nome'] || row['name'] || '').trim(),
          category: String(row['Categoria'] || row['category'] || 'Geral').trim(),
          unit: (row['Unidade'] || row['Un.'] || row['unit'] || 'un').toString().trim() as any,
          minStock: Number(row['Estoque Mínimo'] || row['Minimo'] || row['minStock'] || 0),
          initialStock: Number(row['Estoque Inicial'] || row['Saldo'] || row['initialStock'] || 0),
          location: String(row['Localização'] || row['Localizacao'] || row['location'] || '').trim(),
          defaultSupplier: String(row['Fornecedor Padrão'] || row['Fornecedor'] || row['defaultSupplier'] || '').trim(),
          unitCost: Number(row['Custo Unit.'] || row['Custo'] || row['unitCost'] || 0),
          active: true,
        }));

        resolve(parsed.filter((p) => p.name && p.code));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
}
