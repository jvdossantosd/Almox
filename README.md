# Almox

## Sistema Web de Controle de Estoque de Materiais

Software web profissional para **Controle de Estoque e Almoxarifado de Materiais**, 100% em português do Brasil, construído com arquitetura **offline-first & PWA** (React + TypeScript + Vite + TailwindCSS + Zustand). Opera inteiramente no cliente sem dependência de servidores externos, persistindo dados localmente via `localStorage` e oferecendo suporte a exportação/importação via planilhas Excel (.xlsx) e arquivos JSON.

---

## 🎨 Identidade Visual e Direção de Arte: "Almoxarifado"

A identidade visual do **Almox** foi concebida a partir do conceito de um galpão industrial real e fichário contábil clássico: direta, técnica, de alto contraste e com forte personalidade táctil.

### 1. Elementos Centrais de Identidade
- **Tipografia Técnica Offline (`@fontsource`):**
  - **Títulos e Rótulos:** `IBM Plex Sans Condensed 600` em caixa alta com espaçamento calibrado, gerando presença no estilo cartaz industrial.
  - **Texto Corrente:** `IBM Plex Sans` para máxima legibilidade e clareza de instruções.
  - **Números e Códigos:** `IBM Plex Mono` com alinhamento tabular (`tabular-nums`) e alinhamento à direita em tabelas e KPIs.
- **Paleta de Cores e Tokens CSS (Conformidade WCAG AA):**
  - **Tema Dia (Padrão):** Fundo `papel` (`#F1EEE6`), superfícies `papel-2` (`#FBFAF6`), texto e traços estruturais `tinta` (`#181714`), texto secundário `aço` (`#66645C`), divisores `linha` (`#D8D3C6`), marca e ações de destaque `sinal` (`#FFD21F`).
  - **Tema Noite (Alternável):** Fundo `#141311`, superfícies `#1E1D1A`, texto `#F1EEE6`, divisores `#34322C`, acentos calibrados para alto contraste.
  - **Status de Estoque:** `OK` (`#2F7D4F`), `Baixo` (`#E08A00`), `Crítico` (`#D13B2E`) e `Zerado` com textura de listras diagonais amarelas e pretas (estilo fita zebrada de isolamento industrial).
  - **Fluxo Contábil:** Entradas (`#2F7D4F`) e Saídas (`#3F5E8C`).
- **Linguagem Formal e Componentes de Assinatura:**
  - `ShelfTag`: Cartão estilo etiqueta de prateleira física com chanfro angular recortado, furo passante de arame, código de barras SVG e régua de nível graduada (`Gauge`) de 10 células.
  - `Stamp`: Carimbo mecânico com borda dupla pontilhada e rotação sutil (-3° a +2°), para homologação de status (`APROVADA`, `RECEBIDA`, `CANCELADA`, `URGENTE`).
  - `PurchaseTrack`: Esteira horizontal de 5 estações conectadas por duto técnico com indicadores visuais de progresso (`Rascunho` $\to$ `Enviada` $\to$ `Aprovada` $\to$ `Comprada` $\to$ `Recebida`).
  - `KardexCard`: Ficha física de movimentação inspirada em papel pautado de livro-razão com furos de encadernação à esquerda e layout de impressão A4 perfeito.
  - Botões táteis com chanfro de 4px, borda sólida de 1px e sombra rígida projetada (`[3px_3px_0_var(--almox-tinta)]`).
  - Ícones padronizados em traço negrito via `@phosphor-icons/react`.

---

## 📸 Evidências Visuais e Responsividade

O sistema foi rigorosamente validado e fotografado em **3 resoluções de tela** (Desktop 1280px, Tablet 768px e Mobile 375px), além de exportação em PDF para impressão A4:

| Módulo / Tela | Desktop (1280px) | Tablet (768px) | Mobile (375px) |
|---|:---:|:---:|:---:|
| **Painel Geral (Dashboard)** | [1280px](docs/screenshots/dashboard_1280.png) | [768px](docs/screenshots/dashboard_768.png) | [375px](docs/screenshots/dashboard_375.png) |
| **Planilha de Estoque** | [1280px](docs/screenshots/estoque_1280.png) | [768px](docs/screenshots/estoque_768.png) | [375px](docs/screenshots/estoque_375.png) |
| **Movimentações & Ficha Kardex** | [1280px](docs/screenshots/movimentacoes_1280.png) | [768px](docs/screenshots/movimentacoes_768.png) | [375px](docs/screenshots/movimentacoes_375.png) |
| **Reposição Física (Prateleiras)** | [1280px](docs/screenshots/reposicao_1280.png) | [768px](docs/screenshots/reposicao_768.png) | [375px](docs/screenshots/reposicao_375.png) |
| **Solicitações de Compra** | [1280px](docs/screenshots/compras_1280.png) | [768px](docs/screenshots/compras_768.png) | [375px](docs/screenshots/compras_375.png) |
| **Relatórios Executivos & Curva ABC** | [1280px](docs/screenshots/relatorios_1280.png) | [768px](docs/screenshots/relatorios_768.png) | [375px](docs/screenshots/relatorios_375.png) |
| **Configurações & Auditoria** | [1280px](docs/screenshots/configuracoes_1280.png) | [768px](docs/screenshots/configuracoes_768.png) | [375px](docs/screenshots/configuracoes_375.png) |

### 🖨️ Documentos de Impressão A4 Oficiais:
- **Ficha Kardex Oficial:** [docs/screenshots/ficha_kardex_print.pdf](docs/screenshots/ficha_kardex_print.pdf)
- **Solicitação de Compra Oficial:** [docs/screenshots/solicitacao_compra_print.pdf](docs/screenshots/solicitacao_compra_print.pdf)

---

## 📐 Regras de Negócio e Cálculos Contábeis

### 1. Saldo Contábil Derivado (Fonte Única da Verdade)
O saldo **nunca** é digitado ou armazenado manualmente:
$$\text{Saldo Atual} = \text{Estoque Inicial} + \sum \text{Entradas} - \sum \text{Saídas}$$
- Total de Entradas: soma dos lançamentos do tipo `IN` (ou ajustes positivos de inventário).
- Total de Saídas: soma dos lançamentos do tipo `OUT` (ou ajustes negativos de inventário).
- Performance: agregação calculada em tempo linear $O(M + N)$ com benchmark de **33 ms** para 2.000 materiais e 20.000 movimentações.

### 2. Classificação de Criticidade de Estoque ($r = \frac{\text{Saldo Atual}}{\text{Estoque Mínimo}}$)
- **Sem Alerta:** Estoque Mínimo $= 0 \implies \text{Status OK}$
- **Zerado:** $\text{Saldo} \le 0$
- **Crítico:** $r \le 0,5$ (saldo em até 50% do mínimo recomendado)
- **Baixo:** $0,5 < r \le 1,0$ (saldo entre 51% e 100% do mínimo)
- **OK:** $r > 1,0$ (estoque seguro)

### 3. Reposição Inteligente e Análise de Demanda
- **Consumo Médio Real:** Calculado nas janelas de 30, 60 e 90 dias com base estritamente em saídas de consumo:
  $$\text{Consumo Diário} = \frac{\sum \text{Saídas do Período}}{\text{Dias do Período}}$$
- **Dias de Cobertura:** Projeção direta de tempo até a ruptura do estoque:
  $$\text{Dias de Cobertura} = \frac{\text{Saldo Atual}}{\text{Consumo Diário}}$$
- **Score de Urgência:** `Esgotado`, `Crítico < 7d`, `Atenção < 15d` e `OK`.
- **Sugestão de Compra Editável:**
  $$\text{Qtd Sugerida} = \lceil \text{Mínimo} \times \text{Fator} - \text{Saldo} \rceil$$

### 4. Travas de Segurança Operacional
- **Bloqueio de Saldo Negativo:** Saídas superiores ao saldo em estoque são impedidas imediatamente (com opção de liberação assistida nas configurações).
- **Proteção da Série Histórica:** A exclusão de uma entrada antiga é bloqueada caso gere saldo negativo em qualquer ponto temporal subsequente (`canDeleteMovement`).
- **Validação de Unidades:**
  - `un`, `cx`, `pç`: aceitam apenas números inteiros.
  - `kg`, `m`, `L`: aceitam valores decimais com tratamento automático do padrão brasileiro (`"1,5"` ou `"1.250,50"`).

### 5. Análise de Curva ABC (Classificação de Pareto)
- **Classe A:** 80% do valor imobilizado acumulado.
- **Classe B:** Próximos 15% do valor total acumulado (80% a 95%).
- **Classe C:** Últimos 5% do valor imobilizado (95% a 100%).

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
- **Node.js LTS** (v18, v20 ou v22)
- **NPM**

### Instalação
```bash
# Clone ou entre no repositório
cd "c:\Users\pesca\Documents\Software de Controle de Estoque"

# Instale os pacotes necessários
npm install
```

### Execução em Desenvolvimento
```bash
npm run dev
```
Abra no navegador em: `http://localhost:5173`

### Execução dos Testes Automatizados
```bash
npm test
```
*Executa a suíte de **39 testes automatizados** com Vitest, testando cálculos contábeis, motor de consumo, importação/exportação Excel, benchmark volumétrico e fluxo de ponta a ponta.*

### Compilação de Produção
```bash
npm run build
```
Executa a validação de tipos TypeScript (`tsc`) e o empacotamento otimizado com chunks dedicados no diretório `dist/`.

---

## 🛠️ Estrutura de Diretórios

```
├── public/                 # Assets públicos, manifesto PWA e Service Worker
├── scripts/                # Scripts de automação (captura de telas Chrome Headless)
├── docs/screenshots/       # Evidências fotográficas e PDFs de impressão
│   └── before-redesign/    # Capturas de referência antes do redesign
├── src/
│   ├── components/
│   │   ├── common/         # Componentes transversais (Icon, Masthead, PageHeader, etc.)
│   │   ├── inventory/      # Livro de estoque, contagem física e prévias
│   │   ├── movements/      # Ficha Kardex, lançamentos ágeis e histórico
│   │   ├── purchase/       # Esteira de compras (PurchaseTrack) e formulários
│   │   └── ui/             # Design System Almox (Button, ShelfTag, Stamp, Gauge, etc.)
│   ├── lib/                # Motores de cálculo, formatadores pt-BR e manipulação Excel
│   ├── pages/              # Telas lazy-loaded do sistema
│   ├── store/              # Zustand store com persistência localStorage e auditoria
│   ├── types/              # Definições estritas de TypeScript
│   ├── App.tsx             # Roteador e Error Boundary
│   ├── index.css           # Variáveis CSS dos temas Dia e Noite
│   └── main.tsx            # Ponto de entrada com carregamento offline de fontes
├── AUDITORIA.md            # Relatório formal de auditoria e resolução de débitos
├── CHANGELOG.md            # Histórico de versões
└── README.md               # Documentação técnica e operacional
```

---

## ⚖️ Licença
Distribuído sob licença proprietária de uso interno para gestão ágil de almoxarifados e materiais.
