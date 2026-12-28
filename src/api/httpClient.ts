import type { ErrorDetalle } from '../../shared/types.ts';
import { ApiError } from './errors.ts';
import { getMockScenario, type MockScenario } from './mockScenario.ts';
import { agregarRegistro } from './requestLog.ts';

export interface ApiConfig {
  baseUrl: string;
  timeoutMs: number;
}

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  /** No adjunta X-Mock-Scenario (se usa en /salud para monitorear el servidor real). */
  skipMockScenario?: boolean;
  /** No registra la solicitud en el historial visible del laboratorio. */
  silent?: boolean;
  /** Sobrescribe el timeout configurado solo para esta solicitud. */
  timeoutMs?: number;
  headers?: HeadersInit;
}

function normalizarBaseUrl(valor: string): string {
  const limpia = valor.trim();
  if (!limpia) return '/api';
  return limpia.endsWith('/') ? limpia.replace(/\/+$/, '') : limpia;
}

function leerTimeoutEnv(): number {
  const bruto = Number(import.meta.env.VITE_API_TIMEOUT_MS);
  return Number.isFinite(bruto) && bruto > 0 ? bruto : 8000;
}

const CONFIG_INICIAL: ApiConfig = {
  baseUrl: normalizarBaseUrl(String(import.meta.env.VITE_API_BASE_URL ?? '/api')),
  timeoutMs: leerTimeoutEnv(),
};

let configuracion: ApiConfig = { ...CONFIG_INICIAL };

export function getApiConfig(): ApiConfig {
  return { ...configuracion };
}

export function setApiConfig(parcial: Partial<ApiConfig>): void {
  configuracion = {
    baseUrl: parcial.baseUrl !== undefined ? normalizarBaseUrl(parcial.baseUrl) : configuracion.baseUrl,
    timeoutMs:
      parcial.timeoutMs !== undefined && Number.isFinite(parcial.timeoutMs) && parcial.timeoutMs > 0
        ? parcial.timeoutMs
        : configuracion.timeoutMs,
  };
}

export function resetApiConfig(): void {
  configuracion = { ...CONFIG_INICIAL };
}

export function construirQueryString(query?: QueryParams): string {
  if (!query) return '';
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(query)) {
    if (valor === undefined || valor === null || valor === '') continue;
    parametros.set(clave, String(valor));
  }
  const cadena = parametros.toString();
  return cadena ? `?${cadena}` : '';
}

export function construirUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const base = baseUrl.replace(/\/+$/, '');
  const ruta = path.startsWith('/') ? path : `/${path}`;
  return `${base}${ruta}${construirQueryString(query)}`;
}

export function crearRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `req_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
  }
  const aleatorio = Math.random().toString(16).slice(2).padEnd(16, '0').slice(0, 16);
  return `req_${aleatorio}`;
}

interface InfoErrorHttp {
  code?: string;
  message?: string;
  details?: ErrorDetalle[];
  requestId?: string;
}

function leerCuerpoError(json: unknown): InfoErrorHttp {
  if (typeof json !== 'object' || json === null || !('error' in json)) return {};
  const error = (json as { error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return {};

  const objeto = error as Record<string, unknown>;
  const details: ErrorDetalle[] = [];
  if (Array.isArray(objeto.details)) {
    for (const detalle of objeto.details) {
      if (
        typeof detalle === 'object' &&
        detalle !== null &&
        typeof (detalle as { field?: unknown }).field === 'string' &&
        typeof (detalle as { message?: unknown }).message === 'string'
      ) {
        details.push({
          field: (detalle as { field: string }).field,
          message: (detalle as { message: string }).message,
        });
      }
    }
  }

  return {
    ...(typeof objeto.code === 'string' ? { code: objeto.code } : {}),
    ...(typeof objeto.message === 'string' ? { message: objeto.message } : {}),
    ...(details.length > 0 ? { details } : {}),
    ...(typeof objeto.requestId === 'string' ? { requestId: objeto.requestId } : {}),
  };
}

function errorHttpPorDefecto(status: number): { code: string; message: string } {
  const mapa: Record<number, { code: string; message: string }> = {
    400: { code: 'SOLICITUD_INVALIDA', message: 'La solicitud contiene parámetros inválidos.' },
    401: { code: 'NO_AUTORIZADO', message: 'Necesitas autenticarte para acceder a este recurso.' },
    403: { code: 'PROHIBIDO', message: 'No tienes permisos para realizar esta acción.' },
    404: { code: 'RECURSO_NO_ENCONTRADO', message: 'El recurso solicitado no existe.' },
    409: { code: 'CONFLICTO', message: 'La solicitud entra en conflicto con el estado actual del recurso.' },
    422: { code: 'VALIDACION_FALLIDA', message: 'Los datos enviados no son válidos.' },
    429: { code: 'DEMASIADAS_SOLICITUDES', message: 'Se superó el límite de solicitudes.' },
    500: { code: 'ERROR_INTERNO', message: 'Ocurrió un error inesperado en el servidor.' },
    503: { code: 'SERVICIO_NO_DISPONIBLE', message: 'El servicio no está disponible temporalmente.' },
    504: { code: 'TIEMPO_AGOTADO', message: 'El servidor tardó demasiado en responder.' },
  };
  return mapa[status] ?? { code: 'ERROR_HTTP', message: `El servidor respondió con estado ${status}.` };
}

/**
 * Ejecuta una solicitud fetch con timeout propio, requestId correlacionable,
 * normalización de errores y registro para el laboratorio.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const url = construirUrl(configuracion.baseUrl, path, options.query);
  const rutaRegistro = `${path.startsWith('/') ? path : `/${path}`}${construirQueryString(options.query)}`;
  const requestId = crearRequestId();
  const escenario: MockScenario = options.skipMockScenario ? 'normal' : getMockScenario();
  const scenarioLog = escenario === 'normal' ? null : escenario;
  const timeoutEfectivo = options.timeoutMs ?? configuracion.timeoutMs;
  const inicio = performance.now();

  const registrar = (datos: {
    outcome: 'exito' | 'error' | 'cancelado';
    status: number | null;
    code?: string | null;
    message?: string | null;
    requestId?: string;
  }): void => {
    if (options.silent) return;
    agregarRegistro({
      timestamp: new Date().toISOString(),
      method,
      path: rutaRegistro,
      scenario: scenarioLog,
      status: datos.status,
      durationMs: Math.max(0, Math.round(performance.now() - inicio)),
      outcome: datos.outcome,
      code: datos.code ?? null,
      message: datos.message ?? null,
      requestId: datos.requestId ?? requestId,
    });
  };

  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (escenario !== 'normal') headers.set('X-Mock-Scenario', escenario);
  headers.set('X-Request-Id', requestId);

  const controller = new AbortController();
  let timedOut = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  if (options.signal?.aborted) {
    const error = new ApiError({
      kind: 'canceled',
      code: 'SOLICITUD_CANCELADA',
      message: 'La solicitud fue cancelada por el cliente.',
      requestId,
      retryable: false,
    });
    registrar({
      outcome: 'cancelado',
      status: null,
      code: error.code,
      message: error.message,
    });
    throw error;
  }

  if (Number.isFinite(timeoutEfectivo) && timeoutEfectivo > 0) {
    temporizador = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutEfectivo);
  }

  const senalExterna = options.signal;
  const alAbortarExterno = (): void => controller.abort();
  if (senalExterna) {
    if (senalExterna.aborted) controller.abort();
    else senalExterna.addEventListener('abort', alAbortarExterno, { once: true });
  }

  let respuesta: Response | undefined;
  let texto = '';
  let errorPrevio: ApiError | undefined;

  try {
    respuesta = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    texto = await respuesta.text();
  } catch (cause) {
    if (timedOut) {
      errorPrevio = new ApiError({
        kind: 'timeout',
        code: 'TIEMPO_AGOTADO',
        message: 'La solicitud superó el tiempo máximo de espera.',
        requestId,
        retryable: true,
        cause,
      });
    } else if (senalExterna?.aborted) {
      errorPrevio = new ApiError({
        kind: 'canceled',
        code: 'SOLICITUD_CANCELADA',
        message: 'La solicitud fue cancelada por el cliente.',
        requestId,
        retryable: false,
        cause,
      });
    } else {
      errorPrevio = new ApiError({
        kind: 'network',
        code: 'ERROR_DE_RED',
        message: 'No se pudo establecer conexión con la API.',
        requestId,
        retryable: true,
        cause,
      });
    }
  } finally {
    if (temporizador !== undefined) clearTimeout(temporizador);
    if (senalExterna) senalExterna.removeEventListener('abort', alAbortarExterno);
  }

  if (errorPrevio || !respuesta) {
    const error = errorPrevio ?? new ApiError({
      kind: 'network',
      code: 'ERROR_DE_RED',
      message: 'No se pudo establecer conexión con la API.',
      requestId,
      retryable: true,
    });
    registrar({
      outcome: error.kind === 'canceled' ? 'cancelado' : 'error',
      status: null,
      code: error.code,
      message: error.message,
    });
    throw error;
  }

  const respuestaOk = respuesta.ok;
  let json: unknown;

  if (texto.trim().length > 0) {
    try {
      json = JSON.parse(texto);
    } catch (cause) {
      if (respuestaOk) {
        const error = new ApiError({
          kind: 'parse',
          status: respuesta.status,
          code: 'RESPUESTA_INVALIDA',
          message: 'La respuesta de la API no es un JSON válido.',
          requestId: respuesta.headers.get('x-request-id') ?? requestId,
          retryable: true,
          cause,
        });
        registrar({
          outcome: 'error',
          status: respuesta.status,
          code: error.code,
          message: error.message,
          requestId: error.requestId ?? requestId,
        });
        throw error;
      }
    }
  }

  if (!respuestaOk) {
    const info = leerCuerpoError(json);
    const porDefecto = errorHttpPorDefecto(respuesta.status);
    const retryHeader = respuesta.headers.get('retry-after');
    const retryAfterSeconds =
      retryHeader && /^\d+$/.test(retryHeader) ? Number(retryHeader) : undefined;
    const requestIdFinal =
      info.requestId ?? respuesta.headers.get('x-request-id') ?? requestId;
    const error = new ApiError({
      kind: 'http',
      status: respuesta.status,
      code: info.code ?? porDefecto.code,
      message: info.message ?? porDefecto.message,
      details: info.details,
      requestId: requestIdFinal,
      retryable: respuesta.status >= 500 || respuesta.status === 429 || respuesta.status === 408,
      ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      cause: json,
    });
    registrar({
      outcome: 'error',
      status: respuesta.status,
      code: error.code,
      message: error.message,
      requestId: requestIdFinal,
    });
    throw error;
  }

  if (respuesta.status === 204) {
    registrar({ outcome: 'exito', status: respuesta.status });
    return undefined as T;
  }

  if (json === undefined) {
    const error = new ApiError({
      kind: 'parse',
      status: respuesta.status,
      code: 'RESPUESTA_INVALIDA',
      message: 'La respuesta de la API no es un JSON válido.',
      requestId: respuesta.headers.get('x-request-id') ?? requestId,
      retryable: true,
    });
    registrar({
      outcome: 'error',
      status: respuesta.status,
      code: error.code,
      message: error.message,
      requestId: error.requestId ?? requestId,
    });
    throw error;
  }

  registrar({ outcome: 'exito', status: respuesta.status });
  return json as T;
}
