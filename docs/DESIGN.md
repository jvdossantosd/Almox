# Manifesto & Sistema de Design: ALMOX (Identidade Almoxarifado)

**Versão:** 2.0.0  
**Autor:** Direção de Arte e Engenharia Front-end  
**Conceito:** *Almoxarifado Real* — Sinalização industrial, fichas de prateleira, papel kraft/manilha, carimbos mecânicos e prateleiras de aço.

---

## 1. O que foi Banido (Anti-Padrões Anteriores)

Para assegurar uma identidade 100% original, absolutamente nada do padrão visual anterior pode remanescer:

| Elemento Anterior (Proibido) | Nova Abordagem (Almox) |
|---|---|
| **Paleta Roxa ERP SIGE (`#5B21B6`, `#3B1F6E`)** | Paleta quente e técnica: Papel manilha (`#F1EEE6`), Tinta nanquim (`#181714`), Aço (`#66645C`) e Amarelo Sinalização (`#FFD21F`). |
| **Barra lateral de ícones roxa** | Masthead superior direto com navegação em caixa alta tipográfica; barra inferior no mobile com botão central físico `+`. |
| **Faixa superior roxa com nuvem/atalhos** | Faixa de status utilitária fina com métricas reais em mono (`● SALVO NO NAVEGADOR · N ITENS PEDEM REPOSIÇÃO · ÚLTIMO LANÇAMENTO HH:MM`). |
| **Cards brancos com bordas arredondadas e sombra suave** | Superfícies planas com bordas finas de 1px em Tinta, cantos de 4px, linhas guias e sombras duras mecânicas (`3px 3px 0 #181714`). |
| **Nome "EstoqueLite" / referências a "SIGE"** | Produto renomeado para **Almox** em todos os títulos, manifestos, logos, textos e configurações. |
| **Visual "Padrão de IA" (gradientes, glassmorphism)** | Zero gradientes, zero desfoques; estética de oficina, papelaria técnica e prateleiras de metal. |
| **Chips genéricos de status** | Carimbos mecânicos rotacionados, listras de fita de isolamento para Zerado e trilhos de processo. |

---

## 2. Paleta de Cores & Tokens Semânticos

As cores são expostas como variáveis CSS aplicadas no `:root` e no seletor `.dark`:

```css
:root {
  /* Cores Base (Tema Dia) */
  --almox-papel: #F1EEE6;          /* Fundo geral (papel manilha suave) */
  --almox-papel-2: #FBFAF6;        /* Superfícies de cartões e prateleiras */
  --almox-papel-3: #E6E1D5;        /* Áreas de apoio e fundos de tabela */
  --almox-tinta: #181714;          /* Texto principal e bordas duras */
  --almox-aco: #66645C;            /* Texto secundário, rótulos e metadados */
  --almox-linha: #D8D3C6;          /* Linhas de grade e separadores finos */
  --almox-sinal: #FFD21F;          /* Cor de marca e CTAs primários (SEMPRE com texto em tinta) */

  /* Cores de Status (O amarelo NUNCA é cor de status) */
  --almox-status-ok: #2F7D4F;      /* Estoque OK / Saldo Seguro */
  --almox-status-baixo: #E08A00;   /* Estoque Baixo / Alerta Preventivo */
  --almox-status-critico: #D13B2E; /* Estoque Crítico / Ação Imediata */
  /* Zerado: Fundo tinta (#181714) com listras diagonais amarelas/claras */

  /* Fluxos Contábeis & Gráficos */
  --almox-entrada: #2F7D4F;        /* Entradas de materiais (+ acima do eixo) */
  --almox-saida: #3F5E8C;          /* Saídas de materiais (- abaixo do eixo) */
}

.dark {
  /* Cores Base (Tema Noite) */
  --almox-papel: #141311;          /* Fundo galpão noturno */
  --almox-papel-2: #1E1D1A;        /* Superfícies escuras */
  --almox-papel-3: #282622;        /* Áreas de apoio */
  --almox-tinta: #F1EEE6;          /* Texto claro de alto contraste */
  --almox-aco: #9E9B91;            /* Texto secundário com contraste AA */
  --almox-linha: #34322C;          /* Linhas sutis escuras */
  --almox-sinal: #FFD21F;          /* Mantém o amarelo industrial */

  --almox-status-ok: #42A86A;
  --almox-status-baixo: #F5A31A;
  --almox-status-critico: #E85346;
  --almox-entrada: #42A86A;
  --almox-saida: #5B82BA;
}
```

---

## 3. Tipografia de Oficina & Cartaz

Para garantir funcionamento 100% offline (PWA) e independência de conexões externas, todas as famílias tipográficas são instaladas localmente via pacotes `@fontsource`:

1. **Títulos de Cartaz & Rótulos de Navegação:**
   - **Família:** `IBM Plex Sans Condensed`
   - **Peso:** Semi-bold (600), Caixa Alta (`uppercase`), Tracking leve (`tracking-wider`)
   - **Aplicações:** Cabeçalhos de página estilo cartaz industrial (48px a 72px no desktop), abas, colunas de livro-razão e botões.
2. **Corpo de Texto & Leituras Gerais:**
   - **Família:** `IBM Plex Sans`
   - **Pesos:** Regular (400), Medium (500), Semi-bold (600)
   - **Aplicações:** Textos descritivos, notas fiscais, observações e formulários.
3. **Dados Contábeis, Quantidades, Códigos e Timestamps:**
   - **Família:** `IBM Plex Mono`
   - **Pesos:** Regular (400), Semi-bold (600)
   - **Aplicações:** Saldo atual, estoque mínimo, código do material (`MAT-001`), valores em R$, datas e horas, com alinhamento numérico à direita e `tabular-nums`.

---

## 4. O Componente-Assinatura: A ETIQUETA DE PRATELEIRA (`ShelfTag`)

Inspirada nas etiquetas físicas presas com arame ou fita em caixas e prateleiras:
- **Geometria:** Furo circular simulado no topo/canto e entalhe chanfrado de papelão.
- **Hierarquia:**
  - Categoria em caixa alta minúscula (`mono`, fundo `papel-3`).
  - Código do material em mono bold destacado.
  - Nome do produto em `IBM Plex Sans Condensed 600`.
  - Saldo gigante em mono com o texto `"mín. X"` posicionado logo ao lado.
  - **Medidor Segmentado (Gauge de 10 células):**
    - Escala de 0 a 2x o estoque mínimo.
    - O 5º segmento marca a linha de corte `MIN`.
    - Células preenchidas e coloridas com base no status (Verde, Laranja, Vermelho ou Listrado).
  - Rodapé operacional: `"faltam X un · repor Y un"`.
  - Representação gráfica de código de barras Code128 em SVG.
- **Microinterações:**
  - Hover: deslocamento vertical de `-2px` com rotação física sutil de `0.5deg`.
  - Seleção: selo de verificação contrastante na cor `sinal`.

---

## 5. Arquitetura de Telas & Composição

### 5.1. Painel (Dashboard Asimétrico)
- **HOJE (Bloco Hero):** Destaque visual tipográfico com a contagem total de itens que pedem reposição em corpo ultra-grande, seguido de uma barra única proporcional de situação do galpão (Zerado/Crítico/Baixo/OK) e o botão primário "Gerar Solicitação".
- **Fila de Reposição:** Carrossel rolável horizontal das 6 etiquetas mais críticas.
- **Métricas Operacionais (KPIs):** Números grandes em mono organizados por linhas verticais finas, sem caixas isoladas ou cards genéricos.
- **Gráfico Divergente Entradas × Saídas:**
  - Eixo zero horizontal bem marcado.
  - Barras de entrada projetadas para cima (Verde `#2F7D4F`).
  - Barras de saída projetadas para baixo (Azul `#3F5E8C`).
  - Linha contínua fina de Tinta indicando a evolução do saldo líquido.
- **Linha do Tempo de Movimentações:** Extrato vertical com carimbos mecânicos de data/hora e tipo de fluxo.

### 5.2. Estoque (Livro-Razão)
- Estética de planilha de conferência contábil com linhas de grade nítidas em `--almox-linha`.
- Cabeçalho escuro em Tinta com tipografia em Papel.
- Barra lateral de 4px na borda esquerda de cada linha indicando o status imediato.
- Microgauge de 10 células integrado diretamente dentro da célula de Saldo.
- Célula de Mínimo editável com sublinhado tracejado e duplo clique.
- Seletor de densidade visual: Confortável vs Compacta.

### 5.3. Movimentações & Ficha Kardex
- Ficha de material com visual de cartão perfurado e borda serrilhada destacável pronta para impressão.
- Carimbos mecânicos de ENTRADA, SAÍDA e AJUSTE com borda dupla e leve inclinação de `-1.5deg`.
- Formulário de lançamento em estilo de formulário padronizado de almoxarifado.

### 5.4. Solicitação de Compras
- Trilho horizontal de 5 estações conectadas: `Rascunho` $\to$ `Enviada` $\to$ `Aprovada` $\to$ `Comprada` $\to$ `Recebida`.
- Cabeçalho oficial com número sequencial e campos para carimbo de recebimento físico.

### 5.5. Reposição por Prateleiras
- Metáfora visual de estantes: cada nível de risco (Zerado, Crítico, Baixo) é renderizado como uma prateleira apoiada sobre uma viga pesada de Tinta.
- As etiquetas de material ficam dispostas fisicamente sobre a prateleira.

---

## 6. Acessibilidade e Impressão A4

- **Contraste:** Todas as combinações de texto e superfície atingem conformidade **WCAG AA** (mínimo 4.5:1 para texto normal, 3:1 para títulos grandes).
- **Foco por Teclado:** Borda contrastante de 2px em `sinal` com recuo em `tinta` (`ring-2 ring-almox-sinal ring-offset-2`).
- **prefers-reduced-motion:** Micro-rotações e transições físicas são desativadas automaticamente quando solicitado pelo sistema operacional.
- **Impressão A4:** Layouts dedicados monocromáticos com quebra de página controlada e linhas de corte para uso real no almoxarifado.
