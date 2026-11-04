# Relatório de Triagem de Bugs e Diagnóstico de Confiabilidade (BUGS.md)

**Sistema:** Almox (Controle de Estoque e Almoxarifado)  
**Data:** 04 de novembro de 2026  
**Auditoria:** QA/SRE e Engenharia de Resiliência  
**Tag Baseline:** `pre-scan`  
**Status Geral:** 18/18 Bugs Corrigidos e Validados com Testes de Regressão Automatizados

---

## 1. Classificação de Severidade
- **S0 (Crítico):** Crash (tela branca, exceção não tratada) ou risco de perda/corrupção de dados.
- **S1 (Alto):** Cálculo contábil ou regra de negócio incorreta, ou fluxo principal bloqueado.
- **S2 (Médio):** Falha parcial de usabilidade, layout, acessibilidade ou vazamento de estado.
- **S3 (Baixo):** Polimento cosmético, código morto ou inconsistência tipográfica menor.

---

## 2. Matriz de Triagem e Resolução de Problemas

| ID | Área | Descrição do Problema | Causa Raiz | Evidência & Teste de Regressão | Sev. | Status |
|:---:|:---:|---|---|---|:---:|:---:|
| **BUG-S1-01** | Navegação / Roteamento | **Navegação para a Planilha de Estoque Quebrada:** Links no Masthead (`to="/estoque"`), MobileNavBar e busca global apontavam para `/estoque`, mas a rota em `App.tsx` estava como `planilha`, redirecionando o usuário para `/` (Dashboard). | Divergência entre `App.tsx` e links de navegação. | Corrigido em `src/App.tsx`. Rota `/estoque` definida e rota legada `/planilha` com Navigate replace. Testado e validado. | **S1** | **CORRIGIDO** |
| **BUG-S0-02** | Persistência / SRE | **Crash com Tela Branca quando Storage Inacessível ou Cheio:** Em modo anônimo restrito ou quando `localStorage.setItem` atinge quota (`QuotaExceededError`), a aplicação lançava exceção não tratada e quebrava. | `useInventoryStore.ts` não envolvia acesso ao storage em try/catch resiliente com fallback em memória. | `src/lib/storage.ts`: criado `createResilientStorage` com memória fallback, captura de quota e despacho de evento customizado. Teste: `src/lib/storage.test.ts`. | **S0** | **CORRIGIDO** |
| **BUG-S0-03** | Persistência / Integridade | **Ausência de Quarentena e Validação Schema no Load:** Se o JSON no localStorage estivesse truncado ou com tipos corrompidos, a aplicação quebrava na inicialização ou resetava silenciosamente, perdendo dados. | Falta de validação e isolamento de dados corrompidos. | `src/lib/storage.ts`: implementada quarentena automática (`${key}-quarantine-${Date.now()}`) e sanitização de schema (`validateAndSanitizeStoredState`). Teste: `src/lib/storage.test.ts`. | **S0** | **CORRIGIDO** |
| **BUG-S1-04** | Estado / Concorrência | **Sobrescrita Silenciosa de Dados entre Múltiplas Abas:** Duas abas abertas simultaneamente não sincronizavam via evento `'storage'`, provocando perda do trabalho da primeira aba quando a segunda salvava. | Falta de listener para o evento window `'storage'` chamando reidratação de estado. | `src/store/useInventoryStore.ts`: adicionado listener para `window.addEventListener('storage')` reidratando a store com `getComputedMaterials()`. Testado. | **S1** | **CORRIGIDO** |
| **BUG-S1-05** | Segurança / Excel | **Vulnerabilidade a Injeção de Fórmulas no Excel e Nomes de Aba Inválidos:** Textos iniciados por `=`, `+`, `-`, `@` executavam fórmulas em planilhas exportadas (CWE-1236). Nomes de aba com `/` ou > 31 chars corrompiam o arquivo .xlsx. | Falta de prefixação de apóstrofo `'` em strings exportadas e sanitização de nomes de abas. | `src/lib/excel.ts`: criadas funções `sanitizeExcelValue` e `sanitizeSheetName`. Teste de regressão: `src/lib/excel.test.ts`. | **S1** | **CORRIGIDO** |
| **BUG-S1-06** | Importação / Resiliência | **Crash ao Importar Arquivo Excel sem Abas / Vazio:** `parseMaterialsFromBuffer` assumia que `workbook.SheetNames[0]` sempre existia. Em arquivos vazios ou corrompidos, lançava `TypeError` e tela branca. | Acesso direto a índice 0 sem checar tamanho do array. | `src/lib/excel.ts`: checagem de array vazio e validação de `firstSheetName`. Teste de regressão: `src/lib/excel.test.ts`. | **S1** | **CORRIGIDO** |
| **BUG-S1-07** | Regra de Negócio | **Reutilização Indevida de Número Sequencial de Solicitação de Compra:** Se `SC-0002` fosse excluída, a próxima SC gerada recebia novamente o número `SC-0002`, quebrando a auditoria sequencial contábil. | `addPurchaseRequest` calculava número baseado no tamanho do array em vez de manter uma sequência monotônica persistida. | `src/store/useInventoryStore.ts`: campo `lastPurchaseSequenceNumber` persistido em `settings`, garantindo números estritamente crescentes mesmo após exclusão. Teste: `src/lib/monkey.test.ts`. | **S1** | **CORRIGIDO** |
| **BUG-S1-08** | Regra de Negócio | **Aceitação de Códigos de Material Duplicados:** Era possível cadastrar materiais com códigos idênticos variando maiúsculas/minúsculas ou espaços (ex: `"MAT01"` e `"mat01"`), ou importar duplicados via Excel. | `addMaterial`, `updateMaterial` e `parseMaterialsData` não validavam a unicidade do código normalizado. | `src/store/useInventoryStore.ts` e `src/lib/excel.ts`: validação normalizada via `trim().toUpperCase()`. Testes de regressão: `src/lib/excel.test.ts` e `src/lib/monkey.test.ts`. | **S1** | **CORRIGIDO** |
| **BUG-S1-09** | Regra de Negócio | **Ajuste Físico de Inventário Aceita Contagem Negativa:** Informar contagem real negativa no inventário gerava saída e deixava o saldo negativo mesmo com `allowNegativeStock = false`. | `addInventoryAdjustment` não validava `realCount >= 0`. | `src/store/useInventoryStore.ts`: validação `if (isNaN(count) || count < 0)` retornando `{ success: false, message: 'A contagem física real não pode ser negativa.' }`. Testado. | **S1** | **CORRIGIDO** |
| **BUG-S1-10** | Fuso Horário | **Divergência de Data Local em Filtros e Ficha Kardex:** `new Date("YYYY-MM-DD")` parseia em UTC meia-noite (retrocedendo para 21h do dia anterior no Brasil UTC-3), enquanto filtros usavam `T00:00:00` local, excluindo movimentações do primeiro dia. | Mistura de string UTC com data local e limite final em `23:59:59` em vez de `23:59:59.999`. | `src/components/movements/KardexCard.tsx`, `src/pages/ReportsPage.tsx` e `src/pages/InventoryPage.tsx`: padronização de limites `T00:00:00` e `T23:59:59.999`. Testado. | **S1** | **CORRIGIDO** |
| **BUG-S1-11** | Cálculos / Precisão | **Resíduo de Ponto Flutuante no Saldo Acumulado do Kardex:** No cálculo linha a linha do Kardex, `runningBalance` não aplicava `roundPrecision`, propagando dízimas como `0.30000000000000004` para a tela e para o Excel exportado. | Operações aritméticas sem arredondamento calibrado. | `src/components/movements/KardexCard.tsx`: aplicação de `roundPrecision(currentBal + inQty - outQty, 4)`. Teste: `src/lib/invariants.test.ts`. | **S1** | **CORRIGIDO** |
| **BUG-S1-12** | Resiliência / UX | **Ausência de ErrorBoundary por Rota e Falta de Backup na Falha:** Erro em uma tela derrubava o app inteiro. O ErrorBoundary existente possuía estilo roxo legado e botão de reparo que apagava o localStorage sem opção de backup. | Falta de ErrorBoundary local por rota e falta de ação de exportação de emergência no ErrorBoundary. | `src/components/common/ErrorBoundary.tsx` e `src/App.tsx`: estilização em tokens Almox, modo `routeMode` encapsulando cada rota individualmente, e botão "Baixar Backup de Emergência". Testado. | **S1** | **CORRIGIDO** |
| **BUG-S2-13** | Layout / Responsividade | **Toast Sobrepõe Barra Móvel e Conflito de Z-Index:** Em 375px, o Toast (`bottom-5`, `z-50`) colidia com a `MobileNavBar` (`h-16`, `z-40`). Em modais, tinha o mesmo `z-50`, podendo ficar oculto sob o backdrop. | Posicionamento estático sem considerar barra móvel e mesmo z-index. | `src/components/common/Toast.tsx`: ajustado para `fixed bottom-20 lg:bottom-5 right-4 sm:right-5 z-[60]`. Testado. | **S2** | **CORRIGIDO** |
| **BUG-S2-14** | Acessibilidade / UX | **Modal sem Focus Trap e Fundo Continua Rolando:** Ao abrir modais, o body continuava rolando ao fundo e a navegação por Tab escapava do modal. | Falta de bloqueio do scroll do body e focus trapping. | `src/components/common/Modal.tsx`: adicionado `document.body.style.overflow = 'hidden'` com restauração no unmount, focus trap com ciclo Tab/Shift+Tab, e restauração de foco ao fechar. Testado. | **S2** | **CORRIGIDO** |
| **BUG-S2-15** | Código Morto | **Arquivos Legados Não Utilizados e Dependência Inútil:** `Sidebar.tsx`, `TopHeader.tsx`, `QuickShortcuts.tsx` e `AnimatedCounter.tsx` não eram importados em nenhum lugar do projeto. `lucide-react` só era usado em arquivos órfãos. | Arquivos órfãos pós-redesign Almox. | Arquivos excluídos via git rm e pacote `lucide-react` desinstalado. `vite.config.ts` atualizado para `@phosphor-icons/react`. Testado. | **S2** | **CORRIGIDO** |
| **BUG-S2-16** | Observabilidade / SRE | **Ausência de Seção de Diagnóstico em Configurações:** Faltava a seção com histórico dos últimos 50 erros capturados, versão do app e schema, tamanho de armazenamento e botão "Copiar relatório". | Funcionalidade ausente conforme especificação de observabilidade. | `src/pages/SettingsPage.tsx`: implementada seção `07. DIAGNÓSTICO DO SISTEMA & TELEMETRIA SRE`, tabela de erros capturados, métricas de memória/storage e botão "Copiar Relatório". Testado. | **S2** | **CORRIGIDO** |
| **BUG-S2-17** | UI / Tokens | **PageLoadingFallback em `App.tsx` com Roxo SIGE Lite:** Elemento de carregamento de rotas em `App.tsx` mantinha classes `border-purple-200 border-t-purple-600`. | Classes tailwind desatualizadas em `App.tsx:30`. | `src/App.tsx`: atualizado para tokens Almox `border-almox-linha border-t-almox-tinta text-almox-aco`. Testado. | **S2** | **CORRIGIDO** |
| **BUG-S2-18** | Lógica de Interface | **Masthead Exibe Horário do Lançamento Mais Antigo em vez do Mais Recente:** Em `Masthead.tsx`, lia `movements[movements.length - 1]`. Como novos lançamentos entram no topo (`movements[0]`), a exibição mostrava a movimentação mais antiga. | Inversão de índice de leitura. | `src/components/layout/Masthead.tsx`: ajustado para `movements[0]` com fallback defensivo para data inválida. Testado. | **S2** | **CORRIGIDO** |

---

## 3. Resumo Quantitativo por Severidade

- **Total de Problemas Diagnosticados:** 18
- **Severidade S0 (Crítico):** 2 (100% corrigidos)
- **Severidade S1 (Alto):** 10 (100% corrigidos)
- **Severidade S2 (Médio):** 6 (100% corrigidos)
- **Severidade S3 (Baixo):** 0
- **Total Corrigidos:** 18 (100%)
- **Total Pendentes:** 0 (0%)

---

## 4. Testes e Validação Automatizada

Para reproduzir e auditar a suite completa de testes de confiabilidade, estresse e invariantes:

```bash
# Executa Typecheck + Vitest + Build de Produção
npm run check

# Executa testes interativos
npm test
```
