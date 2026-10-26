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
  <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-3">
    <div className="w-8 h-8 border-3 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
    <span className="text-xs font-semibold text-gray-500 tracking-wide uppercase">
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
                <Suspense fallback={<PageLoadingFallback />}>
                  <DashboardPage />
                </Suspense>
              }
            />
            <Route
              path="planilha"
              element={
                <Suspense fallback={<PageLoadingFallback />}>
                  <InventoryPage />
                </Suspense>
              }
            />
            <Route
              path="movimentacoes"
              element={
                <Suspense fallback={<PageLoadingFallback />}>
                  <MovementsPage />
                </Suspense>
              }
            />
            <Route
              path="compras"
              element={
                <Suspense fallback={<PageLoadingFallback />}>
                  <PurchasePage />
                </Suspense>
              }
            />
            <Route
              path="reposicao"
              element={
                <Suspense fallback={<PageLoadingFallback />}>
                  <ReplenishmentPage />
                </Suspense>
              }
            />
            <Route
              path="relatorios"
              element={
                <Suspense fallback={<PageLoadingFallback />}>
                  <ReportsPage />
                </Suspense>
              }
            />
            <Route
              path="configuracoes"
              element={
                <Suspense fallback={<PageLoadingFallback />}>
                  <SettingsPage />
                </Suspense>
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
