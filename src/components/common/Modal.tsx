import React, { useEffect, useRef } from 'react';
import { Icon } from './Icon';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    // Salvar elemento focado antes de abrir o modal
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    // Travar scroll da página de fundo (Scroll Lock)
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focar o primeiro elemento interativo dentro do modal
    const focusTimer = setTimeout(() => {
      if (modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          focusables[0]?.focus();
        }
      }
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      // Focus Trap com a tecla Tab
      if (e.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      // Restaurar foco ao elemento que acionou o modal
      previouslyFocusedRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4 print:hidden animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        className={`w-full ${maxWidthClass} bg-almox-papel-2 rounded-almox border-2 border-almox-tinta shadow-hard-lg overflow-hidden transform transition-all duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho Técnico do Modal */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b-2 border-almox-tinta bg-almox-papel-3 select-none">
          <div className="flex flex-col">
            <h3 className="font-condensed font-bold text-lg sm:text-xl text-almox-tinta uppercase tracking-wider">
              {title}
            </h3>
            {subtitle && (
              <p className="font-mono text-xs text-almox-aco mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-almox-sm border-2 border-almox-tinta bg-almox-papel-2 hover:bg-almox-sinal text-almox-tinta flex items-center justify-center transition-colors shadow-hard-sm active:translate-x-[1px] active:translate-y-[1px]"
            title="Fechar (Esc)"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
