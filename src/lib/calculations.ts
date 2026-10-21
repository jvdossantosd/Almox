import { Material, Movement, StockStatus, MaterialStockComputed, UnitType } from '../types';

/**
 * Calcula o saldo atual de um material a partir do estoque inicial e das movimentações.
 * Regra: initialStock + somatório(entradas) - somatório(saídas)
 */
export function calculateCurrentStock(
  initialStock: number,
  movements: Movement[]
): number {
  return movements.reduce((acc, mov) => {
    if (mov.type === 'IN') {
      return acc + mov.quantity;
    } else if (mov.type === 'OUT') {
      return acc - mov.quantity;
    }
    return acc;
  }, initialStock);
}

/**
 * Determina o status do estoque baseado no saldo e estoque mínimo:
 * - Se minStock <= 0: 'OK' (sem controle de reposição)
 * - Se saldo <= 0: 'Zerado'
 * - Com r = saldo / minStock:
 *   - r <= 0.5: 'Crítico'
 *   - r <= 1.0: 'Baixo'
 *   - r > 1.0: 'OK'
 */
export function calculateStockStatus(currentStock: number, minStock: number): StockStatus {
  if (minStock <= 0) {
    return 'OK';
  }
  if (currentStock <= 0) {
    return 'Zerado';
  }
  const ratio = currentStock / minStock;
  if (ratio <= 0.5) {
    return 'Crítico';
  }
  if (ratio <= 1.0) {
    return 'Baixo';
  }
  return 'OK';
}

/**
 * Verifica se o material precisa de reposição (qualquer status diferente de OK)
 */
export function needsReplenishment(status: StockStatus): boolean {
  return status !== 'OK';
}

/**
 * Calcula a quantidade sugerida de compra:
 * (minStock * replenishFactor) - currentStock
 * Arredondado para cima (Math.ceil), mínimo 0.
 */
export function calculateSuggestedPurchaseQuantity(
  currentStock: number,
  minStock: number,
  replenishFactor: number = 2
): number {
  if (minStock <= 0) return 0;
  const suggested = Math.ceil((minStock * replenishFactor) - currentStock);
  return Math.max(0, suggested);
}

/**
 * Valida se uma saída é permitida com base no saldo atual e configuração
 */
export function canPerformExit(
  currentStock: number,
  quantityToExit: number,
  allowNegativeStock: boolean
): { allowed: boolean; errorMessage?: string } {
  if (quantityToExit <= 0) {
    return { allowed: false, errorMessage: 'A quantidade de saída deve ser maior que zero.' };
  }
  if (!allowNegativeStock && currentStock - quantityToExit < 0) {
    return {
      allowed: false,
      errorMessage: `Saldo insuficiente! Saldo atual: ${currentStock}, saída solicitada: ${quantityToExit}. O estoque não pode ficar negativo.`,
    };
  }
  return { allowed: true };
}

/**
 * Valida se a unidade aceita decimais
 * 'un' e 'cx' e 'pç' normalmente são inteiros; 'kg', 'm', 'L' aceitam decimais.
 */
export function allowsDecimals(unit: UnitType): boolean {
  return unit === 'kg' || unit === 'm' || unit === 'L';
}

/**
 * Normaliza e valida a quantidade conforme a unidade
 */
export function validateQuantityForUnit(quantity: number, unit: UnitType): { valid: boolean; message?: string } {
  if (quantity <= 0) {
    return { valid: false, message: 'A quantidade deve ser maior que zero.' };
  }
  if (!allowsDecimals(unit) && !Number.isInteger(quantity)) {
    return { valid: false, message: `A unidade "${unit}" aceita apenas números inteiros.` };
  }
  return { valid: true };
}

/**
 * Computa todos os dados de estoque de um material, considerando suas movimentações
 */
export function computeMaterialStock(
  material: Material,
  allMovements: Movement[],
  replenishFactor: number = 2,
  periodFilter?: { startDate?: Date; endDate?: Date }
): MaterialStockComputed {
  // Movimentações do material
  const materialMovements = allMovements.filter((m) => m.materialId === material.id);

  // Ordenar por data para identificar última movimentação
  const sorted = [...materialMovements].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  const lastMovementDate = sorted.length > 0 ? sorted[0].date : undefined;

  // O saldo SEMPRE considera todo o histórico (fonte única da verdade)
  const totalInAllTime = materialMovements
    .filter((m) => m.type === 'IN')
    .reduce((sum, m) => sum + m.quantity, 0);

  const totalOutAllTime = materialMovements
    .filter((m) => m.type === 'OUT')
    .reduce((sum, m) => sum + m.quantity, 0);

  const currentStock = material.initialStock + totalInAllTime - totalOutAllTime;

  // Caso haja filtro de período para exibir colunas Entradas/Saídas na tabela
  let displayIn = totalInAllTime;
  let displayOut = totalOutAllTime;

  if (periodFilter?.startDate || periodFilter?.endDate) {
    const filteredMovements = materialMovements.filter((m) => {
      const mDate = new Date(m.date);
      if (periodFilter.startDate && mDate < periodFilter.startDate) return false;
      if (periodFilter.endDate && mDate > periodFilter.endDate) return false;
      return true;
    });

    displayIn = filteredMovements
      .filter((m) => m.type === 'IN')
      .reduce((sum, m) => sum + m.quantity, 0);

    displayOut = filteredMovements
      .filter((m) => m.type === 'OUT')
      .reduce((sum, m) => sum + m.quantity, 0);
  }

  const status = calculateStockStatus(currentStock, material.minStock);
  const ratio = material.minStock > 0 ? currentStock / material.minStock : 999;
  const needs = needsReplenishment(status);
  const suggestedPurchaseQty = calculateSuggestedPurchaseQuantity(
    currentStock,
    material.minStock,
    replenishFactor
  );
  const totalValue = currentStock * (material.unitCost || 0);

  return {
    material,
    totalIn: displayIn,
    totalOut: displayOut,
    currentStock,
    status,
    ratio,
    needsReplenishment: needs,
    suggestedPurchaseQty,
    totalValue,
    lastMovementDate,
  };
}
