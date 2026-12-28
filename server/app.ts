import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import swaggerUi, { type JsonObject } from 'swagger-ui-express';
import YAML from 'yaml';
import {
  type Actividad,
  type ActividadRespuesta,
  type EstadoActividad,
  type ListaActividadesRespuesta,
  type PrioridadActividad,
  type Resumen,
  type ResumenRespuesta,
  type SaludRespuesta,
  type SortActividad,
} from '../shared/types.ts';
import { seedActividades } from './data/seed.ts';
import { FALLOS_MOCK, enviarError, generarRequestId } from './http.ts';
import { parsearQueryLista } from './query.ts';
import {
  esIdActividadValido,
  validarActividadInput,
  validarCambioEstado,
} from './validation.ts';

export const VERSION_API = '1.0.0';

export interface MockAppOptions {
  /** Datos iniciales; se clonan para no mutar el arreglo original. */
  seed?: Actividad[];
  /** Latencia artificial para que los estados de carga sean visibles en desarrollo. */
  latencyMs?: number;
  /** Habilita la inyección de fallas mediante el encabezado X-Mock-Scenario. */
  enableFaults?: boolean;
  /** Espera del escenario "timeout" antes de responder 504. */
  faultTimeoutMs?: number;
  /** Sirve el build de Vite (dist/) y el fallback de SPA. */
  serveStatic?: boolean;
  staticDir?: string;
}

const ESPERA_PREDETERMINADA_MS = 180;
const TIMEOUT_FALLA_PREDETERMINADO_MS = 12_000;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fechaLocalISO(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha: Date, dias: number): Date {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function normalizarTexto(valor: string): string {
  return valor.trim().toLocaleLowerCase('es');
}

function compararActividades(a: Actividad, b: Actividad, sort: SortActividad): number {
  switch (sort) {
    case 'fechaLimite:asc':
      return a.fechaLimite.localeCompare(b.fechaLimite) || a.titulo.localeCompare(b.titulo, 'es');
    case 'fechaLimite:desc':
      return b.fechaLimite.localeCompare(a.fechaLimite) || a.titulo.localeCompare(b.titulo, 'es');
    case 'titulo:asc':
      return a.titulo.localeCompare(b.titulo, 'es');
    case 'titulo:desc':
      return b.titulo.localeCompare(a.titulo, 'es');
    case 'creadaEn:desc':
      return b.creadaEn.localeCompare(a.creadaEn) || b.id.localeCompare(a.id);
    default:
      return 0;
  }
}

function calcularResumen(store: Actividad[], ahora = new Date()): Resumen {
  const porEstado: Record<EstadoActividad, number> = {
    pendiente: 0,
    en_progreso: 0,
    completada: 0,
  };
  const porPrioridad: Record<PrioridadActividad, number> = { alta: 0, media: 0, baja: 0 };

  const hoy = fechaLocalISO(ahora);
  const limite = fechaLocalISO(sumarDias(ahora, 7));

  for (const actividad of store) {
    porEstado[actividad.estado] += 1;
    porPrioridad[actividad.prioridad] += 1;
  }

  const activas = store.filter((actividad) => actividad.estado !== 'completada');
  const vencenEn7Dias = activas.filter(
    (actividad) => actividad.fechaLimite >= hoy && actividad.fechaLimite <= limite,
  ).length;
  const proximas = [...activas]
    .sort((a, b) => compararActividades(a, b, 'fechaLimite:asc'))
    .slice(0, 4);

  return {
    total: store.length,
    porEstado,
    porPrioridad,
    porcentajeCompletadas: store.length === 0 ? 0 : Math.round((porEstado.completada / store.length) * 100),
    vencenEn7Dias,
    proximas,
  };
}

function cargarOpenApi(): { raw: string; parsed: JsonObject } {
  const ruta = path.resolve(process.cwd(), 'docs', 'openapi.yaml');
  const raw = readFileSync(ruta, 'utf8');
  return { raw, parsed: YAML.parse(raw) as JsonObject };
}

/**
 * Crea la aplicación Express del API mock. Es una función pura (sin escuchar
 * puertos) para poder instanciarla en pruebas con distintas opciones.
 */
export function createMockApp(opciones: MockAppOptions = {}): Express {
  const store: Actividad[] = (opciones.seed ?? seedActividades).map((actividad) => ({ ...actividad }));
  const latencyMs = opciones.latencyMs ?? ESPERA_PREDETERMINADA_MS;
  const enableFaults = opciones.enableFaults ?? true;
  const faultTimeoutMs = opciones.faultTimeoutMs ?? TIMEOUT_FALLA_PREDETERMINADO_MS;
  const openApi = cargarOpenApi();

  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    const entrante = req.header('x-request-id');
    const requestId =
      entrante && /^[A-Za-z0-9_.-]{1,64}$/.test(entrante) ? entrante : generarRequestId();
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(
    cors({
      exposedHeaders: ['X-Request-Id', 'Retry-After', 'Location'],
      allowedHeaders: ['Content-Type', 'X-Request-Id', 'X-Mock-Scenario'],
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  // Documentación interactiva (Swagger UI) y contrato OpenAPI en YAML.
  app.get('/api/openapi.yaml', (_req, res) => {
    res.type('application/yaml').send(openApi.raw);
  });
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApi.parsed, {
      customSiteTitle: 'API Mente · OpenAPI',
      customCss: '.swagger-ui .topbar { display: none; } .swagger-ui .info { margin: 28px 0; }',
      swaggerOptions: { displayRequestDuration: true },
    }),
  );

  app.get('/api/salud', (_req, res) => {
    const body: SaludRespuesta = {
      data: {
        status: 'ok',
        servicio: 'mente-api-mock',
        version: VERSION_API,
        entorno: 'mock',
        timestamp: new Date().toISOString(),
      },
    };
    res.json(body);
  });

  // Inyección controlada de fallas para el laboratorio y las pruebas de contrato.
  app.use('/api', async (req: Request, res: Response, next: NextFunction) => {
    const escenarioRaw = (req.header('x-mock-scenario') ?? '').trim().toLowerCase();
    const escenario = enableFaults && escenarioRaw && escenarioRaw !== 'normal' ? escenarioRaw : '';

    if (latencyMs > 0) await esperar(latencyMs);

    if (!escenario) {
      next();
      return;
    }

    if (escenario === 'timeout') {
      await esperar(faultTimeoutMs);
      if (!res.writableEnded) {
        enviarError(res, FALLOS_MOCK['error-504']);
      }
      return;
    }

    if (escenario === 'empty' && req.method === 'GET' && req.path === '/actividades') {
      const pageSizeRaw = Number(req.query.pageSize);
      const pageSize =
        Number.isInteger(pageSizeRaw) && pageSizeRaw >= 1 && pageSizeRaw <= 50 ? pageSizeRaw : 6;
      const body: ListaActividadesRespuesta = {
        data: [],
        meta: { page: 1, pageSize, total: 0, totalPages: 0 },
      };
      res.json(body);
      return;
    }

    if (escenario === 'invalid-json') {
      res
        .status(200)
        .type('application/json')
        .send('{"data":[{"id":"act-001","titulo":"Respuesta corrupta"');
      return;
    }

    const fallo = FALLOS_MOCK[escenario];
    if (fallo) {
      enviarError(res, fallo);
      return;
    }

    next();
  });

  app.get('/api/resumen', (_req, res) => {
    const body: ResumenRespuesta = { data: calcularResumen(store) };
    res.json(body);
  });

  app.get('/api/actividades', (req, res) => {
    const consulta = parsearQueryLista(req.query as Record<string, unknown>);
    if (!consulta.ok) {
      enviarError(res, {
        status: 400,
        code: 'PARAMETROS_INVALIDOS',
        message: 'Algunos parámetros de consulta no son válidos.',
        details: consulta.errors,
      });
      return;
    }

    const { q, estado, prioridad, page, pageSize, sort } = consulta.data;
    const termino = q.toLocaleLowerCase('es');

    const filtradas = store
      .filter((actividad) => {
        if (estado && actividad.estado !== estado) return false;
        if (prioridad && actividad.prioridad !== prioridad) return false;
        if (!termino) return true;
        return [actividad.titulo, actividad.descripcion, actividad.proyecto].some((texto) =>
          texto.toLocaleLowerCase('es').includes(termino),
        );
      })
      .sort((a, b) => compararActividades(a, b, sort));

    const total = filtradas.length;
    const totalPages = Math.ceil(total / pageSize);
    const paginaEfectiva = total === 0 ? 1 : Math.min(page, totalPages);
    const data = filtradas.slice((paginaEfectiva - 1) * pageSize, paginaEfectiva * pageSize);

    const body: ListaActividadesRespuesta = {
      data,
      meta: { page: paginaEfectiva, pageSize, total, totalPages },
    };
    res.json(body);
  });

  app.get('/api/actividades/:id', (req, res) => {
    const { id } = req.params;
    if (!esIdActividadValido(id)) {
      enviarError(res, {
        status: 400,
        code: 'ID_INVALIDO',
        message: 'El identificador debe tener el formato act-000.',
        details: [{ field: 'id', message: 'Formato esperado: act-000.' }],
      });
      return;
    }

    const actividad = store.find((item) => item.id === id);
    if (!actividad) {
      enviarError(res, {
        status: 404,
        code: 'ACTIVIDAD_NO_ENCONTRADA',
        message: `No existe una actividad con el identificador ${id}.`,
      });
      return;
    }

    const body: ActividadRespuesta = { data: actividad };
    res.json(body);
  });

  app.post('/api/actividades', (req, res) => {
    const validacion = validarActividadInput(req.body, { usarValoresPorDefecto: true });
    if (!validacion.ok) {
      enviarError(res, {
        status: 422,
        code: 'VALIDACION_FALLIDA',
        message: 'Los datos de la actividad no son válidos.',
        details: validacion.errors,
      });
      return;
    }

    const datos = validacion.data;
    const duplicada = store.some(
      (actividad) =>
        normalizarTexto(actividad.titulo) === normalizarTexto(datos.titulo) &&
        normalizarTexto(actividad.proyecto) === normalizarTexto(datos.proyecto),
    );
    if (duplicada) {
      enviarError(res, {
        status: 409,
        code: 'ACTIVIDAD_DUPLICADA',
        message: 'Ya existe una actividad con ese título en el proyecto.',
        details: [{ field: 'titulo', message: 'Usa un título distinto dentro de este proyecto.' }],
      });
      return;
    }

    const maximo = store.reduce((mayor, actividad) => {
      const numero = Number(actividad.id.replace('act-', ''));
      return Number.isFinite(numero) && numero > mayor ? numero : mayor;
    }, 0);
    const ahora = new Date().toISOString();
    const nueva: Actividad = {
      id: `act-${String(maximo + 1).padStart(3, '0')}`,
      ...datos,
      creadaEn: ahora,
      actualizadaEn: ahora,
    };
    store.push(nueva);

    const body: ActividadRespuesta = { data: nueva };
    res.status(201).location(`/api/actividades/${nueva.id}`).json(body);
  });

  app.put('/api/actividades/:id', (req, res) => {
    const { id } = req.params;
    const indice = store.findIndex((actividad) => actividad.id === id);

    if (!esIdActividadValido(id)) {
      enviarError(res, {
        status: 400,
        code: 'ID_INVALIDO',
        message: 'El identificador debe tener el formato act-000.',
        details: [{ field: 'id', message: 'Formato esperado: act-000.' }],
      });
      return;
    }
    if (indice === -1) {
      enviarError(res, {
        status: 404,
        code: 'ACTIVIDAD_NO_ENCONTRADA',
        message: `No existe una actividad con el identificador ${id}.`,
      });
      return;
    }

    const validacion = validarActividadInput(req.body);
    if (!validacion.ok) {
      enviarError(res, {
        status: 422,
        code: 'VALIDACION_FALLIDA',
        message: 'Los datos de la actividad no son válidos.',
        details: validacion.errors,
      });
      return;
    }

    const datos = validacion.data;
    const duplicada = store.some(
      (actividad) =>
        actividad.id !== id &&
        normalizarTexto(actividad.titulo) === normalizarTexto(datos.titulo) &&
        normalizarTexto(actividad.proyecto) === normalizarTexto(datos.proyecto),
    );
    if (duplicada) {
      enviarError(res, {
        status: 409,
        code: 'ACTIVIDAD_DUPLICADA',
        message: 'Ya existe una actividad con ese título en el proyecto.',
        details: [{ field: 'titulo', message: 'Usa un título distinto dentro de este proyecto.' }],
      });
      return;
    }

    const actual = store[indice]!;
    const actualizada: Actividad = {
      ...actual,
      ...datos,
      actualizadaEn: new Date().toISOString(),
    };
    store[indice] = actualizada;

    const body: ActividadRespuesta = { data: actualizada };
    res.json(body);
  });

  app.patch('/api/actividades/:id/estado', (req, res) => {
    const { id } = req.params;
    const indice = store.findIndex((actividad) => actividad.id === id);

    if (!esIdActividadValido(id)) {
      enviarError(res, {
        status: 400,
        code: 'ID_INVALIDO',
        message: 'El identificador debe tener el formato act-000.',
        details: [{ field: 'id', message: 'Formato esperado: act-000.' }],
      });
      return;
    }
    if (indice === -1) {
      enviarError(res, {
        status: 404,
        code: 'ACTIVIDAD_NO_ENCONTRADA',
        message: `No existe una actividad con el identificador ${id}.`,
      });
      return;
    }

    const validacion = validarCambioEstado(req.body);
    if (!validacion.ok) {
      enviarError(res, {
        status: 422,
        code: 'VALIDACION_FALLIDA',
        message: 'El estado enviado no es válido.',
        details: validacion.errors,
      });
      return;
    }

    const actual = store[indice]!;
    const actualizada: Actividad = {
      ...actual,
      estado: validacion.data.estado,
      actualizadaEn: new Date().toISOString(),
    };
    store[indice] = actualizada;

    const body: ActividadRespuesta = { data: actualizada };
    res.json(body);
  });

  app.delete('/api/actividades/:id', (req, res) => {
    const { id } = req.params;
    if (!esIdActividadValido(id)) {
      enviarError(res, {
        status: 400,
        code: 'ID_INVALIDO',
        message: 'El identificador debe tener el formato act-000.',
        details: [{ field: 'id', message: 'Formato esperado: act-000.' }],
      });
      return;
    }

    const indice = store.findIndex((actividad) => actividad.id === id);
    if (indice === -1) {
      enviarError(res, {
        status: 404,
        code: 'ACTIVIDAD_NO_ENCONTRADA',
        message: `No existe una actividad con el identificador ${id}.`,
      });
      return;
    }

    store.splice(indice, 1);
    res.status(204).send();
  });

  // Cualquier otra ruta bajo /api es un 404 con el formato de error documentado.
  app.use('/api', (req, res) => {
    enviarError(res, {
      status: 404,
      code: 'RUTA_NO_ENCONTRADA',
      message: `No existe la ruta ${req.method} ${req.originalUrl}.`,
    });
  });

  if (opciones.serveStatic) {
    const staticDir = opciones.staticDir ?? path.resolve(process.cwd(), 'dist');
    if (existsSync(staticDir)) {
      app.use(express.static(staticDir));
      app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api')) {
          res.sendFile(path.join(staticDir, 'index.html'));
          return;
        }
        next();
      });
    }
  }

  app.use((req, res) => {
    res.status(404).type('text/plain').send(`No encontrado: ${req.method} ${req.path}`);
  });

  // Manejador centralizado de errores (JSON inválido, cuerpo demasiado grande, fallas inesperadas).
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    const tipo =
      err && typeof err === 'object' && 'type' in err
        ? (err as { type?: unknown }).type
        : undefined;

    if (tipo === 'entity.parse.failed') {
      enviarError(res, {
        status: 400,
        code: 'JSON_INVALIDO',
        message: 'El cuerpo de la solicitud no es un JSON válido.',
      });
      return;
    }

    if (tipo === 'entity.too.large') {
      enviarError(res, {
        status: 413,
        code: 'CUERPO_DEMASIADO_GRANDE',
        message: 'El cuerpo de la solicitud supera el límite de 100 KB.',
      });
      return;
    }

    console.error('[mente-api] Error no controlado:', err);
    enviarError(res, {
      status: 500,
      code: 'ERROR_INTERNO',
      message: 'Ocurrió un error inesperado en el servidor.',
    });
  });

  return app;
}
