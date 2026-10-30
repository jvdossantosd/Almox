import React from 'react';
import { PurchaseStatus } from '../../types';
import { Stamp } from '../ui/Stamp';
import { Icon } from '../common/Icon';

const STATIONS: PurchaseStatus[] = ['Rascunho', 'Enviada', 'Aprovada', 'Comprada', 'Recebida'];

interface PurchaseTrackProps {
  currentStatus: PurchaseStatus;
  onSelectStation?: (status: PurchaseStatus) => void;
  compact?: boolean;
  className?: string;
}

export const PurchaseTrack: React.FC<PurchaseTrackProps> = ({
  currentStatus,
  onSelectStation,
  compact = false,
  className = '',
}) => {
  const isCancelled = currentStatus === 'Cancelada';
  const currentIndex = isCancelled ? -1 : STATIONS.indexOf(currentStatus);

  if (compact) {
    if (isCancelled) {
      return (
        <div className={`inline-flex items-center gap-1.5 font-mono text-xs ${className}`}>
          <Stamp label="CANCELADA" variant="cancelada" size="xs" />
        </div>
      );
    }

    return (
      <div className={`inline-flex items-center gap-1 font-mono text-[11px] ${className}`} title={`Status: ${currentStatus}`}>
        {STATIONS.map((st, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          return (
            <div key={st} className="flex items-center">
              <span
                className={`w-4 h-4 rounded-[1px] flex items-center justify-center text-[9px] font-bold border transition-colors ${
                  isCurrent
                    ? 'bg-almox-sinal text-almox-tinta border-almox-tinta ring-1 ring-almox-tinta'
                    : isDone
                    ? 'bg-almox-tinta text-almox-papel border-almox-tinta'
                    : 'bg-almox-papel-2 text-almox-aco border-almox-linha'
                }`}
              >
                {idx + 1}
              </span>
              {idx < STATIONS.length - 1 && (
                <span
                  className={`w-1.5 h-0.5 ${
                    idx < currentIndex ? 'bg-almox-tinta' : 'bg-almox-linha'
                  }`}
                />
              )}
            </div>
          );
        })}
        <span className="ml-1.5 font-sans font-semibold text-xs text-almox-tinta uppercase">
          {currentStatus}
        </span>
      </div>
    );
  }

  // Full 5-station Track with mechanical blueprint look
  return (
    <div className={`relative bg-almox-papel-2 border-2 border-almox-tinta p-4 select-none ${className}`}>
      {isCancelled && (
        <div className="absolute inset-0 bg-almox-papel-2/80 backdrop-blur-[1px] z-10 flex items-center justify-center">
          <Stamp label="SOLICITAÇÃO CANCELADA" variant="cancelada" size="lg" angle={-4} />
        </div>
      )}

      {/* Top Track Label */}
      <div className="flex items-center justify-between mb-3 text-[10px] font-mono uppercase tracking-widest text-almox-aco">
        <div className="flex items-center gap-1.5">
          <Icon name="package" size={14} className="text-almox-tinta" />
          <span className="font-bold text-almox-tinta">TRILHO DE TRAMITAÇÃO (ESTAÇÕES 01 A 05)</span>
        </div>
        <span>ETAPA ATUAL: <strong className="text-almox-tinta">{currentStatus}</strong></span>
      </div>

      {/* The 5 Stations */}
      <div className="grid grid-cols-5 gap-2 relative">
        {/* Background connector line */}
        <div className="absolute top-5 left-6 right-6 h-0.5 bg-almox-linha -z-0 pointer-events-none" />
        <div
          className="absolute top-5 left-6 h-0.5 bg-almox-tinta -z-0 transition-all duration-300 pointer-events-none"
          style={{
            width: `${Math.max(0, Math.min(100, (currentIndex / 4) * 100))}%`,
          }}
        />

        {STATIONS.map((station, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;

          return (
            <div
              key={station}
              onClick={() => onSelectStation && onSelectStation(station)}
              className={`relative z-10 flex flex-col items-center text-center group ${
                onSelectStation ? 'cursor-pointer' : ''
              }`}
            >
              {/* Station Number Node */}
              <div
                className={`w-10 h-10 rounded-[2px] flex items-center justify-center font-mono font-bold text-xs border-2 transition-all ${
                  isCurrent
                    ? 'bg-almox-sinal text-almox-tinta border-almox-tinta shadow-[2px_2px_0_var(--almox-tinta)] scale-105'
                    : isDone
                    ? 'bg-almox-tinta text-almox-papel border-almox-tinta'
                    : 'bg-almox-papel text-almox-aco border-almox-linha hover:border-almox-aco'
                }`}
              >
                {isDone ? (
                  <Icon name="check" size={16} weight="bold" />
                ) : (
                  <span>0{idx + 1}</span>
                )}
              </div>

              {/* Station Name */}
              <div className="mt-2">
                <span
                  className={`block font-display text-xs uppercase tracking-wider font-bold ${
                    isCurrent
                      ? 'text-almox-tinta underline underline-offset-4'
                      : isDone
                      ? 'text-almox-tinta'
                      : 'text-almox-aco'
                  }`}
                >
                  {station}
                </span>
                <span className="font-mono text-[9px] text-almox-aco uppercase block mt-0.5">
                  {idx === 0 && 'Criação'}
                  {idx === 1 && 'Envio p/ Diretoria'}
                  {idx === 2 && 'Orçamento OK'}
                  {idx === 3 && 'Pedido Emitido'}
                  {idx === 4 && 'Entrada Almox'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
