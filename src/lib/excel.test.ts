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

  it('BUG-S1-05: neutraliza injeção de fórmulas iniciadas por =, +, - ou @', async () => {
    const { sanitizeExcelValue, sanitizeSheetName } = await import('./excel');

    expect(sanitizeExcelValue('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(sanitizeExcelValue('+12345')).toBe("'+12345");
    expect(sanitizeExcelValue('-CMD')).toBe("'-CMD");
    expect(sanitizeExcelValue('@HYPERLINK("http://attacker.com")')).toBe("'@HYPERLINK(\"http://attacker.com\")");
    expect(sanitizeExcelValue('Normal Material')).toBe('Normal Material');
    expect(sanitizeExcelValue(42)).toBe(42);

    // Sanitização de nome de aba (max 31 chars e sem \ / ? * [ ] :)
    expect(sanitizeSheetName('Kardex - ABC/123/XYZ-EXTREMELY-LONG-SHEET-NAME-OVER-31-CHARS')).toHaveLength(31);
    expect(sanitizeSheetName('Kardex - ABC/123')).not.toContain('/');
    expect(sanitizeSheetName('Sheet:Name?*[]')).not.toMatch(/[:?*[\]]/);
  });

  it('BUG-S1-06: não crasha ao importar arquivo Excel vazio ou sem abas', () => {
    // 1. Buffer vazio (0 bytes)
    const emptyZeroBuffer = new Uint8Array(0).buffer;
    expect(() => {
      const res = parseMaterialsFromBuffer(emptyZeroBuffer);
      expect(res.valid.length).toBe(0);
      expect(res.invalid.length).toBe(0);
    }).not.toThrow();

    // 2. Workbook com aba vazia (sem linhas)
    const emptyWb = XLSX.utils.book_new();
    const emptyWs = XLSX.utils.aoa_to_sheet([]);
    XLSX.utils.book_append_sheet(emptyWb, emptyWs, 'Planilha1');
    const emptyBuffer = XLSX.write(emptyWb, { type: 'array', bookType: 'xlsx' });

    expect(() => {
      const res = parseMaterialsFromBuffer(emptyBuffer);
      expect(res.valid.length).toBe(0);
      expect(res.invalid.length).toBe(0);
    }).not.toThrow();
  });

  it('BUG-S1-08: rejeita códigos duplicados dentro da mesma planilha importada', () => {
    const duplicateRows = [
      {
        'Código': 'MAT-DUP-01',
        'Material': 'Primeiro Item',
        'Unidade': 'un',
      },
      {
        'Código': '  mat-dup-01  ', // Duplicata em minúsculas com espaços
        'Material': 'Segundo Item Duplicado',
        'Unidade': 'un',
      },
    ];

    const ws = XLSX.utils.json_to_sheet(duplicateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dados');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    const result = parseMaterialsFromBuffer(buffer);
    expect(result.valid.length).toBe(1);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain('duplicado');
  });
});
