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
    const isMatActive = mat.active !== false;
    const needs = isMatActive && needsReplenishment(status);
    const suggestedPurchaseQty = isMatActive
      ? calculateSuggestedPurchaseQuantity(
          currentStock,
          mat.minStock,
          replenishFactor
        )
      : 0;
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

export interface ConsumptionMetrics {
  totalOut30: number;
  avgDaily30: number;
  totalOut60: number;
  avgDaily60: number;
  totalOut90: number;
  avgDaily90: number;
  dailyConsumption: number;
  daysOfCoverage: number;
  urgencyScore: number;
}

/**
 * Calcula métricas de consumo real dos últimos 30, 60 e 90 dias,
 * dias de cobertura de estoque e pontuação de urgência.
 * Ignora movimentações de ajuste de inventário e considera apenas saídas de consumo.
 */
export function calculateConsumptionMetrics(
  materialId: string,
  movements: Movement[],
  currentStock: number,
  referenceDate: Date = new Date()
): ConsumptionMetrics {
  const refTime = referenceDate.getTime();
  const ms30 = 30 * 24 * 60 * 60 * 1000;
  const ms60 = 60 * 24 * 60 * 60 * 1000;
  const ms90 = 90 * 24 * 60 * 60 * 1000;

  let totalOut30 = 0;
  let totalOut60 = 0;
  let totalOut90 = 0;

  for (let i = 0; i < movements.length; i++) {
    const mov = movements[i];
    if (mov.materialId !== materialId) continue;
    if (mov.type !== 'OUT' || mov.isAdjustment) continue;

    const movTime = new Date(mov.date).getTime();
    const diff = refTime - movTime;

    if (diff >= 0 && diff <= ms90) {
      totalOut90 += mov.quantity;
      if (diff <= ms60) {
        totalOut60 += mov.quantity;
        if (diff <= ms30) {
          totalOut30 += mov.quantity;
        }
      }
    }
  }

  totalOut30 = roundPrecision(totalOut30);
  totalOut60 = roundPrecision(totalOut60);
  totalOut90 = roundPrecision(totalOut90);

  const avgDaily30 = roundPrecision(totalOut30 / 30);
  const avgDaily60 = roundPrecision(totalOut60 / 60);
  const avgDaily90 = roundPrecision(totalOut90 / 90);

  const dailyConsumption = avgDaily30 > 0 ? avgDaily30 : (avgDaily60 > 0 ? avgDaily60 : avgDaily90);

  const roundedStock = roundPrecision(currentStock);
  let daysOfCoverage: number;
  if (roundedStock <= 0) {
    daysOfCoverage = 0;
  } else if (dailyConsumption <= 0) {
    daysOfCoverage = Infinity;
  } else {
    daysOfCoverage = roundPrecision(roundedStock / dailyConsumption, 1);
  }

  let urgencyScore = 0;
  if (roundedStock <= 0) {
    urgencyScore = 1000 + Math.abs(roundedStock);
  } else if (daysOfCoverage === Infinity) {
    urgencyScore = 0;
  } else if (daysOfCoverage <= 7) {
    urgencyScore = 500 + (7 - daysOfCoverage) * 50;
  } else if (daysOfCoverage <= 15) {
    urgencyScore = 200 + (15 - daysOfCoverage) * 10;
  } else if (daysOfCoverage <= 30) {
    urgencyScore = 100 + (30 - daysOfCoverage) * 2;
  } else {
    urgencyScore = Math.max(0, 50 - daysOfCoverage);
  }

  return {
    totalOut30,
    avgDaily30,
    totalOut60,
    avgDaily60,
    totalOut90,
    avgDaily90,
    dailyConsumption,
    daysOfCoverage,
    urgencyScore: roundPrecision(urgencyScore, 1),
  };
}

/**
 * Calcula a sugestão de compra inteligente baseada no consumo médio diário e na cobertura desejada em dias
 */
export function calculateSuggestedPurchaseByConsumption(
  currentStock: number,
  minStock: number,
  dailyConsumption: number,
  targetCoverageDays: number = 30,
  unit?: UnitType
): number {
  const roundedStock = roundPrecision(currentStock);
  const targetStock = Math.max(minStock, dailyConsumption * targetCoverageDays);
  const needed = targetStock - roundedStock;
  if (needed <= 0) return 0;

  const isIntUnit = unit ? ['un', 'cx', 'pç'].includes(unit) : true;
  return isIntUnit ? Math.ceil(needed) : roundPrecision(needed, 2);
}

/**
 * Agrupa itens de compra pelo fornecedor padrão do material
 */
export function groupItemsBySupplier<T extends { materialId: string; quantity: number }>(
  materials: Material[],
  itemsToOrder: T[]
): Map<string, T[]> {
  const mapMat = new Map(materials.map((m) => [m.id, m]));
  const groups = new Map<string, T[]>();

  for (const item of itemsToOrder) {
    const mat = mapMat.get(item.materialId);
    const supplier = (mat?.defaultSupplier && mat.defaultSupplier.trim()) || 'Fornecedor Não Definido';
    const list = groups.get(supplier) || [];
    list.push(item);
    groups.set(supplier, list);
  }

  return groups;
}

export interface AbcItem extends MaterialStockComputed {
  abcClass: 'A' | 'B' | 'C';
  cumulativePercentage: number;
  itemPercentage: number;
}

/**
 * Classificação da Curva ABC baseada no valor financeiro em estoque
 * Classe A: até 80% do valor acumulado
 * Classe B: 80% a 95% do valor acumulado
 * Classe C: 95% a 100% do valor acumulado
 */
export function calculateAbcCurve(
  computedMaterials: MaterialStockComputed[]
): AbcItem[] {
  const sorted = [...computedMaterials].sort((a, b) => b.totalValue - a.totalValue);
  const grandTotal = sorted.reduce((sum, item) => sum + Math.max(0, item.totalValue), 0);

  if (grandTotal <= 0) {
    return sorted.map((item) => ({
      ...item,
      abcClass: 'C',
      cumulativePercentage: 100,
      itemPercentage: 0,
    }));
  }

  let runningSum = 0;
  return sorted.map((item) => {
    const val = Math.max(0, item.totalValue);
    const prevPercentage = (runningSum / grandTotal) * 100;
    runningSum += val;
    const itemPercentage = roundPrecision((val / grandTotal) * 100, 2);
    const cumulativePercentage = roundPrecision((runningSum / grandTotal) * 100, 2);

    let abcClass: 'A' | 'B' | 'C' = 'C';
    if (cumulativePercentage <= 80 || (prevPercentage === 0 && val > 0)) {
      abcClass = 'A';
    } else if (cumulativePercentage <= 95 || prevPercentage < 80) {
      abcClass = 'B';
    } else {
      abcClass = 'C';
    }

    return {
      ...item,
      abcClass,
      cumulativePercentage,
      itemPercentage,
    };
  });
}

export interface StaleMaterialItem {
  material: Material;
  currentStock: number;
  daysWithoutExit: number;
  immobilizedValue: number;
  lastExitDate?: string;
}

/**
 * Localiza itens sem saída (consumo) há mais de X dias e calcula capital imobilizado
 */
export function findStaleMaterials(
  materials: Material[],
  movements: Movement[],
  daysThreshold: number = 60,
  referenceDate: Date = new Date()
): StaleMaterialItem[] {
  const refTime = referenceDate.getTime();
  const msDay = 24 * 60 * 60 * 1000;

  const lastExitMap = new Map<string, { date: string; time: number }>();
  for (let i = 0; i < movements.length; i++) {
    const mov = movements[i];
    if (mov.type !== 'OUT' || mov.isAdjustment) continue;

    const t = new Date(mov.date).getTime();
    const existing = lastExitMap.get(mov.materialId);
    if (!existing || t > existing.time) {
      lastExitMap.set(mov.materialId, { date: mov.date, time: t });
    }
  }

  const computedList = computeAllMaterialsStock(
    materials.filter((m) => m.active),
    movements,
    2
  );

  const staleList: StaleMaterialItem[] = [];

  for (let i = 0; i < computedList.length; i++) {
    const comp = computedList[i];
    if (comp.currentStock <= 0) continue;

    const exitInfo = lastExitMap.get(comp.material.id);
    let daysWithoutExit = 999;
    let lastExitDate: string | undefined;

    if (exitInfo) {
      lastExitDate = exitInfo.date;
      daysWithoutExit = Math.floor((refTime - exitInfo.time) / msDay);
    }

    if (daysWithoutExit >= daysThreshold) {
      staleList.push({
        material: comp.material,
        currentStock: comp.currentStock,
        daysWithoutExit,
        immobilizedValue: comp.totalValue,
        lastExitDate,
      });
    }
  }

  return staleList.sort((a, b) => b.immobilizedValue - a.immobilizedValue);
}

