# Changelog - Almox

Todas as alterações notáveis deste projeto estão documentadas neste arquivo, seguindo o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/) e [Semantic Versioning](https://semver.org/lang/pt-BR/).

---

## [3.0.0] - 2026-10-30 (Redesign Visual Almox & Identidade Original)

### 🎨 Identidade Visual "Almoxarifado" & Direção de Arte
- **Eliminação Completa da Herança Visual SIGE Lite e Padrões Genéricos de IA:**
  - Removida a barra lateral estreita roxa, faixa superior roxa cheia e barra escura de atalhos.
  - Eliminados gradientes roxo/azul, glassmorphism, cards brancos com sombras suaves arredondadas e ícones em círculos pastéis.
  - Renomeado integralmente o sistema de "EstoqueLite" para **Almox** (editável nas Configurações com persistência imediata).
- **Conceito Visual "Almoxarifado":**
  - Estética inspirada em sinalização de galpão, etiquetas de prateleira, fichas pautadas de fichário e carimbos mecânicos.
  - Tipografia de cartaz técnica offline via pacotes `@fontsource`:
    - Títulos e rótulos: **IBM Plex Sans Condensed 600** em caixa alta.
    - Texto corrente e corpo: **IBM Plex Sans**.
    - Quantidades, códigos, datas e valores: **IBM Plex Mono** com `tabular-nums` alinhados à direita.
  - Paleta com contraste reforçado (todas as combinações testadas para conformidade WCAG AA):
    - **Dia:** Fundo `papel` (`#F1EEE6`), superfícies `papel-2` (`#FBFAF6`), texto/bordas `tinta` (`#181714`), secundário `aço` (`#66645C`), divisores `linha` (`#D8D3C6`), marca/CTA `sinal` (`#FFD21F`).
    - **Noite:** Fundo `#141311`, superfícies `#1E1D1A`, texto `#F1EEE6`, linha `#34322C`.
    - **Status:** OK `#2F7D4F`, Baixo `#E08A00`, Crítico `#D13B2E`, Zerado com listras diagonais estilo fita zebrada de isolamento.
    - **Fluxo:** Entradas `#2F7D4F` e Saídas `#3F5E8C`.
- **Componentes de Assinatura Exclusivos:**
  - `ShelfTag`: Cartão estilo etiqueta de prateleira física com chanfro recortado, furo passante de arame, código de barras SVG e régua de nível `Gauge` de 10 células.
  - `Stamp`: Carimbo mecânico com borda dupla pontilhada e rotação sutil (-3° a +2°), com estados `APROVADA`, `RECEBIDA`, `CANCELADA`, `URGENTE`.
  - `PurchaseTrack`: Esteira horizontal industrial de 5 estações conectadas por duto técnico (`Rascunho` $\to$ `Enviada` $\to$ `Aprovada` $\to$ `Comprada` $\to$ `Recebida`).
  - `KardexCard`: Ficha de movimentação inspirada em ficha de papel pautado com furos de fichário à esquerda e layout A4 limpo.
  - Botões táteis com chanfro de 4px, borda preta de 1px e sombra dura projetada (`[3px_3px_0_var(--almox-tinta)]`).
  - Ícones padronizados em traço negrito via `@phosphor-icons/react` encapsulados em `Icon.tsx`.

### 📱 Navegação & Layouts
- **Masthead Superior:** Barra assimétrica técnica com logotipo tipo stencil, relógio digital operacional em tempo real, status de conectividade (Online/Offline) e busca rápida `Ctrl+K`.
- **Menu Operacional e Abas:** Abas industriais no topo das páginas e barra de navegação móvel táctil com 5 acessos rápidos no rodapé para telas de 375px.
- **Painel Geral (Dashboard):**
  - Bloco herói assimétrico "HOJE" com contadores tipográficos de alto impacto.
  - Barra única de situação física proporcional (Zerado / Crítico / Baixo / OK).
  - Fila de atendimento prioritária com cartões `ShelfTag` para os itens mais urgentes.
  - Gráfico divergente de fluxo com barras de Entradas vs Saídas e linha fina de saldo líquido.
  - Linha do tempo de movimentações recentes com carimbos visuais.
- **Estoque & Ficha de Kardex:**
  - Tabela estilo livro-razão contábil com borda de 4px no status, micro-régua na coluna de saldo, edição inline com linha tracejada e alternador de densidade (Confortável / Compacto).
- **Reposição Física & Compras:**
  - Painel "Prateleiras de Verdade" simulando vigas de aço com prateleiras de Zerados, Críticos e Baixos.
  - Seleção em lote com barra flutuante para emissão de solicitação de compra em um clique.
- **Relatórios & Configurações:**
  - Curva ABC com gráfico de Pareto industrial.
  - Gerenciamento de categorias e fornecedores com chips técnicos.
  - Alternador de tema Dia/Noite e personalização do nome do sistema.

### 🛡️ Preservação Integral de Engenharia
- Todas as 39 regras de negócio e testes automatizados Vitest permanecem **100% verdes** (39/39 aprovados, benchmark de volumetria de 33ms mantido).
- Zero alterações em contratos de dados, rotas, schemas do `localStorage` ou lógicas da store Zustand.
- Suporte PWA e funcionamento 100% offline preservados com Service Worker atualizado.

---

## [2.0.0] - 2026-10-26 (Auditoria & Evolução Completa)

### 🚀 Adicionado (Evoluções de Produto)
- **Reposição Inteligente com Análise de Consumo:**
  - Cálculo de consumo médio ponderado dos últimos 30, 60 e 90 dias (desconsiderando ajustes de balanço e entradas).
  - Projeção de **dias de cobertura** baseada na taxa diária real de saída.
  - Ordenação dinâmica por score de urgência na tela de Reposição (`Esgotado`, `Crítico < 7d`, `Atenção < 15d`, `OK`).
  - Sugestão de compra parametrizável por dias desejados de cobertura (15, 30, 45, 60 dias).
- **Inventário Físico & Contagem Cega:**
  - Nova aba e interface dedicada `PhysicalInventoryView` na tela de Estoque.
  - Campo "Contado" com cálculo em tempo real de diferença (+ Sobra, - Falta, 0 Bateu).
  - Modal de confirmação com aplicação em lote dos ajustes de balanço no saldo histórico.
  - Layout de impressão A4 para contagem física sem exibir os saldos do sistema (contagem cega).
- **Solicitações de Compra Inteligentes:**
  - Geração automática agrupada por fornecedor ("Gerar por Fornecedor (Auto)"), criando múltiplos pedidos segmentados com um clique.
  - Botão "Copiar Resumo" com texto pronto e formatado com emojis para cotação instantânea por WhatsApp e e-mail.
- **Produtividade & Atalhos Operacionais:**
  - **Busca Global (`Ctrl+K`):** Modal rápido estilo Spotlight para busca instantânea de materiais, atalhos do sistema e filtros.
  - **Lançamento em Lote:** Componente `BatchMovementForm` na tela de Movimentações para lançamento simultâneo de várias linhas.
  - **Leitor de Código de Barras:** Suporte a autofoco e submissão rápida ao pressionar `Enter`.
  - **Desfazer (Undo):** Toast interativo com ação imediata para reverter lançamentos ou exclusões indevidas de movimentações.
- **Relatórios Executivos & Curva ABC:**
  - Nova página completa `ReportsPage` com 4 relatórios corporativos:
    1. *Posição de Estoque Valorizada em R$* com KPIs e custo total.
    2. *Análise de Curva ABC* (Pareto 80/15/5%) com gráfico interativo.
    3. *Itens Parados* (sem saída há X dias com cálculo de capital imobilizado).
    4. *Movimentações por Período* com filtros de data.
  - Exportação dedicada para planilhas Excel (.xlsx) e impressão/PDF para cada relatório.
- **Trilha de Auditoria & PWA Offline:**
  - Registro imutável de logs de auditoria (`AuditTrailModal`) cobrindo cadastros, movimentações, ajustes, exclusões e backups.
  - Suporte completo a Progressive Web App (PWA): `manifest.webmanifest`, ícones e Service Worker com estratégia stale-while-revalidate e funcionamento 100% offline.
  - Indicador dinâmico de status de rede (Online / Offline) em tempo real na barra superior.
- **Design System & Componentes Base:**
  - Biblioteca completa em `src/components/ui/`: `Button`, `Card`, `Badge`, `Input`, `Select`, `Table`, `Tabs`, `EmptyState`, `Skeleton`.
  - Skeletons de carregamento suave e transições discretas.

### 🐛 Corrigido (Bugs P0, P1 e P2)
- **BUG-01 (Vírgula Decimal pt-BR):** Implementado `parseLocaleNumber` para tratar `"1,5"` e `"1.250,50"`, eliminando perdas de casas decimais em itens com unidade fracionável (`kg`, `m`, `L`).
- **BUG-02 (Performance Quadrática O(NxM)):** Substituído o gargalo quadrático por algoritmo linear $O(M + N)$ com agregação em `Map`. Benchmark aprovado com 2.000 materiais e 20.000 movimentações em **28,37 ms**.
- **BUG-03 (Fuso Horário UTC-3):** Corrigido o retrocesso de datas de movimentação no Brasil através de tratamento consistente de string de data local.
- **BUG-04 (Exclusão com Saldo Negativo):** Criada função `canDeleteMovement` para bloquear exclusão de entradas antigas que deixariam o saldo histórico abaixo de zero.
- **BUG-05 (Data de Ajuste de Balanço):** Corrigido formulário de ajuste para respeitar a data selecionada pelo usuário em vez de forçar o timestamp atual.
- **BUG-06 (Duplicação em SC Recebida):** Adicionado controle de entradas já geradas por solicitação, bloqueando duplicidades ao reabrir e receber pedidos.
- **BUG-07 (Bundle Monolítico):** Divisão de rotas com `React.lazy` e `manualChunks` no Vite, reduzindo o bundle de 1.34 MB para ~110 kB.
- **BUG-08 (ErrorBoundary & Store):** Adicionado componente `ErrorBoundary` para proteção contra crash de tela branca e versionamento de store Zustand com migração automática e fallback seguro.
- **BUG-09 (Importação sem Prévia):** Criados modais de pré-visualização e validação com contagem de linhas e causas de rejeição antes de persistir dados de Excel ou JSON.
- **BUG-10 (Gráfico Temporal Fixo):** Gráfico do Dashboard adaptado para renderizar os últimos 6 meses reais calculados a partir da data atual.
- **BUG-11 (Paginação em Listagens):** Adicionada paginação client-side com seletor de 25, 50, 100 itens por página ou Todas as linhas.
- **BUG-12 (Eliminação de `any`):** Base de código 100% tipada com TypeScript estrito, sem nenhum tipo `any`.
- **BUG-13 (Alinhamento Numérico):** Aplicado `tabular-nums` e `font-mono` para alinhamento profissional de colunas financeiras e de quantidade.
- **BUG-14 (Acessibilidade de Movimento):** Adicionada regra `@media (prefers-reduced-motion)` para respeito à preferência de acessibilidade do usuário.
- **BUG-15 (Impressão A4 Limpa):** Ocultados inputs interativos na impressão, gerando relatórios corporativos limpos para arquivamento e assinaturas.

---

## [1.0.0] - 2026-10-21 (Baseline Inicial)
- Versão inicial do sistema EstoqueLite gerada com cadastro básico de materiais, lançamentos de entrada e saída, emissão de solicitações de compra e persistência local via `localStorage`.
