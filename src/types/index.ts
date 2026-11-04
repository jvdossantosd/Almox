export type UnitType = 'un' | 'kg' | 'm' | 'L' | 'cx' | 'pç';

export interface Material {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: UnitType;
  initialStock: number;
  minStock: number;
  location: string;
  defaultSupplier: string;
  unitCost: number;
  active: boolean;
}

export type MovementType = 'IN' | 'OUT';

export interface Movement {
  id: string;
  date: string; // ISO date-time string local
  type: MovementType;
  isAdjustment: boolean;
  materialId: string;
  quantity: number;
  document: string; // NF ou Requisição
  counterparty: string; // Fornecedor na entrada, Setor/Destino na saída
  responsible: string;
  notes?: string;
}

export type PurchasePriority = 'Baixa' | 'Normal' | 'Urgente';

export type PurchaseStatus = 
  | 'Rascunho' 
  | 'Enviada' 
  | 'Aprovada' 
  | 'Comprada' 
  | 'Recebida' 
  | 'Cancelada';

export interface PurchaseItem {
  materialId: string;
  quantity: number;
  estimatedUnitCost: number;
  notes?: string;
}

export interface PurchaseRequest {
  id: string;
  number: string; // SC-0001, SC-0002
  date: string;
  requester: string;
  department: string;
  priority: PurchasePriority;
  desiredDate: string;
  suggestedSupplier: string;
  justification: string;
  status: PurchaseStatus;
  items: PurchaseItem[];
  movementsGenerated?: boolean;
  receivedAt?: string;
}

export interface Settings {
  systemName: string;
  companyName: string;
  logo: string; // base64 or url
  replenishFactor: number; // padrão: 2
  allowNegativeStock: boolean; // padrão: false
  categories: string[];
  suppliers: string[];
  lastPurchaseSequenceNumber?: number;
}

export type StockStatus = 'Zerado' | 'Crítico' | 'Baixo' | 'OK';

export interface MaterialStockComputed {
  material: Material;
  totalIn: number;
  totalOut: number;
  currentStock: number;
  status: StockStatus;
  ratio: number; // saldo / estoque mínimo
  needsReplenishment: boolean;
  suggestedPurchaseQty: number;
  totalValue: number;
  lastMovementDate?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string; // ISO date-time
  action: 'CADASTRO' | 'EDICAO' | 'EXCLUSAO' | 'ENTRADA' | 'SAIDA' | 'AJUSTE' | 'STATUS_SC' | 'IMPORTACAO' | 'BACKUP';
  entity: 'MATERIAL' | 'MOVIMENTACAO' | 'SOLICITACAO' | 'SISTEMA';
  entityId?: string;
  description: string;
  responsible: string;
  details?: string;
}
