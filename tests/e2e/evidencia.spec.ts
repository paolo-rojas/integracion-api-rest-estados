import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const DIRECTORIO_CAPTURAS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'docs',
  'evidence',
  'screenshots',
);

test.beforeAll(async () => {
  await mkdir(DIRECTORIO_CAPTURAS, { recursive: true });
});

/**
 * Captura evidencia visual estable: espera a las fuentes web, congela
 * animaciones/transiciones y oculta el cursor de texto.
 */
async function capturar(page: Page, archivo: string, opciones: { fullPage?: boolean } = {}) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: path.join(DIRECTORIO_CAPTURAS, archivo),
    fullPage: opciones.fullPage ?? false,
    animations: 'disabled',
    caret: 'hide',
  });
}

test.describe('Evidencia visual · estados loading, error, empty y éxito', () => {
  test('resumen: skeleton de carga y luego datos reales', async ({ page }) => {
    let liberar!: () => void;
    const compuerta = new Promise<void>((resolve) => {
      liberar = resolve;
    });

    await page.route('**/api/resumen', async (route) => {
      await compuerta;
      await route.continue();
    });

    await page.goto('/');
    await expect(page.getByRole('status', { name: 'Cargando resumen' })).toBeVisible();
    await capturar(page, '01-resumen-loading.png');

    liberar();
    await expect(page.getByRole('heading', { name: 'Próximos vencimientos' })).toBeVisible();
    await expect(page.getByRole('button', { name: /API operativa/i })).toBeVisible();
    await capturar(page, '02-resumen-exito.png');
  });

  test('listado: skeleton de carga y luego primera página con datos', async ({ page }) => {
    let liberar!: () => void;
    const compuerta = new Promise<void>((resolve) => {
      liberar = resolve;
    });

    await page.route('**/api/actividades?**', async (route) => {
      await compuerta;
      await route.continue();
    });

    await page.goto('/actividades');
    await expect(page.getByRole('status', { name: 'Cargando actividades' })).toBeVisible();
    await capturar(page, '03-listado-loading.png');

    liberar();
    await expect(page.getByText('Integrar autenticación con el API del portal')).toBeVisible();
    await expect(page.getByText(/Mostrando/)).toHaveText('Mostrando 1–6 de 14');
    await expect(page.getByRole('button', { name: /API operativa/i })).toBeVisible();
    await capturar(page, '04-listado-exito.png');
  });

  test('error HTTP 500: mensaje, código, requestId y reintento manual', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem('mente:mock-scenario', 'error-500');
    });

    await page.goto('/actividades');
    const alerta = page.getByRole('alert');
    await expect(alerta).toBeVisible();
    await expect(alerta).toContainText('HTTP 500');
    await expect(alerta).toContainText('ERROR_INTERNO');
    await expect(alerta).toContainText('requestId');
    await expect(alerta.getByRole('button', { name: /Reintentar/i })).toBeVisible();
    // /api/salud no recibe X-Mock-Scenario: el sidebar sigue reportando la API operativa.
    await expect(page.getByRole('button', { name: /API operativa/i })).toBeVisible();
    await capturar(page, '05-listado-error-500.png');
  });

  test('empty: colección vacía con mensaje explicativo y llamada a la acción', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem('mente:mock-scenario', 'empty');
    });

    await page.goto('/actividades');
    await expect(page.getByText('Aún no hay actividades registradas')).toBeVisible();
    await expect(page.getByRole('link', { name: /Crear actividad/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /API operativa/i })).toBeVisible();
    await capturar(page, '06-listado-empty.png');
  });

  test('timeout: el cliente corta a los 8 s y muestra TIEMPO_AGOTADO con reintento', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem('mente:mock-scenario', 'timeout');
    });

    await page.goto('/actividades');
    const alerta = page.getByRole('alert');
    await expect(alerta).toBeVisible({ timeout: 12_000 });
    await expect(alerta).toContainText('TIEMPO_AGOTADO');
    await expect(alerta).toContainText('Timeout');
    await expect(alerta).toContainText('La API tardó demasiado en responder');
    await expect(alerta.getByRole('button', { name: /Reintentar/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /API operativa/i })).toBeVisible();
    await capturar(page, '07-listado-timeout.png');
  });

  test('detalle de actividad con ficha, estado y acciones', async ({ page }) => {
    await page.goto('/actividades/act-001');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Integrar autenticación con el API del portal' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ficha de la actividad' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Estado del seguimiento' })).toBeVisible();
    await expect(page.getByText('act-001', { exact: true })).toBeVisible();
    await capturar(page, '08-detalle-actividad.png');
  });

  test('laboratorio: tres escenarios ejecutados, vista previa y registro de solicitudes', async ({
    page,
  }) => {
    await page.goto('/laboratorio');
    await expect(
      page.getByRole('heading', { level: 1, name: /Provoca errores/i }),
    ).toBeVisible();

    const vistaPrevia = page.getByRole('region', { name: '2. Respuesta en pantalla' });
    const registro = page.getByRole('region', { name: 'Registro de solicitudes' });
    await expect(vistaPrevia.getByText(/14 actividades disponibles/)).toBeVisible();

    await page.getByRole('button', { name: /Error interno/ }).click();
    await expect(vistaPrevia.getByRole('alert')).toContainText('HTTP 500');
    await expect(
      registro.getByRole('row').filter({ hasText: 'error-500' }).filter({ hasText: 'ERROR_INTERNO' }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Lista vacía/ }).click();
    await expect(vistaPrevia.getByText('La API respondió sin actividades')).toBeVisible();
    await expect(
      registro.getByRole('row').filter({ hasText: 'empty' }).filter({ hasText: 'Éxito' }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Validación/ }).click();
    await expect(vistaPrevia.getByRole('alert')).toContainText('HTTP 422');
    await expect(
      registro.getByRole('row').filter({ hasText: 'error-422' }).filter({ hasText: 'VALIDACION_FALLIDA' }),
    ).toBeVisible();

    await expect(page.getByText(/Escenario activo: Validación/)).toBeVisible();
    await capturar(page, '09-laboratorio-escenarios.png', { fullPage: true });

    await registro.scrollIntoViewIfNeeded();
    await capturar(page, '10-laboratorio-registro.png');
  });

  test('documentación interactiva: Swagger UI sirve el contrato OpenAPI', async ({ page }) => {
    await page.goto('/api/docs/');
    await expect(page).toHaveTitle(/API Mente · OpenAPI/);
    await expect(page.locator('.swagger-ui .info .title')).toContainText('Mente', {
      timeout: 15_000,
    });
    await expect(page.locator('.opblock').first()).toBeVisible();
    await expect(page.locator('.opblock').filter({ hasText: '/actividades' }).first()).toBeVisible();
    await capturar(page, '11-openapi-docs.png');
  });

  test('responsive: listado en viewport móvil', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/actividades');
    await expect(
      page.getByRole('heading', { level: 1, name: /Todo lo que tienes/i }),
    ).toBeVisible();
    await expect(page.getByText('Integrar autenticación con el API del portal')).toBeVisible();
    await expect(page.getByText(/Mostrando/)).toHaveText('Mostrando 1–6 de 14');
    await capturar(page, '12-movil-listado.png');
  });
});
