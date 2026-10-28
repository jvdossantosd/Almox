import React from 'react';
import { StockStatus } from '../../types';

interface GaugeProps {
  currentStock: number;
  minStock: number;
  status: StockStatus;
  compact?: boolean;
  className?: string;
  showLabels?: boolean;
}

export const Gauge: React.FC<GaugeProps> = ({
  currentStock,
  minStock,
  status,
  compact = false,
  className = '',
  showLabels = true,
}) => {
  const totalCells = 10;
  
  // Se não há controle de mínimo (minStock = 0)
  const isNoControl = minStock <= 0;
  
  // Escala: 0 a 2x o mínimo (mínimo fica exatamente na metade = 5 células)
  const maxScale = isNoControl ? Math.max(currentStock, 10) : minStock * 2;
  const ratio = Math.max(0, Math.min(1, currentStock / maxScale));
  const activeCells = currentStock <= 0 ? 0 : Math.max(1, Math.min(totalCells, Math.round(ratio * totalCells)));

  const getCellColor = (index: number) => {
    if (index >= activeCells) {
      return 'bg-almox-linha/40';
    }

    const norm = (status || '').toUpperCase();
    if (norm.includes('ZERADO')) {
      return 'hazard-stripes';
    }
    if (norm.includes('CRÍTICO') || norm.includes('CRITICO')) {
      return 'bg-almox-critico';
    }
    if (norm.includes('BAIXO')) {
      return 'bg-almox-baixo';
    }
    return 'bg-almox-ok';
  };

  if (compact) {
    return (
      <div className={`flex items-center gap-0.5 w-16 h-2 ${className}`} title={`Saldo: ${currentStock} / Mín: ${minStock}`}>
        {Array.from({ length: totalCells }).map((_, i) => (
          <div
            key={i}
            className={`flex-1 h-full rounded-[1px] transition-colors ${getCellColor(i)} ${
              i === 4 ? 'border-r border-almox-tinta' : ''
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={`flex flex-col w-full select-none ${className}`}>
      {/* Grade de 10 células segmentadas */}
      <div className="grid grid-cols-10 gap-1 h-3.5 w-full bg-almox-papel-3 p-0.5 border border-almox-tinta rounded-almox-sm">
        {Array.from({ length: totalCells }).map((_, i) => (
          <div
            key={i}
            className={`h-full rounded-[1px] relative transition-colors ${getCellColor(i)}`}
          >
            {/* Marcador MIN na 5ª célula (50% da escala) */}
            {i === 4 && (
              <div
                className="absolute -right-0.5 -top-1 -bottom-1 w-[2px] bg-almox-tinta z-10"
                title="Ponto de Estoque Mínimo"
              />
            )}
          </div>
        ))}
      </div>

      {/* Rótulos da Escala */}
      {showLabels && (
        <div className="flex justify-between items-center text-[9px] font-mono text-almox-aco mt-1 tracking-wider uppercase">
          <span>0</span>
          <span className="font-bold text-almox-tinta font-mono flex items-center gap-0.5">
            ▲ MIN ({minStock})
          </span>
          <span>2× ({isNoControl ? '-' : minStock * 2})</span>
        </div>
      )}
    </div>
  );
};
