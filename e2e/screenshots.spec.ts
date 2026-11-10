import { test } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const VIEWPORTS = [
  { name: '320px', width: 320, height: 600, scale: 1 },
  { name: '375px', width: 375, height: 667, scale: 1 },
  { name: '768px', width: 768, height: 1024, scale: 1 },
  { name: '1280px', width: 1280, height: 800, scale: 1 },
  { name: '1920px', width: 1920, height: 1080, scale: 1 },
  { name: 'zoom-200', width: 1280, height: 800, scale: 2 },
];

const PAGES = [
  { id: 'painel', url: '/#/' },
  { id: 'estoque', url: '/#/estoque' },
  { id: 'movimentacoes', url: '/#/movimentacoes' },
  { id: 'compras', url: '/#/compras' },
  { id: 'reposicao', url: '/#/reposicao' },
  { id: 'relatorios', url: '/#/relatorios' },
  { id: 'configuracoes', url: '/#/configuracoes' },
];

test.describe('Almox E2E - Capturas de Tela Responsivas e Impressão A4', () => {
  const screenshotDir = path.resolve(process.cwd(), 'screenshots');

  test.beforeAll(() => {
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
  });

  for (const vp of VIEWPORTS) {
    test(`Capturas em viewport ${vp.name} (${vp.width}x${vp.height} scale ${vp.scale})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const p of PAGES) {
        await page.goto(p.url);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(300);

        const fileName = `${p.id}-${vp.name}.png`;
        await page.screenshot({
          path: path.join(screenshotDir, fileName),
          fullPage: false,
        });
      }
    });
  }

  test('Capturas de Impressão A4 (@media print)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    // 1. Planilha de Estoque
    await page.goto('/#/estoque');
    await page.waitForLoadState('networkidle');
    await page.emulateMedia({ media: 'print' });
    await page.screenshot({
      path: path.join(screenshotDir, 'print-a4-estoque.png'),
      fullPage: true,
    });

    // 2. Ficha Kardex em Movimentações
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/#/movimentacoes');
    await page.waitForLoadState('networkidle');
    const kardexTab = page.locator('button', { hasText: /FICHA KARDEX/i }).first();
    if (await kardexTab.isVisible()) {
      await kardexTab.click();
      await page.waitForTimeout(300);
    }
    await page.emulateMedia({ media: 'print' });
    await page.screenshot({
      path: path.join(screenshotDir, 'print-a4-ficha-kardex.png'),
      fullPage: true,
    });

    // 3. Solicitação de Compra
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/#/compras');
    await page.waitForLoadState('networkidle');
    await page.emulateMedia({ media: 'print' });
    await page.screenshot({
      path: path.join(screenshotDir, 'print-a4-solicitacao-compra.png'),
      fullPage: true,
    });
  });
});
