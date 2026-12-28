import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  construirQueryString,
  construirUrl,
  crearRequestId,
  getApiConfig,
  request,
  resetApiConfig,
  setApiConfig,
} from '../../src/api/httpClient.ts';
import { ApiError, describirError, isApiError } from '../../src/api/errors.ts';
import { setMockScenario } from '../../src/api/mockScenario.ts';
import { clearRequestLog, getRequestLog } from '../../src/api/requestLog.ts';

type FetchArgs = [input: RequestInfo | URL, init?: RequestInit];

function respuestaJson(cuerpo: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req_servidor_123' },
    ...init,
  });
}

function mockFetch(implementacion: (...args: FetchArgs) => Promise<Response>) {
  const fn = vi.fn(implementacion);
  vi.stubGlobal('fetch', fn);
  return fn;
}

beforeEach(() => {
  resetApiConfig();
  setApiConfig({ baseUrl: 'http://api.test/api/', timeoutMs: 300 });
  setMockScenario('normal');
  clearRequestLog();
});

describe('httpClient · construcción de URLs y configuración', () => {
  it('normaliza la baseUrl y arma query strings sin valores vacíos', () => {
    expect(getApiConfig()).toEqual({ baseUrl: 'http://api.test/api', timeoutMs: 300 });
    setApiConfig({ baseUrl: '  /api///  ' });
    expect(getApiConfig().baseUrl).toBe('/api');

    expect(
      construirQueryString({ q: 'demo', page: 2, activo: true, vacio: '', nulo: null, indefinido: undefined }),
    ).toBe('?q=demo&page=2&activo=true');
    expect(construirQueryString()).toBe('');
    expect(construirUrl('http://api.test/api/', 'actividades', { page: 1 })).toBe(
      'http://api.test/api/actividades?page=1',
    );
    expect(construirUrl('/api', '/salud')).toBe('/api/salud');
  });

  it('ignora valores inválidos al configurar el timeout', () => {
    setApiConfig({ timeoutMs: 0 });
    expect(getApiConfig().timeoutMs).toBe(300);
    setApiConfig({ timeoutMs: Number.NaN });
    expect(getApiConfig().timeoutMs).toBe(300);
    setApiConfig({ timeoutMs: 1250 });
    expect(getApiConfig().timeoutMs).toBe(1250);
  });

  it('genera requestId con el prefijo req_ y 16 caracteres hexadecimales', () => {
    expect(crearRequestId()).toMatch(/^req_[a-f0-9]{16}$/);
    expect(crearRequestId()).not.toBe(crearRequestId());
  });
});

describe('httpClient · solicitudes exitosas', () => {
  it('envía método, cuerpo, query, requestId y escenario mock; devuelve el JSON y registra el log', async () => {
    setMockScenario('empty');
    const fetchMock = mockFetch(async () =>
      respuestaJson({ data: { id: 'act-015' } }, { status: 201 }),
    );

    const resultado = await request<{ data: { id: string } }>('/actividades', {
      method: 'POST',
      body: { titulo: 'Nueva' },
      query: { dryRun: true, ignorado: undefined },
    });

    expect(resultado).toEqual({ data: { id: 'act-015' } });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://api.test/api/actividades?dryRun=true');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"titulo":"Nueva"}');

    const headers = new Headers(init?.headers);
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('X-Mock-Scenario')).toBe('empty');
    expect(headers.get('X-Request-Id')).toMatch(/^req_[a-f0-9]{16}$/);

    const log = getRequestLog();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      method: 'POST',
      path: '/actividades?dryRun=true',
      scenario: 'empty',
      status: 201,
      outcome: 'exito',
      code: null,
      message: null,
      requestId: headers.get('X-Request-Id'),
    });
    expect(log[0]!.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('en modo normal no envía X-Mock-Scenario y skipMockScenario lo omite aunque haya falla activa', async () => {
    const fetchMock = mockFetch(async () => respuestaJson({ data: { status: 'ok' } }));

    await request('/salud');
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('X-Mock-Scenario')).toBeNull();

    setMockScenario('error-500');
    await request('/salud', { skipMockScenario: true, silent: true });

    const headers = new Headers(fetchMock.mock.calls[1]![1]?.headers);
    expect(headers.get('X-Mock-Scenario')).toBeNull();
    expect(getRequestLog()).toHaveLength(1);
    expect(getRequestLog()[0]!.scenario).toBeNull();
  });

  it('no registra en el log cuando silent=true', async () => {
    mockFetch(async () => respuestaJson({ data: {} }));
    await request('/salud', { silent: true });
    expect(getRequestLog()).toHaveLength(0);
  });

  it('devuelve undefined y registra éxito cuando la respuesta es 204 sin cuerpo', async () => {
    mockFetch(async () => new Response(null, { status: 204, headers: { 'X-Request-Id': 'req_204' } }));

    const resultado = await request<void>('/actividades/act-001', { method: 'DELETE' });

    expect(resultado).toBeUndefined();
    expect(getRequestLog()[0]).toMatchObject({ outcome: 'exito', status: 204 });
  });

  it('respeta un timeout específico por solicitud', async () => {
    setApiConfig({ timeoutMs: 5000 });
    const fetchMock = mockFetch(async (_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const inicio = performance.now();
    await expect(request('/lento', { timeoutMs: 25 })).rejects.toMatchObject({ kind: 'timeout' });
    expect(performance.now() - inicio).toBeLessThan(1000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('httpClient · normalización de errores HTTP', () => {
  it('convierte un 422 en ApiError con code, details, requestId del cuerpo y mensaje', async () => {
    const cuerpoError = {
      error: {
        code: 'VALIDACION_FALLIDA',
        message: 'Los datos de la actividad no son válidos.',
        details: [{ field: 'titulo', message: 'El título debe tener entre 5 y 80 caracteres.' }],
        requestId: 'req_cuerpo_422',
        timestamp: '2026-12-28T12:00:00.000Z',
      },
    };
    mockFetch(async () => respuestaJson(cuerpoError, { status: 422 }));

    const error = await request('/actividades', { method: 'POST', body: {} }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(isApiError(error)).toBe(true);
    if (!isApiError(error)) throw new Error('Se esperaba ApiError');
    expect(error).toMatchObject({
      kind: 'http',
      status: 422,
      code: 'VALIDACION_FALLIDA',
      message: 'Los datos de la actividad no son válidos.',
      requestId: 'req_cuerpo_422',
      retryable: false,
      details: [{ field: 'titulo', message: 'El título debe tener entre 5 y 80 caracteres.' }],
    });

    const info = describirError(error);
    expect(info).toMatchObject({
      etiqueta: 'HTTP 422',
      titulo: 'Revisa los datos enviados',
      code: 'VALIDACION_FALLIDA',
      requestId: 'req_cuerpo_422',
      retryable: false,
    });

    expect(getRequestLog()[0]).toMatchObject({
      outcome: 'error',
      status: 422,
      code: 'VALIDACION_FALLIDA',
      requestId: 'req_cuerpo_422',
    });
  });

  it.each([
    [400, 'SOLICITUD_INVALIDA', false],
    [401, 'NO_AUTORIZADO', false],
    [403, 'PROHIBIDO', false],
    [404, 'RECURSO_NO_ENCONTRADO', false],
    [409, 'CONFLICTO', false],
    [429, 'DEMASIADAS_SOLICITUDES', true],
    [500, 'ERROR_INTERNO', true],
    [503, 'SERVICIO_NO_DISPONIBLE', true],
    [504, 'TIEMPO_AGOTADO', true],
  ])('normaliza HTTP %i con code %s y retryable=%s', async (status, code, retryable) => {
    mockFetch(
      async () =>
        new Response(JSON.stringify({ mensaje: 'cuerpo sin el sobre documentado' }), {
          status,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const error = await request('/actividades').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');
    expect(error.kind).toBe('http');
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
    expect(error.retryable).toBe(retryable);
    expect(error.message.length).toBeGreaterThan(0);
  });

  it('lee Retry-After y lo expone en el error y en la descripción amigable', async () => {
    mockFetch(
      async () =>
        respuestaJson(
          {
            error: {
              code: 'DEMASIADAS_SOLICITUDES',
              message: 'Has realizado demasiadas solicitudes. Intenta nuevamente en unos segundos.',
              requestId: 'req_429',
              timestamp: '2026-12-28T12:00:00.000Z',
            },
          },
          { status: 429, headers: { 'Retry-After': '2', 'X-Request-Id': 'req_429' } },
        ),
    );

    const error = await request('/actividades').catch((e: unknown) => e);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');

    expect(error.retryable).toBe(true);
    expect(error.retryAfterSeconds).toBe(2);
    expect(describirError(error)).toMatchObject({
      etiqueta: 'HTTP 429',
      retryAfterSeconds: 2,
      status: 429,
    });
  });

  it('usa el requestId del encabezado cuando el cuerpo de error no lo trae', async () => {
    mockFetch(
      async () =>
        new Response('<html>Bad Gateway</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html', 'X-Request-Id': 'req_header_502' },
        }),
    );

    const error = await request('/actividades').catch((e: unknown) => e);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');

    expect(error).toMatchObject({
      kind: 'http',
      status: 502,
      code: 'ERROR_HTTP',
      message: 'El servidor respondió con estado 502.',
      requestId: 'req_header_502',
      retryable: true,
    });
    expect(describirError(error)).toMatchObject({ etiqueta: 'HTTP 502', retryable: true });
  });
});

describe('httpClient · timeout, red, cancelación y respuestas ilegibles', () => {
  it('marca timeout cuando el fetch no responde dentro del límite y cancela la solicitud', async () => {
    let senalRecibida: AbortSignal | undefined;
    mockFetch((_url, init) => {
      senalRecibida = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted', 'AbortError'));
        });
      });
    });

    const error = await request('/actividades').catch((e: unknown) => e);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');

    expect(senalRecibida?.aborted).toBe(true);
    expect(error).toMatchObject({
      kind: 'timeout',
      code: 'TIEMPO_AGOTADO',
      status: null,
      retryable: true,
    });
    expect(describirError(error)).toMatchObject({
      etiqueta: 'Timeout',
      titulo: 'La API tardó demasiado en responder',
      retryable: true,
    });
    expect(getRequestLog()[0]).toMatchObject({
      outcome: 'error',
      status: null,
      code: 'TIEMPO_AGOTADO',
    });
  });

  it('propaga la cancelación externa como error cancelado no reintentable', async () => {
    const controlador = new AbortController();
    mockFetch((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const promesa = request('/actividades', { signal: controlador.signal });
    controlador.abort();
    const error = await promesa.catch((e: unknown) => e);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');

    expect(error).toMatchObject({
      kind: 'canceled',
      code: 'SOLICITUD_CANCELADA',
      retryable: false,
    });
    expect(describirError(error).etiqueta).toBe('Cancelada');
    expect(getRequestLog()[0]).toMatchObject({ outcome: 'cancelado', status: null });
  });

  it('no llama a fetch si la señal externa ya estaba cancelada', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const fetchMock = mockFetch(async () => respuestaJson({}));

    await expect(request('/actividades', { signal: controlador.signal })).rejects.toMatchObject({
      kind: 'canceled',
      code: 'SOLICITUD_CANCELADA',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getRequestLog()[0]).toMatchObject({ outcome: 'cancelado', status: null });
  });

  it('normaliza una falla de red como ERROR_DE_RED reintentable', async () => {
    mockFetch(async () => {
      throw new TypeError('fetch failed');
    });

    const error = await request('/actividades').catch((e: unknown) => e);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');

    expect(error).toMatchObject({
      kind: 'network',
      code: 'ERROR_DE_RED',
      status: null,
      retryable: true,
    });
    expect(describirError(error).etiqueta).toBe('Sin conexión');
    expect(getRequestLog()[0]).toMatchObject({ outcome: 'error', status: null, code: 'ERROR_DE_RED' });
  });

  it('trata un 200 con JSON mal formado como error de parseo RESPUESTA_INVALIDA', async () => {
    mockFetch(
      async () =>
        new Response('{"data":[{"id":"act-001"', {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req_roto' },
        }),
    );

    const error = await request('/actividades').catch((e: unknown) => e);
    if (!(error instanceof ApiError)) throw new Error('Se esperaba ApiError');

    expect(error).toMatchObject({
      kind: 'parse',
      status: 200,
      code: 'RESPUESTA_INVALIDA',
      requestId: 'req_roto',
      retryable: true,
    });
    expect(describirError(error)).toMatchObject({ etiqueta: 'Respuesta inválida' });
    expect(getRequestLog()[0]).toMatchObject({ outcome: 'error', status: 200, code: 'RESPUESTA_INVALIDA' });
  });

  it('trata un 200 con cuerpo vacío como error de parseo cuando se esperaba JSON', async () => {
    mockFetch(async () => new Response('', { status: 200, headers: { 'X-Request-Id': 'req_vacio' } }));

    await expect(request('/actividades')).rejects.toMatchObject({
      kind: 'parse',
      code: 'RESPUESTA_INVALIDA',
    });
  });

  it('describe errores que no son ApiError sin romper la interfaz', () => {
    expect(describirError(new Error('boom'))).toMatchObject({
      etiqueta: 'Error inesperado',
      code: 'ERROR_DESCONOCIDO',
      retryable: true,
    });
    expect(isApiError({ name: 'ApiError', code: 'X', kind: 'http' })).toBe(true);
    expect(isApiError({ name: 'Error', code: 'X', kind: 'http' })).toBe(false);
    expect(isApiError(null)).toBe(false);
  });
});
