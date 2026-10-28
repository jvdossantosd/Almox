import React from 'react';
import { MaterialStockComputed } from '../../types';
import { Gauge } from './Gauge';
import { Icon } from '../common/Icon';

export interface ShelfTagProps {
  item: MaterialStockComputed;
  selected?: boolean;
  onSelect?: (materialId: string) => void;
  onClick?: () => void;
  className?: string;
  showReplenishSuggestion?: boolean;
}

export const ShelfTag: React.FC<ShelfTagProps> = ({
  item,
  selected = false,
  onSelect,
  onClick,
  className = '',
  showReplenishSuggestion = true,
}) => {
  const { material, currentStock, status, suggestedPurchaseQty } = item;
  const isSelected = selected;

  // Cálculo de defasagem (quanto falta para o mínimo)
  const missingQty = Math.max(0, material.minStock - currentStock);

  // SVG de Código de Barras estilizado Code128 com base no código do material
  const renderBarcode = (code: string) => {
    // Gera padrão determinístico de barras a partir do código
    const bars: boolean[] = [];
    for (let i = 0; i < code.length; i++) {
      const charCode = code.charCodeAt(i);
      bars.push(true, (charCode % 2 === 0), (charCode % 3 === 0), true, false);
    }
    // Garante no mínimo 24 barras
    while (bars.length < 28) {
      bars.push(true, false, true, true);
    }

    return (
      <svg
        className="h-5 w-24 flex-shrink-0 text-almox-tinta"
        viewBox="0 0 100 20"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
      >
        {bars.slice(0, 32).map((filled, idx) =>
          filled ? (
            <rect
              key={idx}
              x={idx * 3.1}
              y="0"
              width={idx % 4 === 0 ? "2.2" : "1.4"}
              height="20"
            />
          ) : null
        )}
      </svg>
    );
  };

  return (
    <div
      onClick={onClick}
      className={`relative group bg-almox-papel-2 border-2 border-almox-tinta rounded-almox p-3.5 flex flex-col justify-between shadow-hard transition-all duration-150 cursor-pointer select-none ${
        isSelected
          ? 'ring-2 ring-almox-sinal ring-offset-2 -translate-y-1 rotate-[0.5deg] shadow-hard-lg'
          : 'hover:-translate-y-1 hover:rotate-[0.5deg] hover:shadow-hard-lg'
      } ${className}`}
    >
      {/* Furo Circular de Etiqueta de Prateleira (Top Center/Left) */}
      <div
        className="absolute top-2.5 left-2.5 w-3.5 h-3.5 rounded-full bg-almox-papel border-2 border-almox-tinta shadow-inner z-10"
        title="Furo de fixação na prateleira"
      />

      {/* Selo de Seleção (Check) na cor Sinal */}
      {isSelected && (
        <div className="absolute -top-2.5 -right-2.5 w-7 h-7 bg-almox-sinal border-2 border-almox-tinta rounded-full flex items-center justify-center shadow-hard-sm z-20 animate-in zoom-in-75">
          <Icon name="check" size="sm" className="text-almox-tinta stroke-[3]" />
        </div>
      )}

      {/* Cabeçalho da Etiqueta: Categoria e Código */}
      <div className="pl-6 flex items-start justify-between gap-2 border-b border-almox-linha pb-2 mb-2">
        <div className="flex flex-col">
          <span className="font-mono text-[9px] uppercase tracking-widest text-almox-aco font-semibold truncate max-w-[140px]">
            {material.category || 'GERAL'}
          </span>
          <span className="font-mono font-bold text-xs text-almox-tinta tracking-wider">
            {material.code}
          </span>
        </div>

        {/* Checkbox de seleção rápida ou badge de localização */}
        <div className="flex items-center gap-1.5">
          {onSelect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(material.id);
              }}
              className={`w-5 h-5 border-2 border-almox-tinta rounded-[2px] flex items-center justify-center transition-colors ${
                isSelected ? 'bg-almox-sinal' : 'bg-almox-papel hover:bg-almox-papel-3'
              }`}
              title={isSelected ? 'Desmarcar' : 'Selecionar'}
            >
              {isSelected && <Icon name="check" size="xs" className="text-almox-tinta" />}
            </button>
          )}
          {material.location && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 bg-almox-papel-3 border border-almox-linha text-almox-aco rounded-[1px] uppercase truncate max-w-[80px]">
              {material.location}
            </span>
          )}
        </div>
      </div>

      {/* Corpo: Nome do Material */}
      <div className="my-1">
        <h4
          className="font-condensed font-bold text-base sm:text-lg text-almox-tinta uppercase leading-tight line-clamp-2"
          title={material.name}
        >
          {material.name}
        </h4>
      </div>

      {/* Bloco de Saldo Gigante com Mínimo */}
      <div className="flex items-baseline justify-between my-2 bg-almox-papel-3/50 px-2.5 py-1.5 border border-almox-linha rounded-almox-sm">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-mono font-bold text-2xl sm:text-3xl tabular-nums leading-none ${
              currentStock <= 0
                ? 'text-almox-tinta'
                : status === 'Crítico'
                ? 'text-almox-critico'
                : status === 'Baixo'
                ? 'text-almox-baixo'
                : 'text-almox-tinta'
            }`}
          >
            {currentStock}
          </span>
          <span className="font-mono text-xs uppercase text-almox-aco font-medium">
            {material.unit}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="font-mono text-[10px] text-almox-aco tracking-wide uppercase">
            MÍNIMO
          </span>
          <span className="font-mono font-bold text-xs text-almox-tinta tabular-nums">
            {material.minStock} {material.unit}
          </span>
        </div>
      </div>

      {/* Medidor Segmentado de 10 Células */}
      <div className="my-1.5">
        <Gauge
          currentStock={currentStock}
          minStock={material.minStock}
          status={status}
          showLabels={true}
        />
      </div>

      {/* Rodapé Operacional e Código de Barras */}
      <div className="border-t border-almox-linha pt-2 mt-2 flex items-center justify-between gap-2">
        <div className="flex flex-col">
          {missingQty > 0 ? (
            <span className="font-mono text-[10px] font-bold text-almox-critico tracking-tight">
              FALTAM {missingQty} {material.unit}
            </span>
          ) : (
            <span className="font-mono text-[10px] font-semibold text-almox-ok tracking-tight">
              ESTOQUE REGULAR
            </span>
          )}

          {showReplenishSuggestion && suggestedPurchaseQty > 0 && (
            <span className="font-mono text-[9px] text-almox-aco tracking-tight">
              REPOR {suggestedPurchaseQty} {material.unit}
            </span>
          )}
        </div>

        {/* Código de barras decorativo funcional da etiqueta */}
        <div className="hidden sm:block opacity-75 group-hover:opacity-100 transition-opacity">
          {renderBarcode(material.code)}
        </div>
      </div>
    </div>
  );
};
