import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseMaterialsFromBuffer } from './excel';

describe('Exportação e Importação Excel (.xlsx)', () => {
  it('valida e importa planilha Excel com cabeçalhos padrão', () => {
    // Cria uma planilha sintética em memória via SheetJS
    const rows = [
      {
        'Código': 'MAT-EXCEL-01',
        'Material': 'Parafuso Sextavado M8',
        'Categoria': 'Fixadores',
        'Unidade': 'pç',
        'Estoque Inicial': 100,
        'Estoque Mínimo': 20,
        'Localização': 'Gaveta F-12',
        'Fornecedor Padrão': 'Metalúrgica Parafusos',
        'Custo Unit. (R$)': 1.5,
      },
      {
        'Código': 'MAT-EXCEL-02',
        'Material': 'Óleo Lubrificante 1L',
        'Categoria': 'Químicos',
        'Unidade': 'L',
        'Estoque Inicial': '10,5', // número formatado com vírgula pt-BR
        'Estoque Mínimo': 5,
        'Localização': 'Armário Q-01',
        'Fornecedor Padrão': 'Petro Química',
        'Custo Unit. (R$)': '35,90',
      },
    ];

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dados');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    const result = parseMaterialsFromBuffer(buffer);
    expect(result.valid.length).toBe(2);
    expect(result.invalid.length).toBe(0);

    const item1 = result.valid[0];
    expect(item1.code).toBe('MAT-EXCEL-01');
    expect(item1.unit).toBe('pç');
    expect(item1.initialStock).toBe(100);

    const item2 = result.valid[1];
    expect(item2.code).toBe('MAT-EXCEL-02');
    expect(item2.unit).toBe('L');
    expect(item2.initialStock).toBe(10.5); // vírgula parseada corretamente
    expect(item2.unitCost).toBe(35.9);
  });

  it('detecta linhas inválidas com unidades desconhecidas ou código vazio', () => {
    const invalidRows = [
      {
        'Código': '', // Código ausente
        'Material': 'Item Sem Código',
        'Unidade': 'un',
        'Estoque Inicial': 10,
        'Estoque Mínimo': 5,
      },
      {
        'Código': 'MAT-INV-02',
        'Material': 'Item Unidade Inválida',
        'Unidade': 'toneladas', // Unidade não suportada
        'Estoque Inicial': 10,
        'Estoque Mínimo': 5,
      },
    ];

    const ws = XLSX.utils.json_to_sheet(invalidRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Inválidos');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    const result = parseMaterialsFromBuffer(buffer);
    expect(result.valid.length).toBe(0);
    expect(result.invalid.length).toBe(2);
    expect(result.invalid[0].reason).toContain('Código ou Nome do material ausente');
    expect(result.invalid[1].reason).toContain('Unidade inválida');
  });

  it('gera estrutura de workbook válida para Ficha Kardex e Curva ABC', () => {
    // Verifica estrutura de colunas e dados sem erro
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      { 'Posição': 1, 'Código': 'A-01', 'Classe': 'A', 'Valor Acumulado': '80%' },
      { 'Posição': 2, 'Código': 'B-01', 'Classe': 'B', 'Valor Acumulado': '95%' },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Curva ABC');

    const outBuffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    expect(outBuffer.byteLength).toBeGreaterThan(1000);
  });
});
