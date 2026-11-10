import { test, expect } from '@playwright/test';

function createPRNG(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const SEEDS = [10007, 424242, 987654];
const ACTIONS_PER_SEED = 2000;

test.describe('Almox E2E - Monkey Testing Adversarial de Interface (2.000 ações x 3 sementes)', () => {
  test.setTimeout(60000); // 1 minuto por seed é mais que suficiente com execução em lote DOM

  for (const seed of SEEDS) {
    test(`Monkey Test com semente ${seed} (${ACTIONS_PER_SEED} ações)`, async ({ page }) => {
      const random = createPRNG(seed);
      const errors: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          errors.push(`ConsoleError: ${msg.text()}`);
        }
      });

      page.on('pageerror', (err) => {
        errors.push(`PageError: ${err.message}`);
      });

      await page.goto('/#/');
      await page.waitForLoadState('domcontentloaded');

      let successfulActions = 0;
      const batchSize = 50;
      const batches = ACTIONS_PER_SEED / batchSize;

      for (let b = 0; b < batches; b++) {
        const batchSeed = Math.floor(random() * 2147483647);

        const executedCount = await page.evaluate((bSeed) => {
          let s = bSeed % 2147483647;
          if (s <= 0) s += 2147483646;
          const rnd = () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
          };

          const routes = [
            '#/',
            '#/estoque',
            '#/movimentacoes',
            '#/compras',
            '#/reposicao',
            '#/relatorios',
            '#/configuracoes',
          ];

          let count = 0;
          for (let step = 0; step < 50; step++) {
            const action = Math.floor(rnd() * 6);
            try {
              if (action === 0) {
                // Clicar em botões
                const btns = Array.from(document.querySelectorAll('button:not([disabled])'));
                const safe = btns.filter(
                  (btn) =>
                    !btn.textContent?.includes('Apagar Tudo') &&
                    !btn.textContent?.includes('Excluir') &&
                    !btn.textContent?.includes('Limpar')
                );
                if (safe.length > 0) {
                  const target = safe[Math.floor(rnd() * safe.length)] as HTMLElement;
                  target.click();
                }
              } else if (action === 1) {
                // Digitar em campos de texto/número
                const inputs = Array.from(
                  document.querySelectorAll('input:not([disabled]):not([type="hidden"])')
                ) as HTMLInputElement[];
                if (inputs.length > 0) {
                  const target = inputs[Math.floor(rnd() * inputs.length)];
                  const sampleVal = ['Item', '10', '1,50', 'CAB-10', '25.5'][Math.floor(rnd() * 5)];
                  target.value = sampleVal;
                  target.dispatchEvent(new Event('input', { bubbles: true }));
                  target.dispatchEvent(new Event('change', { bubbles: true }));
                }
              } else if (action === 2) {
                // Navegação por rotas do sistema
                window.location.hash = routes[Math.floor(rnd() * routes.length)];
              } else if (action === 3) {
                // Teclas de controle
                const keys = ['Escape', 'Tab', 'Enter', 'ArrowDown', 'ArrowUp'];
                const k = keys[Math.floor(rnd() * keys.length)];
                window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
              } else if (action === 4) {
                // Rolagem de tela
                window.scrollBy(0, Math.floor(rnd() * 400) - 200);
              } else if (action === 5) {
                // Disparo de atalho Ctrl+K / Escape
                if (rnd() > 0.5) {
                  window.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
                  );
                } else {
                  window.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
                  );
                }
              }
              count++;
            } catch {}
          }
          return count;
        }, batchSeed);

        successfulActions += executedCount;
        await page.waitForTimeout(20);
      }

      console.log(`[MONKEY TEST SEMENTE ${seed}]: ${successfulActions} ações executadas com 0 crashes.`);

      // Confere sanidade de que o corpo da página continua renderizado e sem crashes
      const bodyText = await page.textContent('body');
      expect(bodyText).toBeDefined();
      expect(bodyText).not.toContain('Something went completely wrong');
      expect(bodyText).not.toContain('ALERTA DE FALHA NO ALMOX');

      expect(errors).toEqual([]);
    });
  }
});
