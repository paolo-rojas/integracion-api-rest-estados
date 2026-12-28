/**
 * Smoke test reproducible de la API mock.
 *
 * Levanta la app Express en un puerto efímero, ejecuta casos felices y casos
 * de error (4xx, 5xx, timeout, JSON corrupto, colección vacía) y, con --write,
 * guarda la evidencia en docs/evidence/:
 *   - api-requests.log   (log legible de cada solicitud)
 *   - api-requests.json  (registros estructurados)
 *   - api-summary.md     (tabla resumen en Markdown)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockApp } from '../server/app.ts';
import { FALLOS_MOCK, type DefinicionFallo } from '../server/http.ts';
import type { Actividad, ActividadInput, ListaActividadesRespuesta } from '../shared/types.ts';

type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Outcome = 'exito' | 'error-http' | 'timeout' | 'json-invalido' | 'error-red';

const DIRECTORIO_SCRIPT = path.dirname(fileURLToPath(import.meta.url));
const DIRECTORIO_EVIDENCIA = path.resolve(DIRECTORIO_SCRIPT, '..', 'docs', 'evidence');
const ESCRIBIR = process.argv.includes('--write');
const LATENCIA_SERVIDOR_MS = 0;
const FAULT_TIMEOUT_SERVIDOR_MS = 400;
const TIMEOUT_CLIENTE_MS = 150;

const PROYECTO_EVIDENCIA = 'Programa Formativo Mente 2026';
const TITULO_NUEVA = 'Actividad de evidencia API';

const NUEVA_ACTIVIDAD: ActividadInput = {
  titulo: TITULO_NUEVA,
  descripcion: 'Actividad creada por scripts/api-smoke.ts para demostrar el cierre de POST /api/actividades.',
  proyecto: PROYECTO_EVIDENCIA,
  estado: 'pendiente',
  prioridad: 'media',
  fechaLimite: '2027-01-15',
};

interface RespuestaCruda {
  status: number | null;
  headers: Headers;
  texto: string;
  json: unknown;
  outcome: Outcome;
  code: string | null;
  message: string | null;
  retryAfter: string | null;
  errorRed: string | null;
}

interface CasoSmoke {
  nombre: string;
  metodo: MetodoHttp;
  ruta: string;
  escenario?: string;
  cuerpo?: unknown;
  /** Cuerpo enviado tal cual (p. ej. JSON mal formado). */
  cuerpoTexto?: string;
  cabeceras?: Record<string, string>;
  esperado: number | 'timeout';
  codigoEsperado?: string;
  resultadoEsperado?: Outcome;
  timeoutClienteMs?: number;
  validar?: (respuesta: RespuestaCruda) => void;
}

interface RegistroSmoke {
  numero: number;
  nombre: string;
  timestamp: string;
  metodo: MetodoHttp;
  ruta: string;
  escenario: string | null;
  requestId: string;
  status: number | null;
  outcome: Outcome;
  code: string | null;
  message: string | null;
  retryAfter: string | null;
  duracionMs: number;
  bytes: number;
  cumple: boolean;
  fallo: string | null;
}

function afirmar(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

function objeto(valor: unknown, etiqueta: string): Record<string, unknown> {
  afirmar(
    typeof valor === 'object' && valor !== null && !Array.isArray(valor),
    `${etiqueta} debe ser un objeto JSON.`,
  );
  return valor as Record<string, unknown>;
}

function arreglo(valor: unknown, etiqueta: string): unknown[] {
  afirmar(Array.isArray(valor), `${etiqueta} debe ser un arreglo.`);
  return valor;
}

function dataDe(respuesta: RespuestaCruda): Record<string, unknown> {
  return objeto(objeto(respuesta.json, 'El cuerpo de la respuesta').data, 'data');
}

function errorDe(respuesta: RespuestaCruda): Record<string, unknown> {
  return objeto(objeto(respuesta.json, 'El cuerpo de la respuesta').error, 'error');
}

function detallesDe(respuesta: RespuestaCruda): Record<string, unknown>[] {
  return arreglo(errorDe(respuesta).details, 'error.details').map((detalle, indice) =>
    objeto(detalle, `error.details[${indice}]`),
  );
}

/** Campos presentes en error.details, en el orden en que los devuelve la API. */
function camposConError(respuesta: RespuestaCruda): string[] {
  return detallesDe(respuesta).map((detalle) => String(detalle.field ?? ''));
}

function construirCasos(): CasoSmoke[] {
  const casos: CasoSmoke[] = [
    {
      nombre: 'Salud del API (ignora X-Mock-Scenario: error-500)',
      metodo: 'GET',
      ruta: '/api/salud',
      escenario: 'error-500',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const data = dataDe(r);
        afirmar(data.status === 'ok', 'data.status debe ser "ok".');
        afirmar(data.servicio === 'mente-api-mock', 'data.servicio debe ser "mente-api-mock".');
        afirmar(data.version === '1.0.0', 'data.version debe ser "1.0.0".');
        afirmar(data.entorno === 'mock', 'data.entorno debe ser "mock".');
        afirmar(typeof data.timestamp === 'string', 'data.timestamp debe ser una fecha ISO.');
      },
    },
    {
      nombre: 'Contrato OpenAPI en YAML (ignora la falla simulada)',
      metodo: 'GET',
      ruta: '/api/openapi.yaml',
      escenario: 'error-500',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        afirmar(
          (r.headers.get('content-type') ?? '').includes('yaml'),
          'Content-Type debe ser application/yaml.',
        );
        afirmar(r.texto.includes('openapi: 3.0.3'), 'El YAML debe declarar OpenAPI 3.0.3.');
        afirmar(
          r.texto.includes('/actividades/{id}/estado'),
          'El contrato debe documentar PATCH /actividades/{id}/estado.',
        );
        afirmar(
          r.texto.includes('X-Mock-Scenario'),
          'El contrato debe documentar el encabezado X-Mock-Scenario.',
        );
      },
    },
    {
      nombre: 'Documentación Swagger UI (ignora la falla simulada)',
      metodo: 'GET',
      ruta: '/api/docs/',
      escenario: 'error-500',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        afirmar(
          (r.headers.get('content-type') ?? '').includes('text/html'),
          'Content-Type debe ser text/html.',
        );
        afirmar(r.texto.includes('API Mente · OpenAPI'), 'La página debe tener el título de Mente.');
        afirmar(r.texto.includes('swagger-ui'), 'La página debe cargar Swagger UI.');
      },
    },
    {
      nombre: 'Resumen agregado del programa',
      metodo: 'GET',
      ruta: '/api/resumen',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const data = dataDe(r);
        const porEstado = objeto(data.porEstado, 'data.porEstado');
        afirmar(data.total === 14, 'El seed debe tener 14 actividades.');
        afirmar(porEstado.pendiente === 7, 'Deben existir 7 actividades pendientes.');
        afirmar(porEstado.en_progreso === 4, 'Deben existir 4 actividades en progreso.');
        afirmar(porEstado.completada === 3, 'Deben existir 3 actividades completadas.');
        afirmar(data.porcentajeCompletadas === 21, 'El porcentaje completado debe ser 21%.');
        afirmar(typeof data.vencenEn7Dias === 'number', 'vencenEn7Dias debe ser numérico.');
        afirmar(
          arreglo(data.proximas, 'data.proximas').length === 4,
          'data.proximas debe devolver las 4 actividades activas más próximas a vencer.',
        );
      },
    },
    {
      nombre: 'Listado paginado y ordenado por fecha límite',
      metodo: 'GET',
      ruta: '/api/actividades?page=1&pageSize=6&sort=fechaLimite:asc',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const cuerpo = objeto(r.json, 'cuerpo') as unknown as ListaActividadesRespuesta;
        const data = arreglo(cuerpo.data, 'data') as Actividad[];
        const meta = objeto(cuerpo.meta, 'meta');
        afirmar(data.length === 6, 'La primera página debe tener 6 elementos.');
        afirmar(meta.page === 1 && meta.pageSize === 6, 'La paginación debe ser page=1, pageSize=6.');
        afirmar(meta.total === 14 && meta.totalPages === 3, 'Deben existir 14 elementos en 3 páginas.');
        for (let indice = 1; indice < data.length; indice += 1) {
          afirmar(
            data[indice - 1]!.fechaLimite <= data[indice]!.fechaLimite,
            'Las fechas límite deben estar ordenadas de forma ascendente.',
          );
        }
      },
    },
    {
      nombre: 'Listado filtrado por texto, estado y prioridad',
      metodo: 'GET',
      ruta: '/api/actividades?q=api&estado=pendiente&prioridad=alta&page=1&pageSize=10&sort=titulo:asc',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const cuerpo = objeto(r.json, 'cuerpo') as unknown as ListaActividadesRespuesta;
        const data = arreglo(cuerpo.data, 'data') as Actividad[];
        const meta = objeto(cuerpo.meta, 'meta');
        afirmar(data.length >= 1, 'El filtro debe encontrar al menos una actividad.');
        afirmar(
          data.every((item) => item.estado === 'pendiente' && item.prioridad === 'alta'),
          'Todos los resultados deben estar pendientes y ser de prioridad alta.',
        );
        afirmar(
          data.every((item) =>
            `${item.titulo} ${item.descripcion} ${item.proyecto}`.toLocaleLowerCase('es').includes('api'),
          ),
          'Todos los resultados deben contener el término "api".',
        );
        afirmar(Number(meta.total) >= data.length, 'meta.total debe incluir todos los resultados filtrados.');
      },
    },
    {
      nombre: 'Segunda página del listado por defecto',
      metodo: 'GET',
      ruta: '/api/actividades?page=2&pageSize=5',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const cuerpo = objeto(r.json, 'cuerpo') as unknown as ListaActividadesRespuesta;
        afirmar(arreglo(cuerpo.data, 'data').length === 5, 'La segunda página debe tener 5 elementos.');
        const meta = objeto(cuerpo.meta, 'meta');
        afirmar(meta.page === 2 && meta.total === 14 && meta.totalPages === 3, 'Metadatos de página inesperados.');
      },
    },
    {
      nombre: 'Parámetros de consulta inválidos',
      metodo: 'GET',
      ruta: '/api/actividades?page=0&pageSize=999&sort=invalido&estado=desconocido',
      esperado: 400,
      codigoEsperado: 'PARAMETROS_INVALIDOS',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        const campos = camposConError(r);
        for (const campo of ['estado', 'page', 'pageSize', 'sort']) {
          afirmar(campos.includes(campo), `error.details debe señalar el campo ${campo}.`);
        }
      },
    },
    {
      nombre: 'Detalle de una actividad existente',
      metodo: 'GET',
      ruta: '/api/actividades/act-001',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const data = dataDe(r);
        afirmar(data.id === 'act-001', 'data.id debe ser act-001.');
        afirmar(
          typeof data.titulo === 'string' && data.titulo.includes('autenticación'),
          'data.titulo debe corresponder a la primera actividad del seed.',
        );
      },
    },
    {
      nombre: 'Identificador con formato inválido',
      metodo: 'GET',
      ruta: '/api/actividades/123',
      esperado: 400,
      codigoEsperado: 'ID_INVALIDO',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        afirmar(camposConError(r).includes('id'), 'error.details debe señalar el campo id.');
      },
    },
    {
      nombre: 'Actividad inexistente',
      metodo: 'GET',
      ruta: '/api/actividades/act-999',
      esperado: 404,
      codigoEsperado: 'ACTIVIDAD_NO_ENCONTRADA',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        afirmar(String(errorDe(r).message).includes('act-999'), 'El mensaje debe mencionar el id solicitado.');
      },
    },
    {
      nombre: 'Crear actividad válida',
      metodo: 'POST',
      ruta: '/api/actividades',
      cuerpo: NUEVA_ACTIVIDAD,
      esperado: 201,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const data = dataDe(r);
        afirmar(data.id === 'act-015', 'La actividad creada debe recibir el id act-015.');
        afirmar(data.titulo === TITULO_NUEVA, 'El título debe conservarse.');
        afirmar(data.estado === 'pendiente' && data.prioridad === 'media', 'Estado y prioridad iniciales inesperados.');
        afirmar(typeof data.creadaEn === 'string', 'creadaEn debe estar presente.');
        afirmar(
          r.headers.get('location') === '/api/actividades/act-015',
          'La respuesta 201 debe incluir Location: /api/actividades/act-015.',
        );
      },
    },
    {
      nombre: 'Crear actividad duplicada (mismo título y proyecto)',
      metodo: 'POST',
      ruta: '/api/actividades',
      cuerpo: NUEVA_ACTIVIDAD,
      esperado: 409,
      codigoEsperado: 'ACTIVIDAD_DUPLICADA',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        afirmar(camposConError(r).includes('titulo'), 'error.details debe señalar el campo titulo.');
      },
    },
    {
      nombre: 'Crear actividad con datos inválidos',
      metodo: 'POST',
      ruta: '/api/actividades',
      cuerpo: {
        titulo: 'abc',
        descripcion: 'corta',
        proyecto: '',
        prioridad: 'urgente',
        fechaLimite: '2026-02-30',
      },
      esperado: 422,
      codigoEsperado: 'VALIDACION_FALLIDA',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        const campos = camposConError(r);
        for (const campo of ['titulo', 'descripcion', 'proyecto', 'prioridad', 'fechaLimite']) {
          afirmar(campos.includes(campo), `error.details debe señalar el campo ${campo}.`);
        }
      },
    },
    {
      nombre: 'Cuerpo JSON mal formado',
      metodo: 'POST',
      ruta: '/api/actividades',
      cuerpoTexto: '{"titulo": "sin cerrar"',
      cabeceras: { 'Content-Type': 'application/json' },
      esperado: 400,
      codigoEsperado: 'JSON_INVALIDO',
      resultadoEsperado: 'error-http',
    },
    {
      nombre: 'Actualizar actividad (PUT completo)',
      metodo: 'PUT',
      ruta: '/api/actividades/act-015',
      cuerpo: {
        ...NUEVA_ACTIVIDAD,
        titulo: 'Actividad de evidencia API (actualizada)',
        estado: 'en_progreso',
        prioridad: 'alta',
        fechaLimite: '2027-01-20',
      },
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const data = dataDe(r);
        afirmar(data.id === 'act-015', 'El id no debe cambiar al actualizar.');
        afirmar(data.estado === 'en_progreso', 'El estado debe actualizarse a en_progreso.');
        afirmar(data.prioridad === 'alta', 'La prioridad debe actualizarse a alta.');
        afirmar(data.fechaLimite === '2027-01-20', 'La fecha límite debe actualizarse.');
      },
    },
    {
      nombre: 'Actualizar actividad con cuerpo vacío',
      metodo: 'PUT',
      ruta: '/api/actividades/act-015',
      cuerpo: {},
      esperado: 422,
      codigoEsperado: 'VALIDACION_FALLIDA',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        const campos = camposConError(r);
        for (const campo of ['titulo', 'descripcion', 'proyecto', 'estado', 'prioridad', 'fechaLimite']) {
          afirmar(campos.includes(campo), `error.details debe señalar el campo ${campo}.`);
        }
      },
    },
    {
      nombre: 'Cambiar solo el estado de la actividad',
      metodo: 'PATCH',
      ruta: '/api/actividades/act-015/estado',
      cuerpo: { estado: 'completada' },
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const data = dataDe(r);
        afirmar(data.estado === 'completada', 'El estado debe actualizarse a completada.');
        afirmar(data.titulo === 'Actividad de evidencia API (actualizada)', 'El resto de campos no debe cambiar.');
      },
    },
    {
      nombre: 'Cambiar estado con un valor no permitido',
      metodo: 'PATCH',
      ruta: '/api/actividades/act-015/estado',
      cuerpo: { estado: 'archivada' },
      esperado: 422,
      codigoEsperado: 'VALIDACION_FALLIDA',
      resultadoEsperado: 'error-http',
      validar: (r) => {
        afirmar(camposConError(r).includes('estado'), 'error.details debe señalar el campo estado.');
      },
    },
    {
      nombre: 'Eliminar actividad (204 sin cuerpo)',
      metodo: 'DELETE',
      ruta: '/api/actividades/act-015',
      esperado: 204,
      resultadoEsperado: 'exito',
      validar: (r) => {
        afirmar(r.texto === '', 'La respuesta 204 no debe incluir cuerpo.');
      },
    },
    {
      nombre: 'Consultar la actividad eliminada',
      metodo: 'GET',
      ruta: '/api/actividades/act-015',
      esperado: 404,
      codigoEsperado: 'ACTIVIDAD_NO_ENCONTRADA',
      resultadoEsperado: 'error-http',
    },
  ];

  for (const [escenario, fallo] of Object.entries(FALLOS_MOCK) as [string, DefinicionFallo][]) {
    casos.push({
      nombre: `Falla simulada ${escenario} → HTTP ${fallo.status}`,
      metodo: 'GET',
      ruta: '/api/actividades',
      escenario,
      esperado: fallo.status,
      codigoEsperado: fallo.code,
      resultadoEsperado: 'error-http',
      validar: (r) => {
        const error = errorDe(r);
        afirmar(error.code === fallo.code, `error.code debe ser ${fallo.code}.`);
        afirmar(
          error.requestId === r.headers.get('x-request-id'),
          'error.requestId debe coincidir con el encabezado X-Request-Id.',
        );
        if (fallo.retryAfterSeconds !== undefined) {
          afirmar(
            r.headers.get('retry-after') === String(fallo.retryAfterSeconds),
            `Retry-After debe ser ${fallo.retryAfterSeconds}.`,
          );
        }
        if (fallo.details) {
          afirmar(
            detallesDe(r).length === fallo.details.length,
            `error.details debe contener ${fallo.details.length} elemento(s).`,
          );
        }
      },
    });
  }

  casos.push(
    {
      nombre: 'Timeout: el cliente aborta antes de que el servidor responda',
      metodo: 'GET',
      ruta: '/api/resumen',
      escenario: 'timeout',
      esperado: 'timeout',
      codigoEsperado: 'TIEMPO_AGOTADO',
      resultadoEsperado: 'timeout',
      timeoutClienteMs: TIMEOUT_CLIENTE_MS,
      validar: (r) => {
        afirmar(r.status === null, 'No debe existir respuesta HTTP cuando el cliente aborta.');
        afirmar(r.errorRed?.includes('Abort') || r.errorRed?.includes('abort'), 'El error debe provenir del aborto.');
      },
    },
    {
      nombre: 'Respuesta 200 con JSON corrupto',
      metodo: 'GET',
      ruta: '/api/actividades',
      escenario: 'invalid-json',
      esperado: 200,
      codigoEsperado: 'RESPUESTA_INVALIDA',
      resultadoEsperado: 'json-invalido',
      validar: (r) => {
        afirmar(
          (r.headers.get('content-type') ?? '').includes('application/json'),
          'El servidor debe declarar Content-Type application/json.',
        );
        afirmar(r.json === undefined, 'El cuerpo corrupto no debe poder interpretarse como JSON.');
      },
    },
    {
      nombre: 'Colección vacía (data: [] y meta en cero)',
      metodo: 'GET',
      ruta: '/api/actividades',
      escenario: 'empty',
      esperado: 200,
      resultadoEsperado: 'exito',
      validar: (r) => {
        const cuerpo = objeto(r.json, 'cuerpo') as unknown as ListaActividadesRespuesta;
        afirmar(Array.isArray(cuerpo.data) && cuerpo.data.length === 0, 'data debe ser un arreglo vacío.');
        afirmar(
          cuerpo.meta.page === 1 && cuerpo.meta.total === 0 && cuerpo.meta.totalPages === 0,
          'meta debe reflejar una colección vacía.',
        );
      },
    },
    {
      nombre: 'Ruta /api inexistente',
      metodo: 'GET',
      ruta: '/api/inexistente',
      esperado: 404,
      codigoEsperado: 'RUTA_NO_ENCONTRADA',
      resultadoEsperado: 'error-http',
    },
  );

  return casos;
}

async function ejecutarCaso(
  baseUrl: string,
  numero: number,
  caso: CasoSmoke,
): Promise<RegistroSmoke> {
  const requestId = `req_smoke_${String(numero).padStart(2, '0')}`;
  const headers = new Headers(caso.cabeceras);
  headers.set('Accept', 'application/json');
  headers.set('X-Request-Id', requestId);
  if (caso.escenario) headers.set('X-Mock-Scenario', caso.escenario);
  if ((caso.cuerpo !== undefined || caso.cuerpoTexto !== undefined) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controlador = new AbortController();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  if (caso.timeoutClienteMs !== undefined) {
    temporizador = setTimeout(() => {
      timedOut = true;
      controlador.abort();
    }, caso.timeoutClienteMs);
  }

  const inicio = performance.now();
  let status: number | null = null;
  let responseHeaders = new Headers();
  let texto = '';
  let errorRed: string | null = null;

  try {
    const respuesta = await fetch(`${baseUrl}${caso.ruta}`, {
      method: caso.metodo,
      headers,
      body: caso.cuerpoTexto ?? (caso.cuerpo !== undefined ? JSON.stringify(caso.cuerpo) : undefined),
      signal: controlador.signal,
    });
    status = respuesta.status;
    responseHeaders = respuesta.headers;
    texto = await respuesta.text();
  } catch (error) {
    errorRed = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  } finally {
    if (temporizador !== undefined) clearTimeout(temporizador);
  }

  const duracionMs = Math.round(performance.now() - inicio);
  const tipoContenido = (responseHeaders.get('content-type') ?? '').toLowerCase();
  const esJson = tipoContenido.includes('json');
  let json: unknown;
  let jsonInvalido = false;

  if (texto.trim().length > 0 && esJson) {
    try {
      json = JSON.parse(texto);
    } catch {
      jsonInvalido = true;
    }
  }

  let outcome: Outcome;
  let code: string | null = null;
  let message: string | null = null;

  if (timedOut) {
    outcome = 'timeout';
    code = 'TIEMPO_AGOTADO';
    message = 'La solicitud superó el tiempo máximo de espera configurado en el cliente.';
  } else if (errorRed) {
    outcome = 'error-red';
    code = 'ERROR_DE_RED';
    message = errorRed;
  } else if (status !== null && status >= 400) {
    outcome = 'error-http';
    const sobre = (() => {
      if (typeof json !== 'object' || json === null || !('error' in json)) return null;
      const error = (json as { error?: unknown }).error;
      if (typeof error !== 'object' || error === null) return null;
      return error as { code?: unknown; message?: unknown };
    })();
    code = typeof sobre?.code === 'string' ? sobre.code : `HTTP_${status}`;
    message = typeof sobre?.message === 'string' ? sobre.message : `El servidor respondió con estado ${status}.`;
  } else if (status !== null && status >= 200 && status < 300) {
    if (esJson && texto.trim().length > 0 && jsonInvalido) {
      outcome = 'json-invalido';
      code = 'RESPUESTA_INVALIDA';
      message = 'La respuesta 2xx declara JSON pero su cuerpo no se puede interpretar.';
    } else {
      outcome = 'exito';
    }
  } else {
    outcome = 'error-red';
    code = 'ERROR_DESCONOCIDO';
    message = 'La solicitud terminó sin estado HTTP.';
  }

  const respuestaCruda: RespuestaCruda = {
    status,
    headers: responseHeaders,
    texto,
    json,
    outcome,
    code,
    message,
    retryAfter: responseHeaders.get('retry-after'),
    errorRed,
  };

  const problemas: string[] = [];
  if (caso.esperado === 'timeout') {
    if (status !== null) problemas.push(`se esperaba timeout sin respuesta HTTP, pero llegó ${status}.`);
  } else if (status !== caso.esperado) {
    problemas.push(`se esperaba HTTP ${caso.esperado} y se obtuvo ${status ?? 'sin respuesta'}.`);
  }
  if (caso.codigoEsperado !== undefined && code !== caso.codigoEsperado) {
    problemas.push(`se esperaba código ${caso.codigoEsperado} y se obtuvo ${code ?? 'ninguno'}.`);
  }
  if (caso.resultadoEsperado !== undefined && outcome !== caso.resultadoEsperado) {
    problemas.push(`se esperaba resultado ${caso.resultadoEsperado} y se obtuvo ${outcome}.`);
  }
  if (caso.esperado !== 'timeout') {
    const requestIdRespuesta = responseHeaders.get('x-request-id');
    if (requestIdRespuesta !== requestId) {
      problemas.push(`X-Request-Id de la respuesta (${requestIdRespuesta ?? 'ausente'}) no correlaciona con ${requestId}.`);
    }
  }
  if (caso.validar) {
    try {
      caso.validar(respuestaCruda);
    } catch (error) {
      problemas.push(error instanceof Error ? error.message : String(error));
    }
  }

  return {
    numero,
    nombre: caso.nombre,
    timestamp: new Date().toISOString(),
    metodo: caso.metodo,
    ruta: caso.ruta,
    escenario: caso.escenario ?? null,
    requestId: responseHeaders.get('x-request-id') ?? requestId,
    status,
    outcome,
    code,
    message,
    retryAfter: responseHeaders.get('retry-after'),
    duracionMs,
    bytes: Buffer.byteLength(texto, 'utf8'),
    cumple: problemas.length === 0,
    fallo: problemas.length > 0 ? problemas.join(' ') : null,
  };
}

function escaparCeldaMarkdown(valor: string): string {
  return valor.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function generarLogLegible(registros: RegistroSmoke[], generadoEn: string, baseUrl: string): string {
  const cumplen = registros.filter((registro) => registro.cumple).length;
  const lineas = [
    'Mente · Evidencia de solicitudes a la API mock',
    `Generado: ${generadoEn}`,
    `Servidor: ${baseUrl} · latencia=${LATENCIA_SERVIDOR_MS} ms · timeout de falla=${FAULT_TIMEOUT_SERVIDOR_MS} ms · timeout de cliente=${TIMEOUT_CLIENTE_MS} ms`,
    `Resultado: ${cumplen}/${registros.length} casos cumplen`,
    '',
  ];

  for (const registro of registros) {
    const numero = `#${String(registro.numero).padStart(2, '0')}`;
    const estado = registro.cumple ? 'CUMPLE' : 'FALLA ';
    const escenario = registro.escenario ? ` [X-Mock-Scenario: ${registro.escenario}]` : '';
    const retryAfter = registro.retryAfter ? ` · Retry-After=${registro.retryAfter}` : '';
    lineas.push(
      `${numero} [${estado}] ${registro.timestamp} ${registro.metodo.padEnd(6)} ${registro.ruta}${escenario} -> ${registro.status ?? 'sin respuesta'} · ${registro.outcome} · code=${registro.code ?? '—'} · ${registro.duracionMs} ms · ${registro.bytes} B · requestId=${registro.requestId}${retryAfter}`,
    );
    if (registro.message) lineas.push(`        mensaje: ${registro.message}`);
    if (registro.fallo) lineas.push(`        FALLA: ${registro.fallo}`);
  }

  lineas.push(
    '',
    'Leyenda: exito = 2xx con cuerpo válido; error-http = 4xx/5xx con sobre { error }; timeout = el cliente abortó la solicitud; json-invalido = 2xx con JSON corrupto; error-red = fallo de conexión.',
    '',
  );
  return lineas.join('\n');
}

function generarResumenMarkdown(registros: RegistroSmoke[], generadoEn: string, baseUrl: string): string {
  const cumplen = registros.filter((registro) => registro.cumple).length;
  const fallan = registros.length - cumplen;
  const lineas = [
    '# Evidencia · Solicitudes a la API mock',
    '',
    `- **Generado:** ${generadoEn}`,
    `- **Servidor:** API mock Express en \`${baseUrl}\` (puerto efímero, datos del seed)`,
    `- **Casos ejecutados:** ${registros.length} · **Cumplen:** ${cumplen} · **Fallan:** ${fallan}`,
    '- **Script reproducible:** `npm run evidence:api` (`scripts/api-smoke.ts --write`)',
    '',
    '| # | Caso | Solicitud | Escenario | HTTP | Resultado | Código | Tiempo | Estado |',
    '|---:|---|---|---|---:|---|---|---:|---|',
  ];

  for (const registro of registros) {
    lineas.push(
      `| ${registro.numero} | ${escaparCeldaMarkdown(registro.nombre)} | \`${registro.metodo} ${escaparCeldaMarkdown(registro.ruta)}\` | ${registro.escenario ? `\`${registro.escenario}\`` : '—'} | ${registro.status ?? '—'} | ${registro.outcome} | ${registro.code ?? '—'} | ${registro.duracionMs} ms | ${registro.cumple ? 'CUMPLE' : `FALLA: ${escaparCeldaMarkdown(registro.fallo ?? '')}`} |`,
    );
  }

  lineas.push(
    '',
    '> El log legible completo está en `docs/evidence/api-requests.log` y la versión estructurada en `docs/evidence/api-requests.json`.',
    '',
  );
  return lineas.join('\n');
}

async function principal(): Promise<void> {
  const casos = construirCasos();
  const app = createMockApp({
    latencyMs: LATENCIA_SERVIDOR_MS,
    faultTimeoutMs: FAULT_TIMEOUT_SERVIDOR_MS,
    enableFaults: true,
    serveStatic: false,
  });

  const servidor = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    servidor.once('listening', () => resolve());
    servidor.once('error', reject);
  });
  const direccion = servidor.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${direccion.port}`;
  const registros: RegistroSmoke[] = [];

  try {
    for (const [indice, caso] of casos.entries()) {
      registros.push(await ejecutarCaso(baseUrl, indice + 1, caso));
    }
  } finally {
    await new Promise<void>((resolve) => {
      servidor.close(() => resolve());
      servidor.closeAllConnections();
    });
  }

  const generadoEn = new Date().toISOString();
  const cumplen = registros.filter((registro) => registro.cumple).length;
  const fallan = registros.length - cumplen;
  const salida = {
    generatedAt: generadoEn,
    node: process.version,
    baseUrl,
    servidor: {
      latenciaMs: LATENCIA_SERVIDOR_MS,
      faultTimeoutMs: FAULT_TIMEOUT_SERVIDOR_MS,
      timeoutClienteMs: TIMEOUT_CLIENTE_MS,
    },
    totales: { casos: registros.length, cumplen, fallan },
    requests: registros,
  };

  if (ESCRIBIR) {
    await mkdir(DIRECTORIO_EVIDENCIA, { recursive: true });
    await writeFile(
      path.join(DIRECTORIO_EVIDENCIA, 'api-requests.json'),
      `${JSON.stringify(salida, null, 2)}\n`,
      'utf8',
    );
    await writeFile(
      path.join(DIRECTORIO_EVIDENCIA, 'api-requests.log'),
      generarLogLegible(registros, generadoEn, baseUrl),
      'utf8',
    );
    await writeFile(
      path.join(DIRECTORIO_EVIDENCIA, 'api-summary.md'),
      generarResumenMarkdown(registros, generadoEn, baseUrl),
      'utf8',
    );
  }

  for (const registro of registros) {
    const marca = registro.cumple ? 'OK  ' : 'FALLA';
    console.log(
      `${marca} #${String(registro.numero).padStart(2, '0')} ${registro.metodo} ${registro.ruta} -> ${registro.status ?? 'timeout'} (${registro.duracionMs} ms)${registro.fallo ? ` · ${registro.fallo}` : ''}`,
    );
  }
  console.log(`\n${cumplen}/${registros.length} casos cumplen · ${fallan} fallan`);
  if (ESCRIBIR) console.log(`Evidencia escrita en ${DIRECTORIO_EVIDENCIA}`);
  if (fallan > 0) process.exitCode = 1;
}

await principal();
