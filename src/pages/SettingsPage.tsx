import React, { useState, useRef, useEffect } from 'react';
import { useInventoryStore } from '../store/useInventoryStore';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { AuditTrailModal } from '../components/common/AuditTrailModal';
import { parseLocaleNumber, formatDateTime } from '../lib/formatters';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/common/Icon';
import {
  getDiagnosticErrors,
  clearDiagnosticErrors,
  getStorageUsage,
  listQuarantineSnapshots,
  restoreFromQuarantine,
  DiagnosticError,
} from '../lib/storage';

export const SettingsPage: React.FC = () => {
  const settings = useInventoryStore((state) => state.settings);
  const updateSettings = useInventoryStore((state) => state.updateSettings);
  const addCategory = useInventoryStore((state) => state.addCategory);
  const addSupplier = useInventoryStore((state) => state.addSupplier);
  const exportDataAsJSON = useInventoryStore((state) => state.exportDataAsJSON);
  const importDataFromJSON = useInventoryStore((state) => state.importDataFromJSON);
  const resetToExampleData = useInventoryStore((state) => state.resetToExampleData);
  const clearAllData = useInventoryStore((state) => state.clearAllData);
  const showToast = useInventoryStore((state) => state.showToast);

  // Formulário de Configurações
  const [systemName, setSystemName] = useState(settings.systemName || 'Almox');
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [replenishFactor, setReplenishFactor] = useState(
    settings.replenishFactor.toString()
  );
  const [allowNegativeStock, setAllowNegativeStock] = useState(
    settings.allowNegativeStock
  );

  // Tema
  const [currentTheme, setCurrentTheme] = useState<'dia' | 'noite'>('dia');

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setCurrentTheme(isDark ? 'noite' : 'dia');
  }, []);

  const handleSelectTheme = (theme: 'dia' | 'noite') => {
    setCurrentTheme(theme);
    if (theme === 'noite') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('almox-theme', 'dark');
      showToast('Tema Noite ativado (alto contraste escuro).', 'info');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('almox-theme', 'light');
      showToast('Tema Dia ativado (papel industrial).', 'info');
    }
  };

  // Gestão de Categorias e Fornecedores
  const [newCat, setNewCat] = useState('');
  const [newSup, setNewSup] = useState('');

  // Modais de Confirmação
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [clearConfirmOpen1, setClearConfirmOpen1] = useState(false);
  const [clearConfirmOpen2, setClearConfirmOpen2] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  // Pré-visualização de Backup JSON
  const [jsonPreviewData, setJsonPreviewData] = useState<{
    rawContent: string;
    version?: string;
    materialsCount: number;
    movementsCount: number;
    purchasesCount: number;
    exportedAt?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Diagnóstico e Telemetria SRE
  const [diagnosticErrors, setDiagnosticErrors] = useState<DiagnosticError[]>([]);
  const [storageUsage, setStorageUsage] = useState({
    bytes: 0,
    kb: 0,
    mb: 0,
    itemCount: 0,
    quotaPercent: 0,
    isNearQuota: false,
  });
  const [quarantineSnapshots, setQuarantineSnapshots] = useState<{ key: string; date: string; sizeBytes: number }[]>([]);
  const [quarantineToRestore, setQuarantineToRestore] = useState<string | null>(null);

  const refreshDiagnostics = () => {
    setDiagnosticErrors(getDiagnosticErrors());
    setStorageUsage(getStorageUsage());
    setQuarantineSnapshots(listQuarantineSnapshots());
  };

  useEffect(() => {
    refreshDiagnostics();
  }, []);

  const handleClearErrors = () => {
    clearDiagnosticErrors();
    refreshDiagnostics();
    showToast('Histórico de erros de diagnóstico limpo com sucesso!', 'info');
  };

  const handleConfirmRestoreQuarantine = () => {
    if (!quarantineToRestore) return;
    const ok = restoreFromQuarantine(quarantineToRestore);
    if (ok) {
      showToast('Dados restaurados da quarentena com sucesso! Recarregando sistema...', 'success');
      setQuarantineToRestore(null);
      setTimeout(() => window.location.reload(), 600);
    } else {
      showToast('Falha ao restaurar dados da quarentena selecionada.', 'error');
      setQuarantineToRestore(null);
    }
  };

  const handleCopyDiagnosticReport = () => {
    const report = {
      app: 'Almox',
      appVersion: '1.0.0',
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
      storage: {
        totalEstimatedKB: storageUsage.kb,
        totalEstimatedMB: storageUsage.mb,
        keysCount: storageUsage.itemCount,
      },
      counts: {
        materials: useInventoryStore.getState().materials.length,
        movements: useInventoryStore.getState().movements.length,
        purchases: useInventoryStore.getState().purchases.length,
        auditLogs: useInventoryStore.getState().auditLogs.length,
      },
      settings: {
        companyName: settings.companyName,
        allowNegativeStock: settings.allowNegativeStock,
        replenishFactor: settings.replenishFactor,
      },
      recentErrorsCount: diagnosticErrors.length,
      recentErrors: diagnosticErrors,
    };

    const text = JSON.stringify(report, null, 2);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Relatório de diagnóstico copiado com sucesso!', 'success'),
        () => showToast('Não foi possível copiar automaticamente.', 'error')
      );
    } else {
      showToast('Área de transferência não suportada neste navegador.', 'info');
    }
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const factorNum = parseLocaleNumber(replenishFactor, 2);
    updateSettings({
      systemName: systemName.trim() || 'Almox',
      companyName: companyName.trim() || 'TechLog Soluções & Materiais Ltda.',
      replenishFactor: Math.max(1, factorNum),
      allowNegativeStock,
    });
    showToast('Configurações do Almox salvas com sucesso!', 'success');
  };

  const handleAddCategory = () => {
    if (newCat.trim()) {
      addCategory(newCat.trim());
      setNewCat('');
    }
  };

  const handleRemoveCategory = (cat: string) => {
    const updated = settings.categories.filter((c) => c !== cat);
    updateSettings({ categories: updated });
    showToast(`Categoria "${cat}" removida.`, 'info');
  };

  const handleAddSupplier = () => {
    if (newSup.trim()) {
      addSupplier(newSup.trim());
      setNewSup('');
    }
  };

  const handleRemoveSupplier = (sup: string) => {
    const updated = settings.suppliers.filter((s) => s !== sup);
    updateSettings({ suppliers: updated });
    showToast(`Fornecedor "${sup}" removido.`, 'info');
  };

  const handleExportJSON = () => {
    const jsonStr = exportDataAsJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Almox_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Arquivo de backup JSON gerado com sucesso!');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        if (!parsed.materials || !Array.isArray(parsed.materials)) {
          showToast('Arquivo JSON inválido: nenhum material encontrado.', 'error');
          return;
        }

        setJsonPreviewData({
          rawContent: content,
          version: parsed.version || '1.0',
          materialsCount: parsed.materials.length,
          movementsCount: Array.isArray(parsed.movements) ? parsed.movements.length : 0,
          purchasesCount: Array.isArray(parsed.purchases) ? parsed.purchases.length : 0,
          exportedAt: parsed.exportedAt,
        });
      } catch {
        showToast('Falha ao processar arquivo JSON. Verifique se o arquivo não está corrompido.', 'error');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmJSONRestore = () => {
    if (!jsonPreviewData) return;
    const res = importDataFromJSON(jsonPreviewData.rawContent);
    if (!res.success) {
      showToast(res.error || 'Erro ao importar backup.', 'error');
    }
    setJsonPreviewData(null);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Cabeçalho */}
      <PageHeader
        title="CONFIGURAÇÕES GERAIS"
        subtitle="IDENTIDADE DO ALMOXARIFADO, PARÂMETROS, TEMA DIA/NOITE E MANUTENÇÃO"
        stamp="SISTEMA"
      />

      {/* Seção 1: Dados Gerais e Regras de Negócio */}
      <form onSubmit={handleSaveGeneral} noValidate className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card space-y-5">
        <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-3 font-mono">
          <div className="flex items-center gap-2">
            <Icon name="gear" size={18} className="text-almox-tinta" />
            <h2 className="font-display font-bold text-sm sm:text-base text-almox-tinta uppercase tracking-tight">
              01. IDENTIDADE E REGRAS DE ESTOQUE
            </h2>
          </div>
          <span className="text-[10px] text-almox-aco uppercase">PARÂMETROS CONTÁBEIS</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Nome do Sistema (Título na Barra)
            </label>
            <input
              type="text"
              value={systemName}
              onChange={(e) => setSystemName(e.target.value)}
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta font-bold text-sm text-almox-tinta focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Nome da Empresa (Exibido nos Documentos A4)
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta font-sans font-medium text-xs text-almox-tinta focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
              Fator de Reposição (Múltiplo do Estoque Mínimo)
            </label>
            <input
              type="number"
              step="0.5"
              min="1"
              value={replenishFactor}
              onChange={(e) => setReplenishFactor(e.target.value)}
              className="w-full h-9 px-3 bg-almox-papel border border-almox-tinta font-bold text-sm text-almox-tinta tabular-nums focus:outline-none"
              required
            />
            <p className="text-[10px] text-almox-aco mt-1 uppercase">
              Fórmula da compra sugerida: (Mínimo × Fator) − Saldo Atual
            </p>
          </div>

          <div className="flex flex-col justify-center">
            <label className="flex items-center gap-3 p-3 bg-almox-papel border border-almox-linha cursor-pointer hover:border-almox-tinta transition-colors">
              <input
                type="checkbox"
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
                className="w-4 h-4 text-almox-tinta rounded-none border-almox-tinta focus:ring-0"
              />
              <div>
                <span className="font-display text-xs font-bold text-almox-tinta uppercase block">
                  Permitir Saldo Negativo
                </span>
                <span className="text-[11px] text-almox-aco block font-sans">
                  Se desativado, o sistema bloqueia qualquer saída maior que o saldo contábil.
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-almox-linha">
          <Button
            type="submit"
            variant="primary"
            size="md"
            icon="check"
          >
            SALVAR PARÂMETROS
          </Button>
        </div>
      </form>

      {/* Seção 2: Tema Visual (Dia vs Noite) */}
      <div className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-3 font-mono">
          <div className="flex items-center gap-2">
            <Icon name="sun" size={18} className="text-almox-tinta" />
            <h2 className="font-display font-bold text-sm sm:text-base text-almox-tinta uppercase tracking-tight">
              02. TEMA VISUAL DO ALMOXARIFADO
            </h2>
          </div>
          <span className="text-[10px] text-almox-aco uppercase">CONTRASTE AA GARANTIDO</span>
        </div>

        <p className="text-xs text-almox-aco font-mono">
          Selecione a iluminação de trabalho. Ambas as paletas foram projetadas para máxima legibilidade técnica sem gradientes nem sombras suaves.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          {/* Opção Tema Dia */}
          <div
            onClick={() => handleSelectTheme('dia')}
            className={`p-4 border-2 cursor-pointer transition-all ${
              currentTheme === 'dia'
                ? 'border-almox-tinta bg-[#F1EEE6] shadow-[3px_3px_0_var(--almox-tinta)]'
                : 'border-almox-linha bg-[#F1EEE6]/60 hover:border-almox-aco'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-xs uppercase tracking-wider text-[#181714]">
                TEMA DIA (PADRÃO)
              </span>
              <Icon name="sun" size={16} className="text-[#181714]" />
            </div>
            <p className="text-[11px] text-[#66645C] font-mono leading-relaxed">
              Fundo papel (#F1EEE6), superfícies claras (#FBFAF6), tipografia e linhas em tinta (#181714).
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded-[1px] bg-[#F1EEE6] border border-[#181714]" title="Papel" />
              <span className="w-5 h-5 rounded-[1px] bg-[#FBFAF6] border border-[#181714]" title="Papel 2" />
              <span className="w-5 h-5 rounded-[1px] bg-[#181714]" title="Tinta" />
              <span className="w-5 h-5 rounded-[1px] bg-[#FFD21F] border border-[#181714]" title="Sinal" />
            </div>
          </div>

          {/* Opção Tema Noite */}
          <div
            onClick={() => handleSelectTheme('noite')}
            className={`p-4 border-2 cursor-pointer transition-all ${
              currentTheme === 'noite'
                ? 'border-almox-tinta bg-[#141311] text-[#F1EEE6] shadow-[3px_3px_0_var(--almox-sinal)]'
                : 'border-almox-linha bg-[#141311]/90 text-[#F1EEE6]/70 hover:border-almox-aco'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-xs uppercase tracking-wider text-[#F1EEE6]">
                TEMA NOITE (ESCURO)
              </span>
              <Icon name="moon" size={16} className="text-[#FFD21F]" />
            </div>
            <p className="text-[11px] text-[#A39F93] font-mono leading-relaxed">
              Fundo carvão (#141311), superfícies escuras (#1E1D1A), texto claro (#F1EEE6) com acentos clareados.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded-[1px] bg-[#141311] border border-[#34322C]" title="Fundo Escuro" />
              <span className="w-5 h-5 rounded-[1px] bg-[#1E1D1A] border border-[#34322C]" title="Superfície Escura" />
              <span className="w-5 h-5 rounded-[1px] bg-[#F1EEE6]" title="Texto Claro" />
              <span className="w-5 h-5 rounded-[1px] bg-[#FFD21F] border border-[#141311]" title="Sinal Amarelo" />
            </div>
          </div>
        </div>
      </div>

      {/* Seção 3: Categorias e Fornecedores */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Categorias */}
        <div className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-3 mb-4 font-mono">
              <div className="flex items-center gap-2">
                <Icon name="tag" size={16} className="text-almox-tinta" />
                <h2 className="font-display font-bold text-sm text-almox-tinta uppercase tracking-tight">
                  03. CATEGORIAS DE MATERIAIS
                </h2>
              </div>
              <span className="text-[10px] text-almox-aco">{settings.categories.length} ITENS</span>
            </div>

            <div className="flex gap-2 mb-4 font-mono text-xs">
              <input
                type="text"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder="Nova categoria..."
                className="flex-1 h-9 px-3 bg-almox-papel border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddCategory}
                icon="plus"
              >
                INCLUIR
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-1 font-mono text-xs">
              {settings.categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-almox-papel border border-almox-linha text-almox-tinta text-xs font-semibold"
                >
                  <span>{cat}</span>
                  {settings.categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(cat)}
                      className="text-almox-aco hover:text-almox-status-critico"
                      title={`Remover categoria ${cat}`}
                    >
                      <Icon name="close" size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Fornecedores */}
        <div className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-3 mb-4 font-mono">
              <div className="flex items-center gap-2">
                <Icon name="package" size={16} className="text-almox-tinta" />
                <h2 className="font-display font-bold text-sm text-almox-tinta uppercase tracking-tight">
                  04. FORNECEDORES CADASTRADOS
                </h2>
              </div>
              <span className="text-[10px] text-almox-aco">{settings.suppliers.length} ITENS</span>
            </div>

            <div className="flex gap-2 mb-4 font-mono text-xs">
              <input
                type="text"
                value={newSup}
                onChange={(e) => setNewSup(e.target.value)}
                placeholder="Novo fornecedor..."
                className="flex-1 h-9 px-3 bg-almox-papel border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                onKeyDown={(e) => e.key === 'Enter' && handleAddSupplier()}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddSupplier}
                icon="plus"
              >
                INCLUIR
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-1 font-mono text-xs">
              {settings.suppliers.map((sup) => (
                <span
                  key={sup}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-almox-papel border border-almox-linha text-almox-tinta text-xs font-semibold"
                >
                  <span>{sup}</span>
                  {settings.suppliers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSupplier(sup)}
                      className="text-almox-aco hover:text-almox-status-critico"
                      title={`Remover fornecedor ${sup}`}
                    >
                      <Icon name="close" size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Seção 4: Backup, Restauração e Manutenção */}
      <div className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-3 font-mono">
          <div className="flex items-center gap-2">
            <Icon name="archive" size={18} className="text-almox-tinta" />
            <h2 className="font-display font-bold text-sm sm:text-base text-almox-tinta uppercase tracking-tight">
              05. BACKUP, RESTAURAÇÃO E MANUTENÇÃO DE DADOS
            </h2>
          </div>
          <span className="text-[10px] text-almox-aco uppercase">OFFLINE FIRST</span>
        </div>

        <p className="text-xs text-almox-aco font-mono">
          Este sistema opera 100% no navegador (offline-first). Exporte cópias de segurança em JSON regularmente para salvar todos os materiais, movimentações e solicitações no disco rígido.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {/* Exportar JSON */}
          <Button
            variant="secondary"
            size="md"
            onClick={handleExportJSON}
            icon="download"
          >
            EXPORTAR BACKUP (JSON)
          </Button>

          {/* Importar JSON */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportJSON}
            accept=".json"
            className="hidden"
          />
          <Button
            variant="secondary"
            size="md"
            onClick={() => fileInputRef.current?.click()}
            icon="upload"
          >
            RESTAURAR BACKUP (JSON)
          </Button>

          {/* Restaurar Dados de Exemplo */}
          <Button
            variant="outline"
            size="md"
            onClick={() => setResetConfirmOpen(true)}
            icon="undo"
          >
            DADOS DE EXEMPLO
          </Button>

          {/* Apagar Tudo */}
          <Button
            variant="ghost"
            size="md"
            onClick={() => setClearConfirmOpen1(true)}
            icon="trash"
            className="text-almox-status-critico hover:bg-red-50"
          >
            APAGAR TUDO
          </Button>
        </div>
      </div>

      {/* Seção 5: Governança e Trilha de Auditoria */}
      <div className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card flex flex-col sm:flex-row items-center justify-between gap-4 font-mono">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-widest text-almox-aco">
              RASTREAMENTO DE OPERAÇÕES
            </span>
          </div>
          <h3 className="font-display font-bold text-base text-almox-tinta uppercase tracking-tight">
            06. TRILHA DE AUDITORIA E LOG CONTÁBIL
          </h3>
          <p className="text-xs text-almox-aco mt-0.5 font-sans">
            Consulte os registros imutáveis de quem cadastrou, movimentou ou alterou registros no almoxarifado.
          </p>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={() => setAuditModalOpen(true)}
          icon="file"
          className="shrink-0"
        >
          VER TRILHA DE AUDITORIA
        </Button>
      </div>

      {/* Seção 7: Diagnóstico do Sistema & Telemetria SRE */}
      <div className="bg-almox-papel-2 border-2 border-almox-tinta p-5 sm:p-6 shadow-card font-mono space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-almox-tinta pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-bold tracking-widest text-almox-aco">
                CONFIABILIDADE & SUPORTE TÉCNICO
              </span>
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg text-almox-tinta uppercase tracking-tight">
              07. DIAGNÓSTICO DO SISTEMA & TELEMETRIA SRE
            </h3>
            <p className="text-xs text-almox-aco mt-0.5 font-sans">
              Métricas de memória, armazenamento do navegador e logs de erros não-fatais capturados.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={refreshDiagnostics}
              icon="undo"
              title="Atualizar leituras de diagnóstico"
            >
              ATUALIZAR
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleCopyDiagnosticReport}
              icon="clipboard"
              title="Copiar relatório completo de suporte em formato JSON"
            >
              COPIAR RELATÓRIO
            </Button>
          </div>
        </div>

        {/* Aviso de Quota de Armazenamento se >= 70% */}
        {storageUsage.isNearQuota && (
          <div className="p-3 bg-amber-500/10 border-2 border-almox-status-baixo text-almox-tinta text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold text-almox-status-baixo uppercase">
              <Icon name="warning" className="w-4 h-4 text-almox-status-baixo" />
              <span>ALERTA DE CAPACIDADE: QUOTA DE ARMAZENAMENTO EM {storageUsage.quotaPercent}%</span>
            </div>
            <p className="font-sans leading-relaxed">
              O armazenamento local do navegador atingiu {storageUsage.mb} MB de ~5.00 MB estimados.
              Para evitar perda de dados por bloqueio de quota do navegador, exporte um backup JSON imediatamente
              ou utilize a opção de limpeza de dados após o backup.
            </p>
          </div>
        )}

        {/* Métricas do Ambiente */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-almox-papel border border-almox-linha p-3 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-almox-aco block">VERSÃO DO APP</span>
            <span className="font-bold text-sm text-almox-tinta">v1.0.0</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-almox-aco block">SCHEMA DO BANCO</span>
            <span className="font-bold text-sm text-almox-tinta">v1 (Monotônico)</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-almox-aco block">USO STORAGE</span>
            <span className="font-bold text-sm text-almox-tinta">
              {storageUsage.kb} KB ({storageUsage.quotaPercent}%)
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-almox-aco block">ERROS REGISTRADOS</span>
            <span className={`font-bold text-sm ${diagnosticErrors.length > 0 ? 'text-almox-critico' : 'text-almox-ok'}`}>
              {diagnosticErrors.length} / 50
            </span>
          </div>
        </div>

        {/* Quarentena de Dados (Recuperação de Emergência) */}
        {quarantineSnapshots.length > 0 && (
          <div className="border border-almox-status-baixo/40 bg-amber-50/20 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase text-almox-tinta flex items-center gap-1.5">
                <Icon name="package" className="w-3.5 h-3.5 text-almox-status-baixo" />
                CÓPIAS EM QUARENTENA ({quarantineSnapshots.length} DE NO MÁXIMO 3):
              </span>
              <span className="text-[10px] text-almox-aco uppercase font-mono">BACKUP AUTOMÁTICO DE SEGURANÇA</span>
            </div>
            <div className="divide-y divide-almox-linha border border-almox-linha bg-almox-papel">
              {quarantineSnapshots.map((snap) => (
                <div key={snap.key} className="p-2 flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] font-bold text-almox-tinta block">{snap.key}</span>
                    <span className="text-[10px] text-almox-aco block">
                      Criado em: {new Date(snap.date).toLocaleString('pt-BR')} • {(snap.sizeBytes / 1024).toFixed(1)} KB
                    </span>
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    icon="undo"
                    onClick={() => setQuarantineToRestore(snap.key)}
                    title="Restaurar banco para o estado salvo nesta quarentena"
                  >
                    RESTAURAR
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lista dos Últimos Erros Registrados */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-almox-tinta uppercase">
              ÚLTIMAS OCORRÊNCIAS CAPTURADAS ({diagnosticErrors.length}):
            </span>
            {diagnosticErrors.length > 0 && (
              <button
                onClick={handleClearErrors}
                className="text-[11px] font-bold text-almox-critico hover:underline uppercase"
              >
                Limpar Logs
              </button>
            )}
          </div>

          {diagnosticErrors.length === 0 ? (
            <div className="p-4 bg-almox-papel border border-dashed border-almox-linha text-center text-xs text-almox-aco">
              ✓ NENHUM ERRO OU CRASH REGISTRADO NESTA SESSÃO. O SISTEMA ESTÁ OPERANDO DE FORMA ESTÁVEL.
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto border border-almox-tinta divide-y divide-almox-linha bg-almox-papel text-xs">
              {diagnosticErrors.map((err) => (
                <div key={err.id} className="p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-almox-aco">
                    <span className="font-bold text-almox-critico uppercase">[{err.source || 'Runtime'}]</span>
                    <span>{new Date(err.timestamp).toLocaleTimeString('pt-BR')} ({new Date(err.timestamp).toLocaleDateString('pt-BR')})</span>
                  </div>
                  <p className="font-mono text-almox-tinta break-words">{err.message}</p>
                  {err.stack && (
                    <pre className="text-[10px] text-almox-aco overflow-x-auto p-1 bg-almox-papel-2 border border-almox-linha">
                      {err.stack.slice(0, 300)}...
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmação: Restaurar Cópia de Quarentena */}
      <ConfirmDialog
        isOpen={quarantineToRestore !== null}
        title="Restaurar Cópia da Quarentena"
        message={`Deseja restaurar os dados salvos no snapshot "${quarantineToRestore}"? O estado atual do sistema será substituído pelo conteúdo preservado na quarentena.`}
        confirmLabel="Restaurar Quarentena"
        isDestructive={true}
        onConfirm={handleConfirmRestoreQuarantine}
        onCancel={() => setQuarantineToRestore(null)}
      />

      {/* Modal da Trilha de Auditoria */}
      <AuditTrailModal
        isOpen={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
      />

      {/* Confirmação 1: Restaurar Dados de Exemplo */}
      <ConfirmDialog
        isOpen={resetConfirmOpen}
        title="Restaurar Dados de Exemplo"
        message="Deseja recarregar o banco de dados demonstrativo com materiais e movimentações de referência? Os dados atuais não salvos em backup serão substituídos."
        confirmLabel="Restaurar Exemplo"
        isDestructive={false}
        onConfirm={() => {
          resetToExampleData();
          setResetConfirmOpen(false);
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />

      {/* Confirmação 1 de 2: Apagar Tudo */}
      <ConfirmDialog
        isOpen={clearConfirmOpen1}
        title="ATENÇÃO: Apagar Todos os Dados (Etapa 1 de 2)"
        message="Esta ação irá apagar todos os materiais cadastrados, histórico de movimentações e solicitações de compra armazenadas no seu navegador. Deseja continuar para a confirmação final?"
        confirmLabel="Prosseguir para Confirmação"
        isDestructive={true}
        onConfirm={() => {
          setClearConfirmOpen1(false);
          setClearConfirmOpen2(true);
        }}
        onCancel={() => setClearConfirmOpen1(false)}
      />

      {/* Confirmação 2 de 2: Apagar Tudo (Dupla confirmação) */}
      <ConfirmDialog
        isOpen={clearConfirmOpen2}
        title="CONFIRMAÇÃO FINAL: Apagar Banco de Dados (Etapa 2 de 2)"
        message="Tem absoluta certeza? Todos os registros serão removidos permanentemente do armazenamento local do seu navegador."
        confirmLabel="Sim, Apagar Tudo Definitivamente"
        isDestructive={true}
        onConfirm={() => {
          clearAllData();
          setClearConfirmOpen2(false);
        }}
        onCancel={() => setClearConfirmOpen2(false)}
      />

      {/* Modal de Prévia e Validação do Backup JSON */}
      {jsonPreviewData && (
        <Modal
          isOpen={!!jsonPreviewData}
          onClose={() => setJsonPreviewData(null)}
          title="PRÉVIA DO BACKUP DE DADOS (JSON)"
          subtitle="VALIDE AS INFORMAÇÕES DO ARQUIVO ANTES DE INCORPORAR AO SISTEMA"
          maxWidth="md"
        >
          <div className="space-y-4 font-mono text-xs">
            <div className="p-4 bg-almox-papel border border-almox-tinta space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-almox-aco font-bold uppercase text-[10px]">VERSÃO DO FORMATO:</span>
                <span className="font-bold text-almox-tinta">{jsonPreviewData.version || '1.0'}</span>
              </div>
              {jsonPreviewData.exportedAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-almox-aco font-bold uppercase text-[10px]">DATA DE EXPORTAÇÃO:</span>
                  <span className="font-bold text-almox-tinta">{formatDateTime(jsonPreviewData.exportedAt)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs">
                <span className="text-almox-aco font-bold uppercase text-[10px]">TOTAL DE MATERIAIS:</span>
                <span className="font-bold text-almox-tinta tabular-nums">{jsonPreviewData.materialsCount} ITENS</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-almox-aco font-bold uppercase text-[10px]">HISTÓRICO DE MOVIMENTAÇÕES:</span>
                <span className="font-bold text-almox-tinta tabular-nums">{jsonPreviewData.movementsCount} LANÇAMENTOS</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-almox-aco font-bold uppercase text-[10px]">SOLICITAÇÕES DE COMPRA:</span>
                <span className="font-bold text-almox-tinta tabular-nums">{jsonPreviewData.purchasesCount} DOCUMENTOS</span>
              </div>
            </div>

            <p className="text-xs text-almox-status-baixo font-sans bg-amber-50/60 p-3 border border-almox-status-baixo leading-relaxed">
              <strong>Atenção de integridade:</strong> A restauração irá substituir os registros atuais do sistema pelos dados deste arquivo. Recomendamos fazer um backup antes se houver dados não exportados.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-almox-linha">
              <Button
                variant="ghost"
                size="md"
                onClick={() => setJsonPreviewData(null)}
              >
                CANCELAR
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleConfirmJSONRestore}
                icon="check"
              >
                CONFIRMAR RESTAURAÇÃO
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
