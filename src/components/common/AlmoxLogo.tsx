import React from 'react';

interface AlmoxLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export const AlmoxLogo: React.FC<AlmoxLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const iconDimensions = {
    sm: 24,
    md: 32,
    lg: 44,
  }[size];

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      {/* Símbolo Geométrico da Prateleira / Caixa Industrial */}
      <svg
        width={iconDimensions}
        height={iconDimensions}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="flex-shrink-0"
      >
        {/* Moldura de Aço Externa */}
        <rect
          x="3"
          y="3"
          width="42"
          height="42"
          rx="4"
          fill="var(--almox-tinta)"
          stroke="var(--almox-tinta)"
          strokeWidth="2"
        />
        {/* Prateleira interna com viga horizontal */}
        <line
          x1="3"
          y1="24"
          x2="45"
          y2="24"
          stroke="var(--almox-papel)"
          strokeWidth="3"
        />
        {/* Divisórias verticais dos nichos */}
        <line
          x1="24"
          y1="3"
          x2="24"
          y2="24"
          stroke="var(--almox-papel)"
          strokeWidth="2.5"
        />
        <line
          x1="17"
          y1="24"
          x2="17"
          y2="45"
          stroke="var(--almox-papel)"
          strokeWidth="2"
        />
        <line
          x1="31"
          y1="24"
          x2="31"
          y2="45"
          stroke="var(--almox-papel)"
          strokeWidth="2"
        />
        {/* Caixa de sinalização amarela (Sinal) na baia superior esquerda */}
        <rect
          x="7"
          y="7"
          width="13"
          height="13"
          rx="1.5"
          fill="var(--almox-sinal)"
        />
        <rect
          x="11"
          y="12"
          width="5"
          height="3"
          rx="0.5"
          fill="var(--almox-tinta)"
        />
        {/* Ficha técnica em papel no nicho superior direito */}
        <rect
          x="28"
          y="8"
          width="13"
          height="11"
          rx="1"
          fill="var(--almox-papel)"
        />
        <line x1="31" y1="12" x2="38" y2="12" stroke="var(--almox-tinta)" strokeWidth="1.5" />
        <line x1="31" y1="15" x2="36" y2="15" stroke="var(--almox-tinta)" strokeWidth="1.5" />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="font-condensed font-bold text-lg sm:text-xl tracking-wider text-almox-tinta uppercase">
            ALMOX
          </span>
          <span className="font-mono text-[9px] tracking-widest text-almox-aco uppercase mt-0.5">
            ALMOXARIFADO TÉCNICO
          </span>
        </div>
      )}
    </div>
  );
};
