import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { recordDiagnosticError } from './lib/storage';

// Handlers globais de observabilidade para erros de runtime e promessas rejeitadas
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    recordDiagnosticError(event.error || event.message, 'window.onerror');
  });

  window.addEventListener('unhandledrejection', (event) => {
    recordDiagnosticError(event.reason || 'Unhandled Promise Rejection', 'unhandledrejection');
  });
}

// Fontes locais para funcionamento offline (Almoxarifado)
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans-condensed/600.css';
import '@fontsource/ibm-plex-sans-condensed/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';

// PWA Service Worker Registration
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Falha no registro do Service Worker PWA:', err);
    });
  });
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
