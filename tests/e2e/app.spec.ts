import { expect, test } from '@playwright/test';

test.describe('Mente · flujos E2E sobre el build de producción', () => {
  test('resumen con datos reales, salud de la API y navegación al listado', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: /Tu programa, de un vistazo/i }),
    ).toBeVisible();

    const indicadores = page.getByRole('region', { name: 'Indicadores principales' });
    await expect(indicadores).toContainText('Total');
    await expect(indicadores).toContainText('14');
    await expect(indicadores).toContainText('21%');
    await expect(page.getByRole('heading', { name: 'Próximos vencimientos' })).toBeVisible();
    await expect(page.getByRole('button', { name: /API operativa/i })).toBeVisible();

    await page.getByRole('link', { name: 'Actividades', exact: true }).click();
    await expect(page).toHaveURL(/\/actividades$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Todo lo que tienes/i }),
    ).toBeVisible();
    await expect(page.getByText('Integrar autenticación con el API del portal')).toBeVisible();
    await expect(page.getByText(/Mostrando/)).toHaveText('Mostrando 1–6 de 14');
  });

  test('ciclo completo: crear, editar, cambiar estado y eliminar desde el navegador', async ({
    page,
  }) => {
    const titulo = 'Actividad E2E creada en el navegador';
    const tituloEditado = 'Actividad E2E creada en el navegador (editada)';

    await page.goto('/actividades/nueva');
    await expect(
      page.getByRole('heading', { level: 1, name: /Crea una actividad/i }),
    ).toBeVisible();

    await page.getByLabel('Título').fill(titulo);
    await page
      .getByLabel('Descripción')
      .fill('Descripción de la actividad creada por la prueba E2E con Playwright.');
    await page.getByLabel('Proyecto').fill('Programa Formativo Mente 2026');
    await page.getByLabel('Fecha límite').fill('2027-01-15');
    await page.getByLabel('Prioridad').selectOption('alta');
    await page.getByRole('button', { name: 'Crear actividad' }).click();

    await expect(page).toHaveURL(/\/actividades\/act-015$/);
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await expect(page.getByText('Actividad creada', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Editar', exact: true }).click();
    await expect(page).toHaveURL(/\/actividades\/act-015\/editar$/);
    await expect(page.getByLabel('Título')).toHaveValue(titulo);

    await page.getByLabel('Título').fill(tituloEditado);
    await page.getByLabel('Estado').selectOption('completada');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page.getByRole('heading', { level: 1, name: tituloEditado })).toBeVisible();
    await expect(page.getByText('Cambios guardados')).toBeVisible();
    await expect(page).toHaveURL(/\/actividades\/act-015$/);

    const grupoEstados = page.getByRole('group', { name: 'Cambiar estado de la actividad' });
    const botonEnProgreso = grupoEstados.getByRole('button', { name: /En progreso/ });
    await botonEnProgreso.click();
    await expect(botonEnProgreso).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Estado actualizado')).toBeVisible();

    await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
    const dialogo = page.getByRole('dialog', { name: '¿Eliminar esta actividad?' });
    await expect(dialogo).toContainText(tituloEditado);
    await dialogo.getByRole('button', { name: /Sí, eliminar/ }).click();

    await expect(page).toHaveURL(/\/actividades$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Todo lo que tienes/i }),
    ).toBeVisible();
    await expect(page.getByText(tituloEditado)).toHaveCount(0);
    await expect(page.getByText(/Mostrando/)).toHaveText('Mostrando 1–6 de 14');
  });

  test('el escenario de falla del laboratorio aplica a toda la app y se revierte a normal', async ({
    page,
  }) => {
    await page.goto('/laboratorio');
    await expect(
      page.getByRole('heading', { level: 1, name: /Provoca errores/i }),
    ).toBeVisible();

    const vistaPrevia = page.getByRole('region', { name: '2. Respuesta en pantalla' });
    const registro = page.getByRole('region', { name: 'Registro de solicitudes' });
    await expect(vistaPrevia.getByText(/actividades disponibles/)).toBeVisible();

    await page.getByRole('button', { name: /Error interno/ }).click();
    await expect(vistaPrevia.getByRole('alert')).toContainText('HTTP 500');
    await expect(vistaPrevia.getByRole('alert')).toContainText('ERROR_INTERNO');
    await expect(
      registro
        .getByRole('row')
        .filter({ hasText: 'error-500' })
        .filter({ hasText: 'ERROR_INTERNO' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Actividades', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: /Todo lo que tienes/i }),
    ).toBeVisible();
    const alertaListado = page.getByRole('alert');
    await expect(alertaListado).toContainText('HTTP 500');
    await expect(alertaListado).toContainText('ERROR_INTERNO');
    await expect(alertaListado.getByRole('button', { name: /Reintentar/i })).toBeVisible();

    await page.getByRole('link', { name: /Laboratorio API/ }).click();
    await page.getByRole('button', { name: 'Restablecer a normal' }).click();
    await expect(vistaPrevia.getByText(/actividades disponibles/)).toBeVisible();

    await page.getByRole('link', { name: 'Actividades', exact: true }).click();
    await expect(page.getByText('Integrar autenticación con el API del portal')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('enlaces profundos, actividad inexistente y ruta SPA desconocida', async ({ page }) => {
    await page.goto('/actividades/act-001');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Integrar autenticación con el API del portal' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ficha de la actividad' })).toBeVisible();
    await expect(page.getByText('act-001', { exact: true })).toBeVisible();

    await page.goto('/actividades/act-999');
    const alerta = page.getByRole('alert');
    await expect(alerta).toContainText('HTTP 404');
    await expect(alerta).toContainText('ACTIVIDAD_NO_ENCONTRADA');
    await expect(alerta).toContainText('No encontramos esta actividad');

    await page.goto('/ruta-que-no-existe');
    await expect(
      page.getByRole('heading', { level: 1, name: /Esta página no existe/i }),
    ).toBeVisible();
    await expect(page.getByText(/Error 404 · Ruta no encontrada/)).toBeVisible();
  });
});
