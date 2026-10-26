import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInventoryStore, useComputedMaterials } from '../../store/useInventoryStore';
import { useLayoutContext } from '../layout/Layout';
import { formatNumber, formatDate } from '../../lib/formatters';
import { StatusBadge } from './StatusBadge';
import {
  Search,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  ShoppingCart,
  FileText,
  Sliders,
  CornerDownLeft,
  X,
  Plus,
  ClipboardCheck,
  TrendingUp,
} from 'lucide-react';

export const GlobalSearchModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const { openQuickMovement } = useLayoutContext();
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const purchases = useInventoryStore((state) => state.purchases);
  const computedList = useComputedMaterials();

  const computedMap = useMemo(() => {
    return new Map(computedList.map((c) => [c.material.id, c]));
  }, [computedList]);

  // Listener para atalho Ctrl+K / Cmd+K global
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

  // Foco automático no input ao abrir
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Ações de navegação do sistema
  const quickActions = useMemo(() => [
    {
      id: 'action-in',
      title: 'Lançar Entrada de Material',
      subtitle: 'Registrar recebimento ou compra',
      icon: ArrowDownLeft,
      color: 'text-emerald-600 bg-emerald-50',
      action: () => openQuickMovement('IN'),
    },
    {
      id: 'action-out',
      title: 'Lançar Saída de Material',
      subtitle: 'Registrar requisição de consumo ou obra',
      icon: ArrowUpRight,
      color: 'text-amber-600 bg-amber-50',
      action: () => openQuickMovement('OUT'),
    },
    {
      id: 'action-replenish',
      title: 'Painel de Reposição',
      subtitle: 'Ver materiais abaixo do mínimo e compras sugeridas',
      icon: ShoppingCart,
      color: 'text-purple-600 bg-purple-50',
      action: () => navigate('/reposicao'),
    },
    {
      id: 'action-inventory',
      title: 'Contagem de Inventário Físico',
      subtitle: 'Confrontar contagem na prateleira com saldo do sistema',
      icon: ClipboardCheck,
      color: 'text-blue-600 bg-blue-50',
      action: () => navigate('/estoque'),
    },
    {
      id: 'action-new-mat',
      title: 'Cadastrar Novo Material',
      subtitle: 'Adicionar item ao catálogo',
      icon: Plus,
      color: 'text-indigo-600 bg-indigo-50',
      action: () => navigate('/estoque'),
    },
    {
      id: 'action-purchases',
      title: 'Solicitações de Compra',
      subtitle: 'Gerenciar cotações e pedidos de compra',
      icon: FileText,
      color: 'text-rose-600 bg-rose-50',
      action: () => navigate('/compras'),
    },
    {
      id: 'action-reports',
      title: 'Relatórios de Estoque (Posição em R$, ABC, Parados)',
      subtitle: 'Visão executiva, Curva ABC de Pareto e itens sem giro',
      icon: TrendingUp,
      color: 'text-emerald-700 bg-emerald-50',
      action: () => navigate('/relatorios'),
    },
    {
      id: 'action-settings',
      title: 'Configurações do Sistema',
      subtitle: 'Empresa, backup e parâmetros',
      icon: Sliders,
      color: 'text-gray-600 bg-gray-50',
      action: () => navigate('/configuracoes'),
    },
  ], [navigate, openQuickMovement]);

  // Resultados da busca
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();

    // Se busca vazia, mostra ações rápidas
    if (!q) {
      return {
        actions: quickActions,
        materials: [],
        movements: [],
        purchases: [],
      };
    }

    const matchedActions = quickActions.filter(
      (a) => a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
    );

    const matchedMaterials = materials
      .filter((m) => m.active)
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.code.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          (m.location && m.location.toLowerCase().includes(q))
      )
      .slice(0, 6);

    const matchedMovements = movements
      .filter(
        (mov) =>
          mov.document.toLowerCase().includes(q) ||
          mov.counterparty.toLowerCase().includes(q) ||
          mov.responsible.toLowerCase().includes(q) ||
          (mov.notes && mov.notes.toLowerCase().includes(q))
      )
      .slice(0, 4);

    const matchedPurchases = purchases
      .filter(
        (p) =>
          p.number.toLowerCase().includes(q) ||
          p.requester.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          (p.suggestedSupplier && p.suggestedSupplier.toLowerCase().includes(q))
      )
      .slice(0, 4);

    return {
      actions: matchedActions,
      materials: matchedMaterials,
      movements: matchedMovements,
      purchases: matchedPurchases,
    };
  }, [query, quickActions, materials, movements, purchases]);

  // Lista plana de itens clicáveis para navegação por teclado
  const flatItems = useMemo(() => {
    const list: Array<{ id: string; execute: () => void }> = [];

    searchResults.actions.forEach((a) => {
      list.push({ id: a.id, execute: a.action });
    });

    searchResults.materials.forEach((m) => {
      list.push({
        id: `mat-${m.id}`,
        execute: () => {
          navigate(`/movimentacoes?materialId=${m.id}`);
        },
      });
    });

    searchResults.movements.forEach((mov) => {
      list.push({
        id: `mov-${mov.id}`,
        execute: () => {
          navigate(`/movimentacoes?materialId=${mov.materialId}`);
        },
      });
    });

    searchResults.purchases.forEach((p) => {
      list.push({
        id: `pur-${p.id}`,
        execute: () => {
          navigate('/compras');
        },
      });
    });

    return list;
  }, [searchResults, navigate]);

  // Controle de teclado (setas e Enter)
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
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 p-4 transition-all duration-150 animate-in fade-in"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden transform transition-all duration-150 animate-in zoom-in-95 flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Campo de Busca Superior */}
        <div className="p-4 border-b border-gray-100 flex items-center gap-3 bg-white">
          <Search size={20} className="text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Digite para buscar materiais, movimentações, compras ou ações (ex: Bobina, NF-120, Entrada)..."
            className="w-full text-sm sm:text-base placeholder:text-gray-400 text-gray-900 bg-transparent focus:outline-none"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1 rounded-md text-gray-400 hover:text-gray-600"
            >
              <X size={16} />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-bold text-gray-400 bg-gray-100 rounded border border-gray-200">
            ESC
          </kbd>
        </div>

        {/* Lista de Resultados Agrupados com Scroll */}
        <div className="overflow-y-auto p-3 space-y-4 flex-1">
          {/* Ações Rápidas */}
          {searchResults.actions.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider px-3 mb-1.5">
                Ações do Sistema
              </p>
              <div className="space-y-1">
                {searchResults.actions.map((act) => {
                  const itemIndex = flatItems.findIndex((it) => it.id === act.id);
                  const isSelected = itemIndex === selectedIndex;
                  const Icon = act.icon;

                  return (
                    <div
                      key={act.id}
                      onClick={() => {
                        act.action();
                        setIsOpen(false);
                      }}
                      className={`px-3 py-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-purple-50 text-purple-950 font-medium' : 'hover:bg-gray-50 text-gray-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`p-2 rounded-lg ${act.color}`}>
                          <Icon size={16} />
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-semibold">{act.title}</p>
                          <p className="text-[11px] text-gray-400">{act.subtitle}</p>
                        </div>
                      </div>
                      {isSelected && (
                        <CornerDownLeft size={14} className="text-purple-600" />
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
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider px-3 mb-1.5">
                Materiais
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
                      className={`px-3 py-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-purple-50 text-purple-950' : 'hover:bg-gray-50 text-gray-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="p-2 rounded-lg bg-gray-100 text-gray-600">
                          <Package size={16} />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-purple-800">{mat.code}</span>
                            <span className="text-xs sm:text-sm font-semibold text-gray-900">{mat.name}</span>
                          </div>
                          <p className="text-[11px] text-gray-400">
                            {mat.category} {mat.location ? `• Local: ${mat.location}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {comp && (
                          <div className="text-right">
                            <span className="text-xs font-bold text-gray-900 block tabular-nums">
                              {formatNumber(comp.currentStock)} {mat.unit}
                            </span>
                            <StatusBadge status={comp.status} size="sm" />
                          </div>
                        )}
                        {isSelected && (
                          <CornerDownLeft size={14} className="text-purple-600" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Movimentações Encontradas */}
          {searchResults.movements.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider px-3 mb-1.5">
                Movimentações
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
                      className={`px-3 py-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-purple-50 text-purple-950' : 'hover:bg-gray-50 text-gray-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`p-2 rounded-lg ${
                            isEntry ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                          }`}
                        >
                          {isEntry ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-semibold">
                            {isEntry ? 'Entrada' : 'Saída'} • Doc: {mov.document}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            {formatDate(mov.date)} • {mov.counterparty} ({mov.responsible})
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-bold ${isEntry ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {isEntry ? '+' : '-'}{formatNumber(mov.quantity)}
                        </span>
                        {isSelected && (
                          <CornerDownLeft size={14} className="text-purple-600" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Solicitações de Compra Encontradas */}
          {searchResults.purchases.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider px-3 mb-1.5">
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
                      className={`px-3 py-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-purple-50 text-purple-950' : 'hover:bg-gray-50 text-gray-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="p-2 rounded-lg bg-purple-50 text-purple-700">
                          <ShoppingCart size={16} />
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-semibold">
                            {p.number} • {p.requester}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            {formatDate(p.date)} • {p.status} {p.suggestedSupplier ? `• ${p.suggestedSupplier}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-700">
                          {p.items.length} item(ns)
                        </span>
                        {isSelected && (
                          <CornerDownLeft size={14} className="text-purple-600" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {flatItems.length === 0 && (
            <div className="py-12 text-center text-gray-400 text-xs sm:text-sm">
              Nenhum resultado encontrado para &quot;{query}&quot;. Tente buscar por outro código ou termo.
            </div>
          )}
        </div>

        {/* Rodapé com Dicas de Atalhos */}
        <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 font-semibold shadow-xs">
                ↑
              </kbd>{' '}
              <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 font-semibold shadow-xs">
                ↓
              </kbd>{' '}
              Navegar
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-gray-600 font-semibold shadow-xs">
                Enter
              </kbd>{' '}
              Selecionar
            </span>
          </div>
          <span>Pressione ESC para fechar</span>
        </div>
      </div>
    </div>
  );
};
