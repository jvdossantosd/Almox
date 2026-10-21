# EstoqueLite - Sistema Web de Controle de Estoque de Materiais

Software web completo para **Controle de Estoque de Materiais**, 100% em português do Brasil, com interface moderna inspirada na estrutura visual e produtiva do ERP SIGE Lite.

Projetado com arquitetura **offline-first** (sem necessidade de backend): todos os dados são persistidos diretamente no navegador (`localStorage` com Zustand) e exportáveis/importáveis via backup JSON e planilhas Excel (.xlsx).

---

## 🎨 Identidade Visual e Experiência do Usuário (SIGE Lite)

- **Barra lateral fixa à esquerda:** estreita (apenas ícones), expande suavemente no hover exibindo os rótulos de navegação. No celular/tablet, converte-se em menu inferior acessível e gaveta lateral.
- **Faixa superior roxa (`#5B21B6`):** nome do sistema, indicadores de status em tempo real (*"Salvo automaticamente"*, *"Modo offline"*) e atalhos de configurações.
- **Barra de atalhos rápidos roxo escuro (`#3B1F6E`):** 5 botões de acesso rápido:
  1. **Nova Entrada:** abre modal ágil de lançamento com preview em tempo real.
  2. **Nova Saída:** validação de saldo e bloqueio de estoque negativo.
  3. **Materiais:** navega para a Planilha de Estoque geral.
  4. **Solicitar Compra:** inicia nova solicitação oficial.
  5. **Reposição:** exibe contador dinâmico de itens em alerta.
- **Paleta de cores semântica:**
  - Roxo Primário: `#5B21B6` | Roxo Escuro: `#3B1F6E` | Roxo Claro: `#EDE9FE`
  - Fundo: `#F5F5FA` | Texto: `#1F2937`
  - Verde (Entrada / Status OK): `#22C55E`
  - Laranja (Saída): `#F97316`
  - Azul (Saldo Total): `#3B82F6`
  - Amarelo (Estoque Baixo): `#F59E0B`
  - Vermelho (Estoque Crítico): `#EF4444`
  - Vermelho Escuro (Estoque Zerado): `#991B1B`

---

## 📐 Regras de Negócio e Fórmulas

1. **Fonte Única da Verdade para o Saldo:**
   - O saldo **nunca** é digitado ou editado manualmente.
   $$\text{Saldo Atual} = \text{Estoque Inicial} + \sum \text{Entradas} - \sum \text{Saídas}$$
2. **Classificação de Status ($r = \frac{\text{Saldo Atual}}{\text{Estoque Mínimo}}$):**
   - **Sem controle:** Estoque Mínimo $= 0 \implies \text{Status OK}$
   - **Zerado:** $\text{Saldo} \le 0$
   - **Crítico:** $r \le 0,5$ (saldo menor ou igual à metade do mínimo)
   - **Baixo:** $0,5 < r \le 1,0$ (saldo menor ou igual ao mínimo)
   - **OK:** $r > 1,0$
3. **Quantidade Sugerida de Compra:**
   $$\text{Qtd Sugerida} = \lceil (\text{Estoque Mínimo} \times \text{Fator de Reposição}) - \text{Saldo Atual} \rceil$$
   *(Fator padrão: 2x o estoque mínimo, ajustável nas configurações)*
4. **Bloqueio de Saldo Negativo:**
   - Saídas maiores que o saldo são bloqueadas preventivamente com mensagem clara de erro (a menos que a opção "Permitir saldo negativo" esteja ativada nas Configurações).
5. **Casas Decimais por Unidade:**
   - `un`, `cx`, `pç`: aceitam estritamente números inteiros.
   - `kg`, `m`, `L`: aceitam valores decimais com vírgula.
6. **Ajuste de Balanço / Inventário:**
   - O usuário informa a contagem física real; o sistema calcula a diferença e gera automaticamente uma movimentação de entrada (sobra) ou saída (perda/falta) identificada como ajuste.
7. **Recebimento de Solicitação de Compra:**
   - Ao alterar o status de uma solicitação para **Recebida**, o sistema oferece a opção de dar entrada automática em lote no estoque para todos os itens solicitados.

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
- **Node.js LTS** (v18+ ou v20+)
- **NPM**

### Instalação
```bash
# Clone ou acerte o diretório do projeto
cd "c:\Users\pesca\Documents\Software de Controle de Estoque"

# Instale as dependências
npm install
```

### Executar em Desenvolvimento
```bash
npm run dev
```
Acesse no seu navegador: `http://localhost:5173`

### Executar Testes Unitários
```bash
npm test
```
*Executa os testes automatizados com Vitest cobrindo 100% das regras de cálculo de saldo, status, sugestão de compras e validação de unidades.*

### Compilar para Produção
```bash
npm run build
```

---

## 📂 Estrutura de Pastas

```
src/
├── types/
│   └── index.ts                 # Interfaces TypeScript (Material, Movement, PurchaseRequest, Settings)
├── lib/
│   ├── calculations.ts          # Funções puras: saldo, status, sugestão de compra, validações
│   ├── calculations.test.ts     # 14 testes unitários com Vitest
│   ├── formatters.ts            # Formatações pt-BR: moeda (R$), datas (dd/mm/aaaa), números
│   └── excel.ts                 # Exportação e importação de planilhas Excel (.xlsx) com SheetJS
├── data/
│   └── initialData.ts           # 15 materiais dos últimos 6 meses com dados de referência do SIGE Lite
├── store/
│   └── useInventoryStore.ts     # Gerenciamento de estado reativo com Zustand e persistência LocalStorage
├── components/
│   ├── layout/
│   │   ├── TopHeader.tsx        # Faixa superior roxa com status e indicadores
│   │   ├── QuickShortcuts.tsx   # Barra de atalhos rápidos roxo escuro (5 botões)
│   │   ├── Sidebar.tsx          # Barra lateral estreita expansível no hover + mobile bar
│   │   └── Layout.tsx           # Layout geral do sistema
│   ├── common/
│   │   ├── StatusBadge.tsx      # Badges com ícones e textos
│   │   ├── Modal.tsx            # Modal acessível com foco e backdrop
│   │   ├── ConfirmDialog.tsx    # Diálogo de confirmação para ações críticas
│   │   └── Toast.tsx            # Feedback visual flutuante
│   ├── inventory/
│   │   ├── MaterialFormModal.tsx # Cadastro e edição de materiais
│   │   └── QuickMovementModal.tsx # Mini formulário de entrada e saída rápida
│   ├── movements/
│   │   ├── MovementForm.tsx     # Aba Lançar com preview dinâmico e ajuste de balanço
│   │   ├── KardexCard.tsx       # Aba Ficha do Material (Kardex A4 com assinaturas)
│   │   └── MovementHistory.tsx  # Aba Histórico geral com filtros e exclusão
│   └── dashboard/
│       └── AnimatedCounter.tsx  # Animação suave de contagem nos números de KPI
└── pages/
    ├── DashboardPage.tsx        # Painel inicial em 2 colunas com gráfico Recharts
    ├── InventoryPage.tsx        # Planilha de Estoque com edição inline de mínimo
    ├── MovementsPage.tsx        # Ficha de Movimentação em 3 abas
    ├── PurchasePage.tsx         # Solicitação de Compra modelo A4 e fluxo de status
    ├── ReplenishmentPage.tsx    # Painel visual de reposição com cards e gráficos
    └── SettingsPage.tsx         # Parâmetros, categorias, fornecedores e backup JSON
```

---

## 🖨️ Impressão e Exportação A4

Todas as telas que geram relatórios ou documentos oficiais contam com folhas formatadas para impressão limpa em folha **A4**:
- Menus, barras laterais e botões de ação são automaticamente ocultados (`@media print`).
- Quebras de página inteligentes evitam que linhas de tabelas sejam cortadas ao meio.
- Áreas de assinaturas para o Solicitante, Almoxarife e Auditoria.

---

## 🛡️ Dados de Exemplo Incluídos

Na primeira abertura, o sistema já inicia populado com os **6 itens de referência** solicitados com seus saldos e estoques mínimos exatos:
1. **Pilha Recarregável Marca:** Saldo 5 / Mínimo 50 *(Crítico)*
2. **Carregador de Celular:** Saldo 17 / Mínimo 65 *(Crítico)*
3. **Caixa de Som Bluetooth:** Saldo 12 / Mínimo 150 *(Crítico)*
4. **Mouse para Notebook:** Saldo 4 / Mínimo 23 *(Crítico)*
5. **Mousepad:** Saldo 2 / Mínimo 10 *(Crítico)*
6. **Película de Celular:** Saldo 6 / Mínimo 20 *(Crítico)*
*(Além de outros 9 materiais variados, incluindo itens OK, zerado e exatamente no mínimo).*
