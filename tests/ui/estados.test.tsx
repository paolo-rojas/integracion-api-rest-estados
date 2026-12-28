import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { setApiConfig } from '../../src/api/httpClient.ts';
import { setMockScenario } from '../../src/api/mockScenario.ts';
import { getRequestLog } from '../../src/api/requestLog.ts';
import { iniciarServidorPrueba, type ServidorPrueba } from '../helpers/testServer.ts';
import { renderApp } from '../helpers/renderApp.tsx';

let servidor: ServidorPrueba;

beforeAll(async () => {
  servidor = await iniciarServidorPrueba({ faultTimeoutMs: 160 });
});

afterAll(async () => {
  await servidor.cerrar();
});

beforeEach(() => {
  setApiConfig({ baseUrl: servidor.baseUrl, timeoutMs: 900 });
});

afterEach(() => {
  setMockScenario('normal');
});

describe('UI · estados loading, error y empty', () => {
  it('muestra el skeleton de carga y luego el resumen con datos reales de la API', async () => {
    renderApp('/');

    expect(screen.getByRole('status', { name: 'Cargando resumen' })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: /Tu programa, de un vistazo/i })).toBeInTheDocument();
    expect(await screen.findByText('Total')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('21%')).toBeInTheDocument();
    expect(screen.getByText('Próximos vencimientos')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Cargando resumen' })).not.toBeInTheDocument();
  });

  it('muestra el skeleton del listado y luego las filas de la primera página', async () => {
    renderApp('/actividades');

    expect(screen.getByRole('status', { name: 'Cargando actividades' })).toBeInTheDocument();

    expect(await screen.findByText('Integrar autenticación con el API del portal')).toBeInTheDocument();
    expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 1–6 de 14');
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.queryByRole('status', { name: 'Cargando actividades' })).not.toBeInTheDocument();
  });

  it('muestra el error 500 del listado, permite reintentar manualmente y se recupera', async () => {
    setMockScenario('error-500');
    const { usuario } = renderApp('/actividades');

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getAllByText('HTTP 500').length).toBeGreaterThan(0);
    expect(within(alerta).getByText('Error interno del servidor')).toBeInTheDocument();
    expect(within(alerta).getAllByText('ERROR_INTERNO').length).toBeGreaterThan(0);
    expect(within(alerta).getByText(/^req_/)).toBeInTheDocument();

    // Sin reintentos automáticos: una sola solicitud de negocio y un solo error.
    const solicitudesError = getRequestLog().filter((registro) => registro.scenario === 'error-500');
    expect(solicitudesError).toHaveLength(1);
    expect(solicitudesError[0]).toMatchObject({ status: 500, outcome: 'error', code: 'ERROR_INTERNO' });

    setMockScenario('normal');
    await usuario.click(within(alerta).getByRole('button', { name: /Reintentar/i }));

    expect(await screen.findByText('Integrar autenticación con el API del portal')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(getRequestLog()[0]).toMatchObject({ status: 200, outcome: 'exito', scenario: null });
  });

  it('muestra el error 503 con el aviso de Retry-After', async () => {
    setMockScenario('error-503');
    renderApp('/actividades');

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getAllByText('HTTP 503').length).toBeGreaterThan(0);
    expect(within(alerta).getByText('Servicio no disponible')).toBeInTheDocument();
    expect(within(alerta).getByText(/esperar 2 s antes de reintentar/i)).toBeInTheDocument();
  });

  it('muestra el error 429 del resumen con Retry-After', async () => {
    setMockScenario('error-429');
    renderApp('/');

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getAllByText('HTTP 429').length).toBeGreaterThan(0);
    expect(within(alerta).getByText('Demasiadas solicitudes')).toBeInTheDocument();
    expect(within(alerta).getByRole('button', { name: /Reintentar/i })).toBeInTheDocument();
  });

  it('muestra el estado vacío del listado cuando la API devuelve una colección sin elementos', async () => {
    setMockScenario('empty');
    renderApp('/actividades');

    expect(await screen.findByText('Aún no hay actividades registradas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Crear actividad/i })).toHaveAttribute('href', '/actividades/nueva');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(getRequestLog()[0]).toMatchObject({ status: 200, outcome: 'exito', scenario: 'empty' });
  });

  it('distingue el estado vacío por búsqueda del estado vacío inicial', async () => {
    const { usuario } = renderApp('/actividades?q=no-existe-xyz');

    expect(await screen.findByText('Sin resultados para tu búsqueda')).toBeInTheDocument();
    const limpiar = screen.getAllByRole('button', { name: /Limpiar filtros/i })[0]!;
    await usuario.click(limpiar);

    expect(await screen.findByText('Integrar autenticación con el API del portal')).toBeInTheDocument();
  });

  it('muestra el error de respuesta JSON inválida sin romper la vista', async () => {
    setMockScenario('invalid-json');
    renderApp('/actividades');

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText('Respuesta inválida')).toBeInTheDocument();
    expect(within(alerta).getByText('La API devolvió una respuesta inesperada')).toBeInTheDocument();
    expect(within(alerta).getAllByText('RESPUESTA_INVALIDA').length).toBeGreaterThan(0);
  });

  it('corta la solicitud por timeout, muestra el estado de error y registra TIEMPO_AGOTADO', async () => {
    setMockScenario('timeout');
    setApiConfig({ baseUrl: servidor.baseUrl, timeoutMs: 50 });
    renderApp('/actividades');

    const alerta = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(within(alerta).getByText('Timeout')).toBeInTheDocument();
    expect(within(alerta).getByText('La API tardó demasiado en responder')).toBeInTheDocument();
    expect(within(alerta).getAllByText('TIEMPO_AGOTADO').length).toBeGreaterThan(0);
    expect(within(alerta).getByRole('button', { name: /Reintentar/i })).toBeInTheDocument();

    const registro = getRequestLog()[0]!;
    expect(registro).toMatchObject({
      outcome: 'error',
      status: null,
      code: 'TIEMPO_AGOTADO',
      scenario: 'timeout',
    });
    expect(registro.durationMs).toBeGreaterThanOrEqual(40);
  });

  it('muestra el estado de error de red cuando la API no está disponible', async () => {
    setApiConfig({ baseUrl: 'http://127.0.0.1:1/api', timeoutMs: 500 });
    renderApp('/');

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText('Sin conexión')).toBeInTheDocument();
    expect(within(alerta).getByText('No pudimos conectar con la API')).toBeInTheDocument();
    expect(within(alerta).getAllByText('ERROR_DE_RED').length).toBeGreaterThan(0);
    // El indicador de /api/salud también refleja que la API no responde.
    expect(await screen.findAllByText(/API sin conexión/i)).not.toHaveLength(0);
  });
});
