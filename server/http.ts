import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import type { ErrorDetalle, ErrorRespuesta } from '../shared/types.ts';

export function generarRequestId(): string {
  return `req_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
}

export interface OpcionesError {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetalle[];
  retryAfterSeconds?: number;
}

export function enviarError(res: Response, opciones: OpcionesError): Response {
  const requestId = String(res.locals.requestId ?? generarRequestId());
  const body: ErrorRespuesta = {
    error: {
      code: opciones.code,
      message: opciones.message,
      ...(opciones.details && opciones.details.length > 0 ? { details: opciones.details } : {}),
      requestId,
      timestamp: new Date().toISOString(),
    },
  };

  res.setHeader('Cache-Control', 'no-store');
  if (opciones.retryAfterSeconds !== undefined) {
    res.setHeader('Retry-After', String(opciones.retryAfterSeconds));
  }
  return res.status(opciones.status).json(body);
}

export interface DefinicionFallo {
  status: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
  details?: ErrorDetalle[];
}

/** Respuestas genéricas usadas por la inyección de fallas del API mock. */
export const FALLOS_MOCK: Record<string, DefinicionFallo> = {
  'error-400': {
    status: 400,
    code: 'SOLICITUD_INVALIDA',
    message: 'La solicitud contiene parámetros inválidos.',
  },
  'error-401': {
    status: 401,
    code: 'NO_AUTORIZADO',
    message: 'Necesitas autenticarte para acceder a este recurso.',
  },
  'error-403': {
    status: 403,
    code: 'PROHIBIDO',
    message: 'No tienes permisos para realizar esta acción.',
  },
  'error-404': {
    status: 404,
    code: 'RECURSO_NO_ENCONTRADO',
    message: 'El recurso solicitado no existe.',
  },
  'error-409': {
    status: 409,
    code: 'CONFLICTO',
    message: 'La solicitud entra en conflicto con el estado actual del recurso.',
  },
  'error-422': {
    status: 422,
    code: 'VALIDACION_FALLIDA',
    message: 'Los datos enviados no son válidos.',
    details: [{ field: 'titulo', message: 'El título ya está reservado por el servidor.' }],
  },
  'error-429': {
    status: 429,
    code: 'DEMASIADAS_SOLICITUDES',
    message: 'Has realizado demasiadas solicitudes. Intenta nuevamente en unos segundos.',
    retryAfterSeconds: 2,
  },
  'error-500': {
    status: 500,
    code: 'ERROR_INTERNO',
    message: 'Ocurrió un error inesperado en el servidor.',
  },
  'error-503': {
    status: 503,
    code: 'SERVICIO_NO_DISPONIBLE',
    message: 'El servicio no está disponible temporalmente. Intenta nuevamente.',
    retryAfterSeconds: 2,
  },
  'error-504': {
    status: 504,
    code: 'TIEMPO_AGOTADO',
    message: 'El servidor tardó demasiado en responder.',
  },
};
