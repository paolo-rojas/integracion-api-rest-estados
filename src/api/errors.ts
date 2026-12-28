import type { ErrorDetalle } from '../../shared/types.ts';

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'parse' | 'canceled';

export interface ApiErrorOptions {
  kind: ApiErrorKind;
  code: string;
  message: string;
  status?: number | null;
  details?: ErrorDetalle[];
  requestId?: string | null;
  retryable?: boolean;
  retryAfterSeconds?: number;
  cause?: unknown;
}

/**
 * Error normalizado del cliente HTTP. Cualquier fallo (HTTP, red, timeout o
 * respuesta ilegible) llega a la UI con esta misma forma.
 */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly code: string;
  readonly status: number | null;
  readonly details: ErrorDetalle[];
  readonly requestId: string | null;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;

  constructor(opciones: ApiErrorOptions) {
    super(opciones.message, opciones.cause !== undefined ? { cause: opciones.cause } : undefined);
    this.name = 'ApiError';
    this.kind = opciones.kind;
    this.code = opciones.code;
    this.status = opciones.status ?? null;
    this.details = opciones.details ?? [];
    this.requestId = opciones.requestId ?? null;
    this.retryable = opciones.retryable ?? false;
    this.retryAfterSeconds = opciones.retryAfterSeconds;
  }
}

export function isApiError(error: unknown): error is ApiError {
  if (error instanceof ApiError) return true;
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'ApiError' &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { kind?: unknown }).kind === 'string'
  );
}

export interface ErrorAmigable {
  /** Etiqueta corta para el badge (Timeout, HTTP 500, Sin conexión...). */
  etiqueta: string;
  titulo: string;
  descripcion: string;
  code: string;
  status: number | null;
  requestId: string | null;
  retryable: boolean;
  retryAfterSeconds?: number;
}

const MENSAJES_HTTP: Record<number, { etiqueta: string; titulo: string; descripcion: string }> = {
  400: {
    etiqueta: 'HTTP 400',
    titulo: 'La solicitud no es válida',
    descripcion: 'Revisa los parámetros enviados. El servidor no pudo interpretar la solicitud.',
  },
  401: {
    etiqueta: 'HTTP 401',
    titulo: 'Necesitas autenticarte',
    descripcion: 'La solicitud requiere una sesión válida para acceder a este recurso.',
  },
  403: {
    etiqueta: 'HTTP 403',
    titulo: 'No tienes permisos suficientes',
    descripcion: 'Tu sesión no está autorizada para realizar esta acción.',
  },
  404: {
    etiqueta: 'HTTP 404',
    titulo: 'No encontramos ese recurso',
    descripcion: 'Puede que haya sido eliminado o que el enlace ya no sea válido.',
  },
  409: {
    etiqueta: 'HTTP 409',
    titulo: 'Hay un conflicto con los datos actuales',
    descripcion: 'La operación choca con un recurso existente. Ajusta los datos e inténtalo otra vez.',
  },
  422: {
    etiqueta: 'HTTP 422',
    titulo: 'Revisa los datos enviados',
    descripcion: 'El servidor rechazó la solicitud porque algunos campos no cumplen las reglas.',
  },
  429: {
    etiqueta: 'HTTP 429',
    titulo: 'Demasiadas solicitudes',
    descripcion: 'Espera unos segundos antes de volver a intentarlo.',
  },
  500: {
    etiqueta: 'HTTP 500',
    titulo: 'Error interno del servidor',
    descripcion: 'Algo falló al procesar la solicitud. Puedes intentarlo nuevamente.',
  },
  503: {
    etiqueta: 'HTTP 503',
    titulo: 'Servicio no disponible',
    descripcion: 'El servidor está temporalmente fuera de servicio. Vuelve a intentarlo en unos segundos.',
  },
  504: {
    etiqueta: 'HTTP 504',
    titulo: 'El servidor agotó el tiempo de espera',
    descripcion: 'La respuesta tardó demasiado. Intenta nuevamente en unos momentos.',
  },
};

export function describirError(error: unknown): ErrorAmigable {
  if (!isApiError(error)) {
    return {
      etiqueta: 'Error inesperado',
      titulo: 'Ocurrió un problema inesperado',
      descripcion: 'No pudimos completar la operación. Recarga la página o inténtalo de nuevo.',
      code: 'ERROR_DESCONOCIDO',
      status: null,
      requestId: null,
      retryable: true,
    };
  }

  if (error.kind === 'timeout') {
    return {
      etiqueta: 'Timeout',
      titulo: 'La API tardó demasiado en responder',
      descripcion:
        'La solicitud superó el tiempo máximo de espera y fue cancelada. Revisa tu conexión o vuelve a intentarlo.',
      code: error.code,
      status: null,
      requestId: error.requestId,
      retryable: true,
    };
  }

  if (error.kind === 'network') {
    return {
      etiqueta: 'Sin conexión',
      titulo: 'No pudimos conectar con la API',
      descripcion:
        'Verifica que el servidor mock esté activo (npm run dev) y que la URL base de la API sea correcta.',
      code: error.code,
      status: null,
      requestId: error.requestId,
      retryable: true,
    };
  }

  if (error.kind === 'parse') {
    return {
      etiqueta: 'Respuesta inválida',
      titulo: 'La API devolvió una respuesta inesperada',
      descripcion: 'El cuerpo de la respuesta no es un JSON válido según el contrato documentado.',
      code: error.code,
      status: error.status,
      requestId: error.requestId,
      retryable: true,
    };
  }

  if (error.kind === 'canceled') {
    return {
      etiqueta: 'Cancelada',
      titulo: 'La solicitud fue cancelada',
      descripcion: 'La operación se detuvo antes de recibir una respuesta.',
      code: error.code,
      status: null,
      requestId: error.requestId,
      retryable: false,
    };
  }

  const status = error.status ?? 0;
  const base = MENSAJES_HTTP[status] ?? {
    etiqueta: status > 0 ? `HTTP ${status}` : 'Error de API',
    titulo: 'No se pudo completar la solicitud',
    descripcion: 'El servidor devolvió una respuesta de error.',
  };

  return {
    etiqueta: base.etiqueta,
    titulo: base.titulo,
    descripcion: error.message || base.descripcion,
    code: error.code,
    status: error.status,
    requestId: error.requestId,
    retryable: error.retryable,
    retryAfterSeconds: error.retryAfterSeconds,
  };
}
