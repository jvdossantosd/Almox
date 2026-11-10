import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { useLayoutContext } from '../layout/Layout';
import { formatNumber, formatDate } from '../../lib/formatters';
import { StatusBadge } from './StatusBadge';
import { Icon, IconName } from './Icon';

export const GlobalSearchModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { openQuickMovement } = useLayoutContext();
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const purchases = useInventoryStore((state) => state.purchases);
  const computedList = useComputedMaterials();

  const computedMap = useMemo(() => {
    return new Map(computedList.map((c) => [c.material.id, c]));
  }, [computedList]);

  // Listener para atalho Ctrl+K / Cmd+K global, scroll lock e focus trap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Scroll lock e focus trap quando aberto
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleFocusTrap = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && containerRef.current) {
        const focusables = Array.from(
          containerRef.current.querySelectorAll<HTMLElement>(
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

    window.addEventListener('keydown', handleFocusTrap);

    return () => {
      window.removeEventListener('keydown', handleFocusTrap);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Foco automático no input ao abrir
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Ações de sistema pesquisáveis
  const systemActions = useMemo(() => {
    return [
      {
        id: 'act-new-entry',
        title: 'Registrar Entrada de Material',
        subtitle: 'Lançamento com nota fiscal ou fornecedor',
        icon: 'arrow-down' as IconName,
        color: 'bg-almox-ok text-white',
        action: () => openQuickMovement('IN'),
      },
      {
        id: 'act-new-exit',
        title: 'Registrar Saída de Material',
        subtitle: 'Requisição interna ou consumo de setor',
        icon: 'arrow-up' as IconName,
        color: 'bg-almox-saida text-white',
        action: () => openQuickMovement('OUT'),
      },
      {
        id: 'act-stock-table',
        title: 'Abrir Planilha de Estoque',
        subtitle: 'Livro-razão e saldos de todos os itens',
        icon: 'tray' as IconName,
        color: 'bg-almox-papel-3 text-almox-tinta',
        action: () => navigate('/estoque'),
      },
      {
        id: 'act-new-purchase',
        title: 'Criar Solicitação de Compra',
        subtitle: 'Emissão oficial de pedido de suprimentos',
        icon: 'cart' as IconName,
        color: 'bg-almox-sinal text-almox-tinta',
        action: () => navigate('/compras'),
      },
      {
        id: 'act-replenishment',
        title: 'Quadro de Reposição por Prateleiras',
        subtitle: 'Materiais zerados, críticos e baixos',
        icon: 'warning' as IconName,
        color: 'bg-almox-baixo text-white',
        action: () => navigate('/reposicao'),
      },
      {
        id: 'act-reports',
        title: 'Relatórios Executivos & Curva ABC',
        subtitle: 'Posição valorizada e análise Pareto',
        icon: 'file' as IconName,
        color: 'bg-almox-tinta text-almox-papel',
        action: () => navigate('/relatorios'),
      },
      {
        id: 'act-settings',
        title: 'Parâmetros e Backup do Sistema',
        subtitle: 'Configurações de galpão e exportação JSON/Excel',
        icon: 'gear' as IconName,
        color: 'bg-almox-aco text-white',
        action: () => navigate('/configuracoes'),
      },
    ];
  }, [navigate, openQuickMovement]);

  // Filtro inteligente
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filteredActions = systemActions.filter(
      (a) => !q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
    );

    if (!q) {
      return {
        actions: filteredActions,
        materials: materials.filter((m) => m.active).slice(0, 5),
        movements: [],
        purchases: [],
      };
    }

    const filteredMaterials = materials
      .filter(
        (m) =>
          m.active &&
          (m.name.toLowerCase().includes(q) ||
            m.code.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q) ||
            (m.location && m.location.toLowerCase().includes(q)) ||
            (m.defaultSupplier && m.defaultSupplier.toLowerCase().includes(q)))
      )
      .slice(0, 8);

    const filteredMovements = movements
      .filter(
        (mov) =>
          mov.document.toLowerCase().includes(q) ||
          mov.counterparty.toLowerCase().includes(q) ||
          mov.responsible.toLowerCase().includes(q) ||
          (mov.notes && mov.notes.toLowerCase().includes(q))
      )
      .slice(0, 5);

    const filteredPurchases = purchases
      .filter(
        (p) =>
          p.number.toLowerCase().includes(q) ||
          p.requester.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          p.suggestedSupplier.toLowerCase().includes(q) ||
          p.justification.toLowerCase().includes(q)
      )
      .slice(0, 5);

    return {
      actions: filteredActions,
      materials: filteredMaterials,
      movements: filteredMovements,
      purchases: filteredPurchases,
    };
  }, [query, materials, movements, purchases, systemActions]);

  // Lista linear para navegação por setas do teclado
  const flatItems = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'action' | 'material' | 'movement' | 'purchase';
      execute: () => void;
    }> = [];

    searchResults.actions.forEach((act) => {
      items.push({
        id: act.id,
        type: 'action',
        execute: act.action,
      });
    });

    searchResults.materials.forEach((mat) => {
      items.push({
        id: `mat-${mat.id}`,
        type: 'material',
        execute: () => navigate(`/movimentacoes?materialId=${mat.id}`),
      });
    });

    searchResults.movements.forEach((mov) => {
      items.push({
        id: `mov-${mov.id}`,
        type: 'movement',
        execute: () => navigate(`/movimentacoes?materialId=${mov.materialId}`),
      });
    });

    searchResults.purchases.forEach((p) => {
      items.push({
        id: `pur-${p.id}`,
        type: 'purchase',
        execute: () => navigate('/compras'),
      });
    });

    return items;
  }, [searchResults, navigate]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = flatItems[selectedIndex];
      if (current) {
        current.execute();
        setIsOpen(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-16 sm:pt-24 p-4 print:hidden animate-in fade-in duration-150"
      onClick={() => setIsOpen(false)}
    >
      <div
        ref={containerRef}
        className="w-full max-w-2xl bg-almox-papel-2 border-2 border-almox-tinta rounded-almox shadow-hard-lg overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Campo de Busca Superior */}
        <div className="p-4 border-b-2 border-almox-tinta bg-almox-papel-3 flex items-center gap-3">
          <Icon name="search" size="md" className="text-almox-tinta shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Buscar por código, material, NF, setor ou comando..."
            className="w-full text-sm sm:text-base font-mono placeholder:text-almox-aco text-almox-tinta bg-transparent focus:outline-none"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1 rounded-almox-sm text-almox-aco hover:text-almox-tinta"
            >
              <Icon name="close" size="xs" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-mono font-bold text-almox-tinta bg-almox-papel rounded-almox-sm border border-almox-linha">
            ESC
          </kbd>
        </div>

        {/* Lista de Resultados Agrupados */}
        <div className="overflow-y-auto p-3 space-y-4 flex-1">
          {/* Ações Rápidas */}
          {searchResults.actions.length > 0 && (
            <div>
              <p className="text-[10px] font-condensed font-bold text-almox-aco uppercase tracking-wider px-3 mb-1.5">
                Comandos & Navegação Rápida
              </p>
              <div className="space-y-1">
                {searchResults.actions.map((act) => {
                  const itemIndex = flatItems.findIndex((it) => it.id === act.id);
                  const isSelected = itemIndex === selectedIndex;

                  return (
                    <div
                      key={act.id}
                      onClick={() => {
                        act.action();
                        setIsOpen(false);
                      }}
                      className={`px-3 py-2 rounded-almox border flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-almox-sinal text-almox-tinta border-almox-tinta font-bold shadow-hard-sm'
                          : 'border-almox-linha hover:border-almox-tinta bg-almox-papel text-almox-tinta'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`p-1.5 rounded-almox-sm border border-almox-tinta ${act.color}`}>
                          <Icon name={act.icon} size="xs" />
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-condensed font-bold uppercase tracking-wider">
                            {act.title}
                          </p>
                          <p className="text-[10px] font-mono text-almox-aco">{act.subtitle}</p>
                        </div>
                      </div>
                      {isSelected && (
                        <Icon name="arrow-right" size="xs" className="text-almox-tinta" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Materiais Encontrados */}
          {searchResults.materials.length > 0 && (
            <div>
              <p className="text-[10px] font-condensed font-bold text-almox-aco uppercase tracking-wider px-3 mb-1.5">
                Materiais do Almoxarifado
              </p>
              <div className="space-y-1">
                {searchResults.materials.map((mat) => {
                  const itemId = `mat-${mat.id}`;
                  const itemIndex = flatItems.findIndex((it) => it.id === itemId);
                  const isSelected = itemIndex === selectedIndex;
                  const comp = computedMap.get(mat.id);

                  return (
                    <div
                      key={mat.id}
                      onClick={() => {
                        navigate(`/movimentacoes?materialId=${mat.id}`);
                        setIsOpen(false);
                      }}
                      className={`px-3 py-2 rounded-almox border flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-almox-sinal text-almox-tinta border-almox-tinta font-bold shadow-hard-sm'
                          : 'border-almox-linha hover:border-almox-tinta bg-almox-papel text-almox-tinta'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="p-1.5 rounded-almox-sm border border-almox-linha bg-almox-papel-3 text-almox-tinta">
                          <Icon name="package" size="xs" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-almox-tinta">{mat.code}</span>
                            <span className="text-xs sm:text-sm font-condensed font-bold uppercase">{mat.name}</span>
                          </div>
                          <p className="text-[10px] font-mono text-almox-aco">
                            {mat.category} {mat.location ? `• Local: ${mat.location}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {comp && (
                          <div className="text-right">
                            <span className="text-xs font-mono font-bold text-almox-tinta block tabular-nums">
                              {formatNumber(comp.currentStock)} {mat.unit}
                            </span>
                            <StatusBadge status={comp.status} size="sm" />
                          </div>
                        )}
                        {isSelected && (
                          <Icon name="arrow-right" size="xs" className="text-almox-tinta" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Movimentações */}
          {searchResults.movements.length > 0 && (
            <div>
              <p className="text-[10px] font-condensed font-bold text-almox-aco uppercase tracking-wider px-3 mb-1.5">
                Movimentações Recentes
              </p>
              <div className="space-y-1">
                {searchResults.movements.map((mov) => {
                  const itemId = `mov-${mov.id}`;
                  const itemIndex = flatItems.findIndex((it) => it.id === itemId);
                  const isSelected = itemIndex === selectedIndex;
                  const isEntry = mov.type === 'IN';

                  return (
                    <div
                      key={mov.id}
                      onClick={() => {
                        navigate(`/movimentacoes?materialId=${mov.materialId}`);
                        setIsOpen(false);
                      }}
                      className={`px-3 py-2 rounded-almox border flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-almox-sinal text-almox-tinta border-almox-tinta font-bold shadow-hard-sm'
                          : 'border-almox-linha hover:border-almox-tinta bg-almox-papel text-almox-tinta'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`p-1.5 rounded-almox-sm border border-almox-tinta text-white ${
                            isEntry ? 'bg-almox-ok' : 'bg-almox-saida'
                          }`}
                        >
                          <Icon name={isEntry ? 'arrow-down' : 'arrow-up'} size="xs" />
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-condensed font-bold uppercase">
                            {isEntry ? 'Entrada' : 'Saída'} • Doc: {mov.document}
                          </p>
                          <p className="text-[10px] font-mono text-almox-aco">
                            {formatDate(mov.date)} • {mov.counterparty} ({mov.responsible})
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-mono font-bold ${isEntry ? 'text-almox-ok' : 'text-almox-saida'}`}>
                          {isEntry ? '+' : '-'}{formatNumber(mov.quantity)}
                        </span>
                        {isSelected && (
                          <Icon name="arrow-right" size="xs" className="text-almox-tinta" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Compras */}
          {searchResults.purchases.length > 0 && (
            <div>
              <p className="text-[10px] font-condensed font-bold text-almox-aco uppercase tracking-wider px-3 mb-1.5">
                Solicitações de Compra
              </p>
              <div className="space-y-1">
                {searchResults.purchases.map((p) => {
                  const itemId = `pur-${p.id}`;
                  const itemIndex = flatItems.findIndex((it) => it.id === itemId);
                  const isSelected = itemIndex === selectedIndex;

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        navigate('/compras');
                        setIsOpen(false);
                      }}
                      className={`px-3 py-2 rounded-almox border flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-almox-sinal text-almox-tinta border-almox-tinta font-bold shadow-hard-sm'
                          : 'border-almox-linha hover:border-almox-tinta bg-almox-papel text-almox-tinta'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="p-1.5 rounded-almox-sm border border-almox-tinta bg-almox-sinal text-almox-tinta">
                          <Icon name="cart" size="xs" />
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-condensed font-bold uppercase">
                            {p.number} • {p.requester}
                          </p>
                          <p className="text-[10px] font-mono text-almox-aco">
                            {formatDate(p.date)} • {p.status} {p.suggestedSupplier ? `• ${p.suggestedSupplier}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-almox-tinta">
                          {p.items.length} item(ns)
                        </span>
                        {isSelected && (
                          <Icon name="arrow-right" size="xs" className="text-almox-tinta" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {flatItems.length === 0 && (
            <div className="py-12 text-center text-almox-aco font-mono text-xs sm:text-sm">
              Nenhum registro localizado para &quot;{query}&quot;. Tente outro código ou descrição.
            </div>
          )}
        </div>

        {/* Rodapé com Dicas de Teclado */}
        <div className="px-4 py-2.5 bg-almox-papel-3 border-t-2 border-almox-tinta flex items-center justify-between text-[11px] font-mono text-almox-aco select-none">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 bg-almox-papel border border-almox-linha rounded-[2px] text-almox-tinta font-bold">
                ↑
              </kbd>{' '}
              <kbd className="px-1.5 py-0.5 bg-almox-papel border border-almox-linha rounded-[2px] text-almox-tinta font-bold">
                ↓
              </kbd>{' '}
              Navegar
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-almox-papel border border-almox-linha rounded-[2px] text-almox-tinta font-bold">
                Enter
              </kbd>{' '}
              Selecionar
            </span>
          </div>
          <span>ESC para fechar</span>
        </div>
      </div>
    </div>
  );
};
