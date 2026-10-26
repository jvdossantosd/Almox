import React, { useState, useRef } from 'react';
import { useInventoryStore } from '../store/useInventoryStore';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { AuditTrailModal } from '../components/common/AuditTrailModal';
import { parseLocaleNumber, formatDateTime } from '../lib/formatters';
import {
  Save,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  Building,
  Sliders,
  FolderPlus,
  Truck,
  Plus,
  X,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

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
  const [systemName, setSystemName] = useState(settings.systemName);
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [replenishFactor, setReplenishFactor] = useState(
    settings.replenishFactor.toString()
  );
  const [allowNegativeStock, setAllowNegativeStock] = useState(
    settings.allowNegativeStock
  );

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

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const factorNum = parseLocaleNumber(replenishFactor, 2);
    updateSettings({
      systemName: systemName.trim() || 'EstoqueLite',
      companyName: companyName.trim() || 'Minha Empresa',
      replenishFactor: Math.max(1, factorNum),
      allowNegativeStock,
    });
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
    a.download = `EstoqueLite_Backup_${new Date().toISOString().slice(0, 10)}.json`;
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
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-150">
      {/* Cabeçalho */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
            Configurações do Sistema
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Personalização da empresa, regras de estoque, categorias e backup completo
          </p>
        </div>
      </div>

      {/* Seção 1: Dados Gerais e Regras de Negócio */}
      <form onSubmit={handleSaveGeneral} className="bg-white p-6 rounded-2xl shadow-sige border border-gray-100 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <Building className="text-sige-purple w-5 h-5" />
          <h2 className="text-base font-bold text-gray-900 font-display">
            Identidade da Empresa e Regras do Estoque
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Nome do Sistema
            </label>
            <input
              type="text"
              value={systemName}
              onChange={(e) => setSystemName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Nome da Empresa (exibido nos documentos)
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Fator de Reposição (múltiplo do estoque mínimo)
            </label>
            <input
              type="number"
              step="0.5"
              min="1"
              value={replenishFactor}
              onChange={(e) => setReplenishFactor(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 font-medium"
              required
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Fórmula da compra sugerida: (Mínimo × Fator) − Saldo Atual
            </p>
          </div>

          <div className="flex flex-col justify-center">
            <label className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-100/70 transition-colors">
              <input
                type="checkbox"
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
                className="w-4 h-4 text-sige-purple rounded border-gray-300 focus:ring-purple-500"
              />
              <div>
                <span className="text-xs sm:text-sm font-bold text-gray-800 block">
                  Permitir saldo de estoque negativo
                </span>
                <span className="text-[11px] text-gray-500 block">
                  Se desativado, o sistema bloqueia qualquer saída maior que o saldo.
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <button
            type="submit"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sige-purple hover:bg-purple-800 text-white font-semibold text-xs sm:text-sm shadow-md transition-colors"
          >
            <Save size={16} />
            <span>Salvar Parâmetros</span>
          </button>
        </div>
      </form>

      {/* Seção 2: Categorias e Fornecedores */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Categorias */}
        <div className="bg-white p-6 rounded-2xl shadow-sige border border-gray-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100 mb-4">
              <FolderPlus className="text-sige-purple w-5 h-5" />
              <h2 className="text-base font-bold text-gray-900 font-display">
                Categorias de Materiais
              </h2>
            </div>

            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder="Nova categoria..."
                className="flex-1 px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-500"
                onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
              />
              <button
                type="button"
                onClick={handleAddCategory}
                className="px-3 py-2 bg-sige-purple text-white rounded-xl text-xs font-semibold hover:bg-purple-800 flex items-center gap-1"
              >
                <Plus size={14} />
                <span>Adicionar</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-1">
              {settings.categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-medium"
                >
                  <span>{cat}</span>
                  {settings.categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(cat)}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Fornecedores */}
        <div className="bg-white p-6 rounded-2xl shadow-sige border border-gray-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100 mb-4">
              <Truck className="text-sige-purple w-5 h-5" />
              <h2 className="text-base font-bold text-gray-900 font-display">
                Fornecedores Cadastrados
              </h2>
            </div>

            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newSup}
                onChange={(e) => setNewSup(e.target.value)}
                placeholder="Novo fornecedor..."
                className="flex-1 px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-500"
                onKeyDown={(e) => e.key === 'Enter' && handleAddSupplier()}
              />
              <button
                type="button"
                onClick={handleAddSupplier}
                className="px-3 py-2 bg-sige-purple text-white rounded-xl text-xs font-semibold hover:bg-purple-800 flex items-center gap-1"
              >
                <Plus size={14} />
                <span>Adicionar</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-1">
              {settings.suppliers.map((sup) => (
                <span
                  key={sup}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 text-xs font-medium border border-purple-100"
                >
                  <span>{sup}</span>
                  {settings.suppliers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSupplier(sup)}
                      className="text-purple-400 hover:text-red-600"
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Seção 3: Backup, Restauração e Dados de Exemplo */}
      <div className="bg-white p-6 rounded-2xl shadow-sige border border-gray-100 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <Sliders className="text-sige-purple w-5 h-5" />
          <h2 className="text-base font-bold text-gray-900 font-display">
            Backup, Restauração e Manutenção de Dados
          </h2>
        </div>

        <p className="text-xs text-gray-500">
          Como este software funciona 100% no navegador (sem necessidade de servidor), você pode fazer download de todos os seus dados em formato JSON para salvar no seu computador e restaurar a qualquer momento.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {/* Exportar JSON */}
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center justify-center gap-2 p-3.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs sm:text-sm font-semibold transition-colors"
          >
            <Download size={16} className="text-sige-purple" />
            <span>Exportar Backup (JSON)</span>
          </button>

          {/* Importar JSON */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportJSON}
            accept=".json"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 p-3.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs sm:text-sm font-semibold transition-colors"
          >
            <Upload size={16} className="text-blue-600" />
            <span>Restaurar Backup (JSON)</span>
          </button>

          {/* Restaurar Dados de Exemplo */}
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="flex items-center justify-center gap-2 p-3.5 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-purple-900 text-xs sm:text-sm font-semibold transition-colors"
          >
            <RefreshCw size={16} className="text-purple-700" />
            <span>Carregar Dados Exemplo</span>
          </button>

          {/* Apagar Tudo (Dupla confirmação) */}
          <button
            type="button"
            onClick={() => setClearConfirmOpen1(true)}
            className="flex items-center justify-center gap-2 p-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs sm:text-sm font-semibold transition-colors"
          >
            <Trash2 size={16} className="text-red-600" />
            <span>Apagar Todos os Dados</span>
          </button>
        </div>
      </div>

      {/* Governança e Trilha de Auditoria */}
      <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-purple-100 text-purple-700">
              <ShieldCheck size={20} />
            </span>
            <h3 className="text-base font-bold text-gray-900 font-display">
              Trilha de Auditoria e Rastreabilidade
            </h3>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Consulte os registros imutáveis de quem cadastrou, movimentou ou alterou registros no sistema.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAuditModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors shrink-0"
        >
          <ShieldCheck size={16} />
          <span>Ver Trilha de Auditoria</span>
        </button>
      </div>

      {/* Modal da Trilha de Auditoria */}
      <AuditTrailModal
        isOpen={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
      />

      {/* Confirmação 1: Restaurar Dados de Exemplo */}
      <ConfirmDialog
        isOpen={resetConfirmOpen}
        title="Restaurar Dados de Exemplo"
        message="Deseja recarregar o banco de dados demonstrativo com os 15 materiais dos últimos 6 meses (incluindo os itens de referência do SIGE Lite)? Suas alterações não salvas serão substituídas."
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
          title="Prévia do Backup de Dados (JSON)"
          subtitle="Verifique as informações do arquivo antes de restaurar o banco de dados"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Versão do Formato:</span>
                <span className="font-mono font-bold text-purple-900">{jsonPreviewData.version || '1.0'}</span>
              </div>
              {jsonPreviewData.exportedAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 font-medium">Data de Exportação:</span>
                  <span className="font-medium text-gray-800">{formatDateTime(jsonPreviewData.exportedAt)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Total de Materiais:</span>
                <span className="font-bold text-gray-900 tabular-nums">{jsonPreviewData.materialsCount} itens</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Histórico de Movimentações:</span>
                <span className="font-bold text-gray-900 tabular-nums">{jsonPreviewData.movementsCount} lançamentos</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Solicitações de Compra:</span>
                <span className="font-bold text-gray-900 tabular-nums">{jsonPreviewData.purchasesCount} documentos</span>
              </div>
            </div>

            <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200 leading-relaxed">
              <strong>Atenção:</strong> A restauração irá substituir os registros atuais do sistema pelos dados deste arquivo. Recomendamos fazer um backup antes se houver dados não salvos.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setJsonPreviewData(null)}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmJSONRestore}
                className="flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sige-purple hover:bg-purple-800 rounded-xl shadow-md transition-colors"
              >
                <CheckCircle2 size={16} />
                <span>Confirmar Restauração</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
