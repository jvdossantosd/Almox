# EstoqueLite - Sistema Web de Controle de Estoque de Materiais (v2.0)

Software web profissional para **Controle de Estoque de Materiais**, 100% em português do Brasil, com interface moderna inspirada na estrutura visual e produtiva do ERP SIGE Lite.

Projetado com arquitetura **offline-first & PWA**: opera 100% no cliente sem dependência obrigatória de servidor remoto, persistindo dados com integridade no navegador (`localStorage` com Zustand) e exportando/importando dados via backup JSON e planilhas Excel (.xlsx).

---

## 🎨 Identidade Visual e Experiência do Usuário

- **Barra lateral de ícones:** fixa à esquerda, expande suavemente no hover exibindo os rótulos de navegação. No mobile/tablet, converte-se em menu acessível e gaveta lateral.
- **Faixa superior corporativa roxa (`#5B21B6`):** nome do sistema, barra de pesquisa global instantânea (`Ctrl+K`), indicadores de status em tempo real (*"Salvo automaticamente"*, indicador dinâmico *Online/Offline*) e atalhos rápidos.
- **Barra de atalhos operacionais (`#3B1F6E`):** 5 botões de acesso ágil em qualquer tela:
  1. **Nova Entrada:** abre modal ágil de lançamento com preview em tempo real.
  2. **Nova Saída:** validação de saldo com bloqueio de estoque negativo.
  3. **Materiais:** navega para a Planilha de Estoque geral.
  4. **Solicitar Compra:** inicia nova solicitação oficial com sugestões automáticas.
  5. **Reposição:** contador dinâmico de itens em criticidade com score de urgência.
- **Design Tokens & Acessibilidade:**
  - Tipografia contábil com suporte universal a `tabular-nums` e `font-mono`.
  - Conformidade com `@media (prefers-reduced-motion)`.
  - Feedback interativo com toasts reversíveis (**Desfazer / Undo**).

---

## 📐 Regras de Negócio e Fórmulas Matemáticas

### 1. Fonte Única da Verdade para o Saldo (Derivação Contábil)
O saldo **nunca** é digitado ou editado manualmente no cadastro:
$$\text{Saldo Atual} = \text{Estoque Inicial} + \sum \text{Entradas} - \sum \text{Saídas}$$
- Total de Entradas: soma de movimentações do tipo `IN`.
- Total de Saídas: soma de movimentações do tipo `OUT`.

### 2. Classificação de Status de Risco ($r = \frac{\text{Saldo Atual}}{\text{Estoque Mínimo}}$)
- **Sem controle:** Estoque Mínimo $= 0 \implies \text{Status OK}$
- **Zerado:** $\text{Saldo} \le 0$
- **Crítico:** $r \le 0,5$ (saldo menor ou igual a 50% do mínimo)
- **Baixo:** $0,5 < r \le 1,0$ (saldo menor ou igual ao mínimo)
- **OK:** $r > 1,0$

### 3. Reposição Inteligente e Análise de Consumo
- **Consumo Médio Histórico:** Calculado nas janelas móveis de 30, 60 e 90 dias, desconsiderando ajustes de balanço e entradas:
  $$\text{Taxa de Consumo Diário} = \frac{\text{Saídas Reais do Período}}{\text{Dias do Período}}$$
- **Dias de Cobertura:** Projeção matemática do tempo até o esgotamento do estoque:
  $$\text{Dias de Cobertura} = \frac{\text{Saldo Atual}}{\text{Taxa Diária}}$$
- **Score de Urgência:** Classificação automática em `Esgotado`, `Crítico < 7d`, `Atenção < 15d` e `OK`.
- **Sugestão de Compra Parametrizável:** Sugere a quantidade necessária para cobrir a demanda pelo horizonte desejado (15, 30, 45 ou 60 dias).

### 4. Bloqueios de Segurança
- **Saídas Maiores que o Saldo:** Bloqueadas preventivamente com mensagem de erro clara, a menos que o parâmetro "Permitir saldo negativo" esteja habilitado nas Configurações.
- **Exclusão de Entradas Antigas:** Bloqueada caso a remoção do lançamento cause saldo negativo em qualquer ponto da série temporal subsequente (`canDeleteMovement`).
- **Validação de Unidades:**
  - `un`, `cx`, `pç`: aceitam estritamente quantidades inteiras.
  - `kg`, `m`, `L`: aceitam valores decimais com vírgula ou ponto pt-BR.

### 5. Análise de Curva ABC (Classificação de Pareto)
Classifica o estoque com base no valor monetário imobilizado ($\text{Saldo Atual} \times \text{Custo Unitário}$):
- **Classe A:** Materiais de maior valor acumulado (até 80% do valor total).
- **Classe B:** Materiais de valor intermediário (de 80% a 95% do valor total).
- **Classe C:** Materiais de baixo valor agregado (95% a 100% do valor total).

### 6. Inventário Físico e Contagem Cega
- Interface dedicada de conferência física com cálculo automático de diferença (+ Sobra, - Falta, 0 Bateu).
- Aplicação em lote com geração de lançamentos de `AJUSTE_BALANCO`.
- Emissão de folha de contagem impressa para o almoxarife sem revelar o saldo do sistema.

### 7. Solicitações de Compra Inteligentes
- **Agrupamento por Fornecedor:** Agrupa materiais críticos pelo fornecedor padrão e gera pedidos segmentados em um clique.
- **Copiar Resumo:** Formata a cotação pronta com emojis para envio rápido pelo WhatsApp ou e-mail.
- **Recebimento Automatizado:** Ao marcar como "Recebida", o sistema oferece o lançamento automático das entradas no estoque.

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
- **Node.js LTS** (v18, v20 ou superior)
- **NPM**

### Instalação
```bash
# Clone ou entre no diretório do projeto
cd "c:\Users\pesca\Documents\Software de Controle de Estoque"

# Instale as dependências
npm install
```

### Executar em Desenvolvimento
```bash
npm run dev
```
Acesse no seu navegador: `http://localhost:5173`

### Executar a Suíte de Testes Automatizados
```bash
npm test
```
*Executa os **39 testes automatizados** com Vitest, cobrindo o motor de cálculos, parsing decimal, fusos horários, regras de exclusão, importação/exportação de planilhas Excel, benchmark de volumetria e teste E2E do ciclo de vida completo.*

### Compilar para Produção (Typecheck + Bundling)
```bash
npm run build
```

### Visualizar a Versão de Produção
```bash
npm run preview
```
Acesse no seu navegador: `http://localhost:4173`

---

## 📂 Estrutura de Pastas

```
├── public/
│   ├── icon.svg                 # Ícone corporativo do PWA
│   ├── manifest.webmanifest     # Manifesto de instalação da aplicação web
│   └── sw.js                    # Service Worker com cache offline Stale-While-Revalidate
├── docs/
│   └── screenshots/             # Capturas de tela e PDFs de impressão nas 3 resoluções
├── src/
│   ├── types/
│   │   └── index.ts             # Interfaces TypeScript (Material, Movement, PurchaseRequest, AuditEntry, etc.)
│   ├── lib/
│   │   ├── calculations.ts      # Funções puras: saldo O(M+N), status, reposição inteligente, curva ABC, itens parados
│   │   ├── calculations.test.ts # 35 testes unitários e benchmark de alta volumetria
│   │   ├── excel.ts             # Exportação/importação profissional com SheetJS (.xlsx)
│   │   ├── excel.test.ts        # 3 testes de parsing e integridade de planilhas
│   │   ├── e2e.test.ts          # Teste ponta a ponta (E2E) do ciclo de vida completo
│   │   ├── formatters.ts        # Formatação pt-BR: moeda (R$), datas locais (dd/mm/aaaa) e parser de vírgula
│   │   └── utils.ts             # Utilitários de classes CSS (clsx + twMerge)
│   ├── store/
│   │   └── useInventoryStore.ts # Gerenciamento reativo com Zustand, persistência versionada e trilha de auditoria
│   ├── components/
│   │   ├── ui/                  # Biblioteca de componentes base reutilizáveis
│   │   │   ├── Button.tsx, Card.tsx, Badge.tsx, Input.tsx, Select.tsx, Table.tsx, Tabs.tsx, EmptyState.tsx, Skeleton.tsx
│   │   ├── common/              # Modais, Diálogos, ErrorBoundary, Busca Global (Ctrl+K) e Trilha de Auditoria
│   │   ├── layout/              # TopHeader (com status PWA), Sidebar retrátil, Layout e Atalhos rápidos
│   │   ├── inventory/           # Cadastro de material, movimento rápido e visão de inventário físico
│   │   └── movements/           # Formulário de movimentação, lançamento em lote e Ficha Kardex
│   └── pages/                   # Telas com carregamento assíncrono (React.lazy)
│       ├── DashboardPage.tsx    # Painel executivo com KPIs e gráfico temporal dos últimos 6 meses
│       ├── InventoryPage.tsx    # Planilha de Estoque com paginação, filtros e aba de inventário físico
│       ├── MovementsPage.tsx    # Ficha de Movimentação em 3 abas (Lançar, Kardex e Histórico com lote)
│       ├── PurchasePage.tsx     # Solicitação de Compra A4 com agrupamento por fornecedor e cópia para WhatsApp
│       ├── ReplenishmentPage.tsx# Reposição com dias de cobertura e sugestões inteligentes
│       ├── ReportsPage.tsx      # Relatórios Executivos (Posição R$, Curva ABC, Itens Parados, Extrato)
│       └── SettingsPage.tsx     # Parâmetros de estoque, backup/restore JSON, Excel e trilha de auditoria
├── AUDITORIA.md                 # Relatório detalhado de diagnóstico, matriz de problemas e evidências
├── CHANGELOG.md                 # Histórico completo de versões e alterações
└── vite.config.ts               # Configuração do Vite com code-splitting e testes
```

---

## ⚡ Performance e Capacidade Corporativa

O EstoqueLite foi projetado para alta volumetria:
- **Benchmark Real:** Processamento de **2.000 materiais $\times$ 20.000 movimentações em apenas 28,37 ms** ($O(M + N)$).
- **Code-Splitting Inteligente:** Bibliotecas pesadas (`xlsx`, `recharts`) são carregadas sob demanda, mantendo o bundle inicial leve (~110 kB).
- **Offline-First:** O sistema continua funcionando normalmente mesmo sem conexão com a internet, sincronizando os dados localmente.

---

## 🖨️ Impressão e Relatórios A4

Todas as emissões contam com folhas estilizadas para padrão **A4**:
- Menus, botões, modais e seletores são ocultados automaticamente (`@media print`).
- Cabeçalhos de tabela repetem-se nas quebras de página.
- Áreas formais de assinatura para Solicitante, Almoxarife e Auditoria.
