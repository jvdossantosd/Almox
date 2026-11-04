import React, { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const MovementsPage = lazy(() =>
  import('./pages/MovementsPage').then((m) => ({ default: m.MovementsPage }))
);
const PurchasePage = lazy(() =>
  import('./pages/PurchasePage').then((m) => ({ default: m.PurchasePage }))
);
const ReplenishmentPage = lazy(() =>
  import('./pages/ReplenishmentPage').then((m) => ({ default: m.ReplenishmentPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const PageLoadingFallback: React.FC = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-3 animate-in fade-in duration-100">
    <div className="w-8 h-8 border-2 border-almox-linha border-t-almox-tinta rounded-full animate-spin" />
    <span className="text-xs font-mono font-bold text-almox-aco tracking-wider uppercase">
      Carregando tela...
    </span>
  </div>
);

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route
              index
              element={
                <ErrorBoundary routeMode routeName="Painel">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <DashboardPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            {/* Rota principal de Estoque */}
            <Route
              path="estoque"
              element={
                <ErrorBoundary routeMode routeName="Estoque">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <InventoryPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            {/* Alias retrocompatível com links legados da versão anterior */}
            <Route path="planilha" element={<Navigate to="/estoque" replace />} />

            <Route
              path="movimentacoes"
              element={
                <ErrorBoundary routeMode routeName="Movimentações">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <MovementsPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            <Route
              path="compras"
              element={
                <ErrorBoundary routeMode routeName="Compras">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <PurchasePage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            <Route
              path="reposicao"
              element={
                <ErrorBoundary routeMode routeName="Reposição">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <ReplenishmentPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            <Route
              path="relatorios"
              element={
                <ErrorBoundary routeMode routeName="Relatórios">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <ReportsPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            <Route
              path="configuracoes"
              element={
                <ErrorBoundary routeMode routeName="Configurações">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <SettingsPage />
                  </Suspense>
                </ErrorBoundary>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </ErrorBoundary>
  );
};

export default App;
