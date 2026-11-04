# Relatório Executivo de Auditoria QA/SRE & Bug Hunt (RELATORIO-SCAN.md)

**Projeto:** Almox — Sistema Web de Controle de Estoque de Materiais  
**Data:** 04 de novembro de 2026  
**Auditor:** Engenharia SRE / QA Sênior  
**Tag Baseline:** `pre-scan`  
**Estado Final da Auditoria:** 100% dos Achados Corrigidos e Validados (54/54 testes passando, typecheck limpo, build de produção verificado).

---

## 1. Sumário Executivo e Métricas Globais

Foi realizado um scan adversarial completo em todas as camadas da aplicação (lógica de negócios, integridade transacional, renderização React, persistência no localStorage, tratamento de exceções, parsing de planilhas Excel e acessibilidade).

### Placar de Severidade e Resolução

| Severidade | Descrição | Encontrados | Corrigidos | Pendentes | Taxa de Resolução |
|---|---|:---:|:---:|:---:|:---:|
| **S0 (Crítico)** | Crash total (tela branca), perda ou corrupção de dados | 2 | 2 | 0 | **100%** |
| **S1 (Alto)** | Quebra de regra de negócio, cálculo incorreto, rota inacessível | 10 | 10 | 0 | **100%** |
| **S2 (Médio)** | Conflito de layout/responsividade, acessibilidade, código órfão | 6 | 6 | 0 | **100%** |
| **S3 (Baixo)** | Polimento cosmético, inconsistência de estilo menor | 0 | 0 | 0 | **100%** |
| **TOTAL** | | **18** | **18** | **0** | **100%** |

---

## 2. Metodologia de Testes e Varredura Adversarial

Para garantir que o sistema não apenas "pareça funcionar", mas seja matematicamente comprovável sob estresse, foram implementadas quatro linhas de defesa automatizadas:

### 2.1. Testes Baseados em Propriedades (Property-Based Testing com `fast-check`)
Arquivo: [`src/lib/invariants.test.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/lib/invariants.test.ts)
- **Invariante 1 & 2:** Para qualquer combinação de saldo inicial (inclusive float negativo ou elevado) e arrays aleatórios de entradas/saídas, o saldo calculado é sempre estritamente finito, nunca resultando em `NaN` ou `Infinity`.
- **Invariante 4 (Comutatividade):** A ordem cronológica de aplicação das movimentações é comutativa em relação ao saldo final consolidado.
- **Invariante 5 (Monotonicidade do Status):** Para qualquer estoque mínimo fixo, aumentos estritamente positivos no saldo físico nunca podem regredir o status de estoque (`Zerado` $\le$ `Crítico` $\le$ `Baixo` $\le$ `OK`).
- **Invariante 6 (Não-negatividade da Compra Sugerida):** A quantidade de reposição sugerida calculada por consumo e estoque mínimo é sempre $\ge 0$.

### 2.2. Teste de Alta Volumetria e Estresse (5.000 Materiais x 100.000 Movimentações)
Arquivo: [`src/lib/stress.test.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/lib/stress.test.ts)
- Processamento em memória de 5.000 materiais com 100.000 movimentações históricas.
- **Resultado Benchmark:** Executado em **~420 ms** (meta estipulada: < 2.000 ms), comprovando a eficiência do algoritmo $O(M + N)$ com índices via `Map`.
- Filtragem e busca instantânea sobre 5.000 registros em **~3.6 ms** (meta: < 200 ms).

### 2.3. Testes Caóticos / Macaco (Monkey Testing com Sementes Fixas)
Arquivo: [`src/lib/monkey.test.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/lib/monkey.test.ts)
- Três baterias pseudo-aleatórias determinísticas com sementes fixas (`10007`, `424242`, `987654`).
- Cada semente dispara **250 mutações caóticas** consecutivas na store do Zustand: inserção de materiais com códigos hostis, strings de 500 caracteres, números negativos, exclusão de lançamentos, geração de solicitações e ajustes físicos.
- Validação contínua de integridade do estado e ausência de exceções não tratadas ao final de cada iteração.

### 2.4. Testes de Regressão de Armazenamento e Excel
Arquivos: [`src/lib/storage.test.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/lib/storage.test.ts) e [`src/lib/excel.test.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/lib/excel.test.ts)
- Proteção contra `QuotaExceededError` no navegador e modo anônimo restrito.
- Quarentena automática de dados corrompidos.
- Prevenção contra injeção de fórmulas CSV/Excel (CWE-1236).
- Resiliência contra buffers corrompidos e planilhas vazias.

---

## 3. Principais Vulnerabilidades Corrigidas

### 3.1. Rota de Estoque Quebrada (BUG-S1-01)
- **Cenário:** O usuário clicava no link "ESTOQUE" do menu principal (`Masthead`), no botão da barra inferior mobile ou na busca global (`Ctrl+K`).
- **Problema:** Todos navegavam para `/estoque`, porém o `App.tsx` possuía apenas o caminho legado `path="planilha"`. Como resultado, a aplicação caía no wildcard `path="*"` e redirecionava de volta ao Painel (`/`), impossibilitando o acesso à listagem de materiais por clique direto.
- **Solução:** Adicionada a rota oficial `path="estoque"` em `src/App.tsx`, mantendo `path="planilha"` com redirecionamento `<Navigate to="/estoque" replace />` para compatibilidade retroativa de favoritos.

### 3.2. Falha de Quota e Modo Anônimo no Storage (BUG-S0-02 & BUG-S0-03)
- **Cenário:** Usuário navegando em abas anônimas com bloqueio de cookies/armazenamento local, ou quando o localStorage atinge o limite do navegador (~5 MB a 10 MB).
- **Problema:** O método `localStorage.setItem` lançava `QuotaExceededError` ou `DOMException: Access is denied`, provocando tela branca imediata e perda de dados não salvos.
- **Solução:** Implementado o módulo [`src/lib/storage.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/lib/storage.ts) com:
  1. Fallback em memória transparente (`memoryMap`) que garante funcionamento ininterrupto da UI mesmo com storage 100% bloqueado.
  2. Disparo de evento customizado `window.dispatchEvent(new CustomEvent('almox-storage-quota-warning'))` para notificar o usuário via Toast sem travar a interface.
  3. Mecanismo de **Quarentena**: caso o JSON salvo esteja truncado por falha de energia ou corrompido, o Almox copia o dado danificado para uma chave de quarentena (`${key}-quarantine-${Date.now()}`) e inicializa um schema seguro, impedindo tela branca de inicialização.

### 3.3. Sincronização Concorrente Multi-Aba (BUG-S1-04)
- **Cenário:** Duas abas do Almox abertas lado a lado (ex: operador lançando entradas em uma aba e conferindo estoque na outra).
- **Problema:** A segunda aba sobrescrevia o estado gravado pela primeira aba no momento de qualquer persistência, gerando perda silenciosa de lançamentos.
- **Solução:** Adicionado listener para `window.addEventListener('storage', ...)` em [`src/store/useInventoryStore.ts`](file:///c:/Users/pesca/Documents/Software%20de%20Controle%20de%20Estoque/src/store/useInventoryStore.ts), reidratando automaticamente a memória da aba quando outra aba realiza alterações.

### 3.4. Injeção de Fórmulas no Excel e Sanitização de Abas (BUG-S1-05 & BUG-S1-06)
- **Cenário:** Exportação de materiais contendo códigos ou descrições iniciadas por caracteres de fórmula (como `=CMD(...)`, `+1234`, `-DDE`), ou nomes de solicitação de compra muito longos ou com barras (`SC-01/02`).
- **Problema:** Softwares de planilha (Excel, LibreOffice) executam essas strings como código/fórmula ao abrir o arquivo (CWE-1236). Além disso, nomes de planilha com mais de 31 caracteres ou caracteres especiais (`/`, `\`, `?`, `*`, `[`, `]`, `:`) corrompiam a abertura do arquivo `.xlsx`.
- **Solução:** Criadas as funções `sanitizeExcelValue` (prefixa `'` caso o primeiro caractere seja `=`, `+`, `-` ou `@`) e `sanitizeSheetName` (limita em 31 caracteres e remove caracteres proibidos da especificação OOXML).

### 3.5. Numeração Monotônica Sequencial de Solicitações (BUG-S1-07)
- **Cenário:** Usuário cria as solicitações `SC-0001` e `SC-0002`. Mais tarde, cancela ou exclui `SC-0002` e clica em "Nova Solicitação".
- **Problema:** O cálculo antigo baseava-se em `purchases.length + 1`, gerando novamente o número `SC-0002`, violando normas contábeis de sequência estritamente crescente.
- **Solução:** Adicionado o campo `lastPurchaseSequenceNumber` nas configurações persistidas. O número gerado agora é sempre `Math.max(highestFound, lastSequence) + 1` e nunca é reciclado.

### 3.6. Resíduos de Ponto Flutuante no Kardex e Fuso Horário (BUG-S1-10 & BUG-S1-11)
- **Cenário:** Materiais fracionados (kg, litros, metros) movimentados sucessivamente; consulta por período na Ficha Kardex e Relatórios.
- **Problema:** A soma binária IEEE-754 acumulava resíduos como `0.30000000000000004`. Além disso, consultas de período terminavam em `T23:59:59`, omitindo movimentações com frações de segundo (`.500`).
- **Solução:** Aplicação de `roundPrecision(currentBal + inQty - outQty, 4)` e padronização dos limites diários para `T00:00:00` e `T23:59:59.999`.

### 3.7. Isolamento de Falhas com ErrorBoundary Local por Rota (BUG-S1-12)
- **Cenário:** Ocorrência de erro inesperado em um componente filho de uma rota específica.
- **Problema:** Um erro pontual em uma página derrubava a aplicação inteira para uma tela branca. O ErrorBoundary legado possuía um botão de reparo perigoso que limpava todo o localStorage sem permitir backup prévio.
- **Solução:**
  1. Cada rota em `App.tsx` agora é individualmente envolvida por um `<ErrorBoundary routeMode routeName="...">`, mantendo o menu, cabeçalho e demais telas operacionais.
  2. O ErrorBoundary agora disponibiliza um botão seguro: **"Baixar Backup de Emergência"**, exportando instantaneamente todo o conteúdo do banco de dados para arquivo JSON antes de qualquer recarregamento.

### 3.8. Acessibilidade e Bloqueio de Scroll em Modais (BUG-S2-14)
- **Cenário:** Abertura de modais com conteúdo longo ou navegação exclusiva por teclado.
- **Problema:** O scroll do body permanecia destravado ao fundo, e a tecla Tab permitia que o foco saísse do modal para elementos invisíveis da página.
- **Solução:** Adicionado bloqueio de scroll (`document.body.style.overflow = 'hidden'`), focus trapping automático com rotação de Tab/Shift+Tab, e restauração de foco ao fechar o diálogo.

---

## 4. Nova Seção de Telemetria e Diagnóstico SRE

Na tela de **Configurações** (`SettingsPage.tsx`), foi implementada a nova seção:  
**07. DIAGNÓSTICO DO SISTEMA & TELEMETRIA SRE**

Recursos disponíveis na interface:
- **Painel de Métricas do Ambiente:**
  - Versão do App (`v1.0.0`).
  - Versão do Schema (`v1 Monotônico`).
  - Uso de Memória do Storage (em KB e MB aproximados).
  - Contador de Erros Registrados (limite de 50).
- **Log de Ocorrências:**
  - Lista dos últimos 50 erros não-fatais capturados globalmente via `window.onerror`, `unhandledrejection` e falhas de persistência.
  - Carimbo de data/hora, fonte do erro, mensagem e stack trace resumida.
  - Botão **"Limpar Logs"**.
- **Botão "Copiar Relatório":**
  - Copia para a área de transferência um relatório técnico em formato JSON limpo, pronto para ser enviado ao suporte técnico, contendo totais de registros, status online, user-agent e métricas do sistema.

---

## 5. Como Executar os Testes e Validações

O comando unificado de checagem do pipeline foi configurado em `package.json`:

```bash
# Executa Typecheck Estrito (tsc --noEmit) + Vitest Completo + Build de Produção
npm run check
```

Resultados observados:
- **Typecheck:** 0 erros com TypeScript strict ligado.
- **Vitest:** 54 testes executados e 100% aprovados em 7 arquivos de teste.
- **Vite Build:** Build de produção gerada com sucesso em `dist/` com divisão de chunks de fornecedores (`vendor-react`, `vendor-recharts`, `vendor-xlsx`, `vendor-icons`).
