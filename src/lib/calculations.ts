import { Material, Movement, StockStatus, MaterialStockComputed, UnitType } from '../types';

/**
 * Arredonda um número flutuante para evitar anomalias de precisão IEEE 754 (ex: 0.1 + 0.2 = 0.30000000000000004)
 */
export function roundPrecision(num: number, decimals = 4): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((num + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
}

/**
 * Calcula o saldo atual de um material a partir do estoque inicial e das movimentações.
 * Regra: initialStock + somatório(entradas) - somatório(saídas)
 */
export function calculateCurrentStock(
  initialStock: number,
  movements: Movement[]
): number {
  const balance = movements.reduce((acc, mov) => {
    if (mov.type === 'IN') {
      return acc + mov.quantity;
    } else if (mov.type === 'OUT') {
      return acc - mov.quantity;
    }
    return acc;
  }, initialStock);
  return roundPrecision(balance);
}

/**
 * Determina o status do estoque baseado no saldo e estoque mínimo:
 * - Se minStock <= 0: 'OK' (sem controle de reposição / sem alerta)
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
  const roundedStock = roundPrecision(currentStock);
  if (roundedStock <= 0) {
    return 'Zerado';
  }
  const ratio = roundedStock / minStock;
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
  const factor = Math.max(1, replenishFactor);
  const diff = (minStock * factor) - currentStock;
  const suggested = Math.ceil(roundPrecision(diff));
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
  if (quantityToExit <= 0 || isNaN(quantityToExit)) {
    return { allowed: false, errorMessage: 'A quantidade de saída deve ser um número maior que zero.' };
  }
  const remaining = roundPrecision(currentStock - quantityToExit);
  if (!allowNegativeStock && remaining < -1e-6) {
    return {
      allowed: false,
      errorMessage: `Saldo insuficiente! Saldo atual: ${roundPrecision(currentStock)}, saída solicitada: ${quantityToExit}. O estoque não pode ficar negativo.`,
    };
  }
  return { allowed: true };
}

/**
 * Valida se a unidade aceita decimais.
 * 'un', 'cx' e 'pç' são unidades inteiras; 'kg', 'm', 'L' aceitam decimais.
 */
export function allowsDecimals(unit: UnitType): boolean {
  return unit === 'kg' || unit === 'm' || unit === 'L';
}

/**
 * Normaliza e valida a quantidade conforme a unidade
 */
export function validateQuantityForUnit(quantity: number, unit: UnitType): { valid: boolean; message?: string } {
  if (quantity <= 0 || isNaN(quantity)) {
    return { valid: false, message: 'A quantidade deve ser um número maior que zero.' };
  }
  if (!allowsDecimals(unit) && !Number.isInteger(quantity)) {
    return { valid: false, message: `A unidade "${unit}" aceita apenas números inteiros.` };
  }
  return { valid: true };
}

/**
 * Valida se a exclusão de uma movimentação deixaria o estoque negativo
 * (tanto o saldo atual quanto o saldo acumulado em qualquer momento histórico posterior).
 */
export function canDeleteMovement(
  movementId: string,
  movements: Movement[],
  materials: Material[],
  allowNegativeStock: boolean
): { allowed: boolean; message?: string } {
  if (allowNegativeStock) {
    return { allowed: true };
  }

  const target = movements.find((m) => m.id === movementId);
  if (!target) {
    return { allowed: false, message: 'Movimentação não encontrada.' };
  }

  // Se for uma saída, deletá-la só AUMENTA o saldo, nunca deixa negativo
  if (target.type === 'OUT') {
    return { allowed: true };
  }

  const mat = materials.find((m) => m.id === target.materialId);
  if (!mat) {
    return { allowed: true };
  }

  // Filtrar todas as movimentações do material exceto a que se quer deletar
  const remainingMovements = movements.filter(
    (m) => m.materialId === target.materialId && m.id !== movementId
  );

  // Ordenar cronologicamente
  const sorted = [...remainingMovements].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.id.localeCompare(b.id)
  );

  // Simular livro razão passo a passo para conferir se em algum momento o saldo ficaria negativo
  let running = mat.initialStock;
  for (const mov of sorted) {
    if (mov.type === 'IN') {
      running += mov.quantity;
    } else {
      running -= mov.quantity;
    }
    if (roundPrecision(running) < -1e-6) {
      return {
        allowed: false,
        message: `Exclusão bloqueada! Deletar esta entrada deixaria o saldo histórico do material "${mat.name}" negativo (${roundPrecision(running)} ${mat.unit}) na movimentação ${mov.document}.`,
      };
    }
  }

  // Conferir saldo final
  const finalStock = calculateCurrentStock(mat.initialStock, remainingMovements);
  if (finalStock < -1e-6) {
    return {
      allowed: false,
      message: `Exclusão bloqueada! Deletar esta entrada deixaria o saldo atual do material "${mat.name}" negativo (${finalStock} ${mat.unit}).`,
    };
  }

  return { allowed: true };
}

/**
 * Estrutura agregada interna para cálculo O(M + N) em lote
 */
interface MovementAggregate {
  allTimeIn: number;
  allTimeOut: number;
  periodIn: number;
  periodOut: number;
  lastDate?: string;
  lastTimestamp: number;
}

/**
 * Computa todos os dados de estoque de materiais de forma altamente otimizada:
 * Complexidade O(M + N), processando 20.000 movimentações e 2.000 materiais em milissegundos.
 */
export function computeAllMaterialsStock(
  materials: Material[],
  allMovements: Movement[],
  replenishFactor: number = 2,
  periodFilter?: { startDate?: Date; endDate?: Date }
): MaterialStockComputed[] {
  const aggregates = new Map<string, MovementAggregate>();

  const startMs = periodFilter?.startDate ? periodFilter.startDate.getTime() : null;
  const endMs = periodFilter?.endDate ? periodFilter.endDate.getTime() : null;

  // Passe único O(M) sobre todas as movimentações
  for (let i = 0; i < allMovements.length; i++) {
    const mov = allMovements[i];
    let agg = aggregates.get(mov.materialId);
    if (!agg) {
      agg = {
        allTimeIn: 0,
        allTimeOut: 0,
        periodIn: 0,
        periodOut: 0,
        lastDate: undefined,
        lastTimestamp: -1,
      };
      aggregates.set(mov.materialId, agg);
    }

    if (mov.type === 'IN') {
      agg.allTimeIn += mov.quantity;
    } else if (mov.type === 'OUT') {
      agg.allTimeOut += mov.quantity;
    }

    // Última data de movimentação
    const movTime = new Date(mov.date).getTime();
    if (movTime > agg.lastTimestamp) {
      agg.lastTimestamp = movTime;
      agg.lastDate = mov.date;
    }

    // Período
    let inPeriod = true;
    if (startMs !== null && movTime < startMs) inPeriod = false;
    if (endMs !== null && movTime > endMs) inPeriod = false;

    if (inPeriod) {
      if (mov.type === 'IN') {
        agg.periodIn += mov.quantity;
      } else if (mov.type === 'OUT') {
        agg.periodOut += mov.quantity;
      }
    }
  }

  // Passe único O(N) sobre os materiais
  const result: MaterialStockComputed[] = new Array(materials.length);
  for (let i = 0; i < materials.length; i++) {
    const mat = materials[i];
    const agg = aggregates.get(mat.id);

    const totalInAllTime = agg ? agg.allTimeIn : 0;
    const totalOutAllTime = agg ? agg.allTimeOut : 0;
    const currentStock = roundPrecision(mat.initialStock + totalInAllTime - totalOutAllTime);

    const displayIn = (startMs !== null || endMs !== null) ? (agg ? agg.periodIn : 0) : totalInAllTime;
    const displayOut = (startMs !== null || endMs !== null) ? (agg ? agg.periodOut : 0) : totalOutAllTime;

    const status = calculateStockStatus(currentStock, mat.minStock);
    const ratio = mat.minStock > 0 ? currentStock / mat.minStock : 999;
    const needs = needsReplenishment(status);
    const suggestedPurchaseQty = calculateSuggestedPurchaseQuantity(
      currentStock,
      mat.minStock,
      replenishFactor
    );
    const totalValue = roundPrecision(currentStock * (mat.unitCost || 0), 2);

    result[i] = {
      material: mat,
      totalIn: roundPrecision(displayIn),
      totalOut: roundPrecision(displayOut),
      currentStock,
      status,
      ratio,
      needsReplenishment: needs,
      suggestedPurchaseQty,
      totalValue,
      lastMovementDate: agg?.lastDate,
    };
  }

  return result;
}

/**
 * Computa dados de um único material (para compatibilidade e testes pontuais)
 */
export function computeMaterialStock(
  material: Material,
  allMovements: Movement[],
  replenishFactor: number = 2,
  periodFilter?: { startDate?: Date; endDate?: Date }
): MaterialStockComputed {
  const results = computeAllMaterialsStock([material], allMovements, replenishFactor, periodFilter);
  return results[0];
}
