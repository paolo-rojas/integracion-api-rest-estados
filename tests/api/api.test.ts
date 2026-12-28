import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createMockApp } from '../../server/app.ts';
import { seedActividades } from '../../server/data/seed.ts';
import type { Actividad, ListaActividadesRespuesta, ResumenRespuesta } from '../../shared/types.ts';

let app = createMockApp({ latencyMs: 0, faultTimeoutMs: 40 });
const api = () => request(app);

beforeEach(() => {
  app = createMockApp({ latencyMs: 0, faultTimeoutMs: 40 });
});

const nuevaActividad = {
  titulo: 'Actividad de prueba de integración',
  descripcion: 'Descripción válida con más de diez caracteres para el contrato.',
  proyecto: 'Programa Formativo Mente 2026',
  estado: 'pendiente',
  prioridad: 'alta',
  fechaLimite: '2027-02-01',
};

describe('API mock · salud, documentación y contrato', () => {
  it('GET /api/salud responde 200 con metadatos y requestId', async () => {
    const respuesta = await api().get('/api/salud').set('X-Request-Id', 'req_salud_001');

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['x-request-id']).toBe('req_salud_001');
    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body.data).toMatchObject({
      status: 'ok',
      servicio: 'mente-api-mock',
      version: '1.0.0',
      entorno: 'mock',
    });
    expect(new Date(respuesta.body.data.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('genera un requestId propio cuando el cliente no lo envía', async () => {
    const respuesta = await api().get('/api/resumen');
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['x-request-id']).toMatch(/^req_[a-f0-9]{16}$/);
  });

  it('sirve el contrato OpenAPI en YAML y la documentación Swagger UI', async () => {
    const yaml = await api().get('/api/openapi.yaml');
    expect(yaml.status).toBe(200);
    expect(yaml.headers['content-type']).toContain('application/yaml');
    expect(yaml.text).toContain('openapi: 3.0.3');
    expect(yaml.text).toContain('/actividades/{id}/estado');
    expect(yaml.text).toContain('url: /api');

    const docs = await api().get('/api/docs/');
    expect(docs.status).toBe(200);
    expect(docs.text).toContain('API Mente · OpenAPI');
    expect(docs.text).toContain('swagger-ui');
  });

  it('las fallas simuladas no afectan /api/salud, /api/docs ni /api/openapi.yaml', async () => {
    for (const ruta of ['/api/salud', '/api/openapi.yaml']) {
      const respuesta = await api().get(ruta).set('X-Mock-Scenario', 'error-500');
      expect(respuesta.status).toBe(200);
    }
    const docs = await api().get('/api/docs/').set('X-Mock-Scenario', 'error-503');
    expect(docs.status).toBe(200);
  });

  it('devuelve 404 JSON documentado para rutas /api inexistentes', async () => {
    const respuesta = await api().get('/api/no-existe');
    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'RUTA_NO_ENCONTRADA',
      requestId: respuesta.headers['x-request-id'],
    });
    expect(respuesta.body.error.message).toContain('GET /api/no-existe');
  });
});

describe('API mock · GET /api/actividades', () => {
  it('lista con paginación por defecto y orden por fecha límite ascendente', async () => {
    const respuesta = await api().get('/api/actividades');
    const body = respuesta.body as ListaActividadesRespuesta;

    expect(respuesta.status).toBe(200);
    expect(body.data).toHaveLength(6);
    expect(body.meta).toEqual({ page: 1, pageSize: 6, total: 14, totalPages: 3 });

    const fechas = body.data.map((actividad) => actividad.fechaLimite);
    expect(fechas).toEqual([...fechas].sort());
    expect(body.data[0]).toMatchObject({ id: 'act-010', estado: 'completada', fechaLimite: '2026-12-24' });
    expect(body.data[1]).toMatchObject({ id: 'act-002', estado: 'completada', fechaLimite: '2026-12-26' });
  });

  it('filtra por texto, estado y prioridad, y ordena por título descendente', async () => {
    const respuesta = await api()
      .get('/api/actividades')
      .query({ q: 'portal', estado: 'en_progreso', prioridad: 'alta', sort: 'titulo:desc' });
    const body = respuesta.body as ListaActividadesRespuesta;

    expect(respuesta.status).toBe(200);
    expect(body.meta.total).toBeGreaterThan(0);
    for (const actividad of body.data) {
      expect(actividad.proyecto.toLowerCase()).toContain('portal');
      expect(actividad.estado).toBe('en_progreso');
      expect(actividad.prioridad).toBe('alta');
    }
    const titulos = body.data.map((actividad) => actividad.titulo);
    expect(titulos).toEqual([...titulos].sort((a, b) => b.localeCompare(a, 'es')));
  });

  it('ajusta la página solicitada a la última disponible cuando se excede', async () => {
    const respuesta = await api().get('/api/actividades').query({ page: 99, pageSize: 5 });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.meta).toEqual({ page: 3, pageSize: 5, total: 14, totalPages: 3 });
    expect(respuesta.body.data).toHaveLength(4);
  });

  it('devuelve una colección vacía coherente cuando no hay coincidencias', async () => {
    const respuesta = await api().get('/api/actividades').query({ q: 'xyz-no-existe-123' });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      data: [],
      meta: { page: 1, pageSize: 6, total: 0, totalPages: 0 },
    });
  });

  it('responde 400 con details por cada parámetro inválido', async () => {
    const respuesta = await api()
      .get('/api/actividades')
      .query({ estado: 'archivada', prioridad: 'urgente', page: '0', pageSize: '999', sort: 'random' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('PARAMETROS_INVALIDOS');
    expect(respuesta.body.error.details.map((detalle: { field: string }) => detalle.field)).toEqual([
      'estado',
      'prioridad',
      'page',
      'pageSize',
      'sort',
    ]);
  });
});

describe('API mock · detalle, creación, edición, estado y borrado', () => {
  it('GET /api/actividades/:id devuelve la actividad, 400 si el id es inválido y 404 si no existe', async () => {
    const encontrada = await api().get('/api/actividades/act-001');
    expect(encontrada.status).toBe(200);
    expect(encontrada.body.data.id).toBe('act-001');

    const invalido = await api().get('/api/actividades/123');
    expect(invalido.status).toBe(400);
    expect(invalido.body.error.code).toBe('ID_INVALIDO');

    const ausente = await api().get('/api/actividades/act-999');
    expect(ausente.status).toBe(404);
    expect(ausente.body.error.code).toBe('ACTIVIDAD_NO_ENCONTRADA');
  });

  it('POST /api/actividades crea (201 + Location) y aplica valores por defecto', async () => {
    const respuesta = await api().post('/api/actividades').send({
      titulo: 'Solo título y descripción válidos',
      descripcion: 'El resto de campos usa los valores por defecto del contrato.',
      proyecto: 'Proyecto Nuevo',
      fechaLimite: '2027-03-01',
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.headers.location).toBe('/api/actividades/act-015');
    expect(respuesta.body.data).toMatchObject({
      id: 'act-015',
      estado: 'pendiente',
      prioridad: 'media',
    });

    const lista = await api().get('/api/actividades').query({ q: 'Solo título', pageSize: 50 });
    expect(lista.body.meta.total).toBe(1);
  });

  it('POST /api/actividades devuelve 422 con todos los campos inválidos', async () => {
    const respuesta = await api().post('/api/actividades').send({
      titulo: 'abc',
      descripcion: 'corta',
      proyecto: '',
      estado: 'otro',
      prioridad: 'maxima',
      fechaLimite: '2026-02-31',
    });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('VALIDACION_FALLIDA');
    expect(respuesta.body.error.details.map((detalle: { field: string }) => detalle.field)).toEqual([
      'titulo',
      'descripcion',
      'proyecto',
      'estado',
      'prioridad',
      'fechaLimite',
    ]);
  });

  it('POST /api/actividades rechaza títulos duplicados en el mismo proyecto con 409', async () => {
    const respuesta = await api().post('/api/actividades').send({
      ...nuevaActividad,
      titulo: '  integrar autenticación con el api del portal  ',
      proyecto: 'Portal del Estudiante',
    });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.code).toBe('ACTIVIDAD_DUPLICADA');
    expect(respuesta.body.error.details[0].field).toBe('titulo');
  });

  it('PUT /api/actividades/:id actualiza, valida 422, detecta 409 y responde 404', async () => {
    const actualizada = await api()
      .put('/api/actividades/act-006')
      .send({ ...nuevaActividad, titulo: 'Título actualizado de la actividad', estado: 'en_progreso', prioridad: 'baja' });

    expect(actualizada.status).toBe(200);
    expect(actualizada.body.data).toMatchObject({
      id: 'act-006',
      titulo: 'Título actualizado de la actividad',
      estado: 'en_progreso',
      prioridad: 'baja',
      creadaEn: '2026-12-19T10:00:00.000Z',
    });
    expect(actualizada.body.data.actualizadaEn).not.toBe('2026-12-19T10:00:00.000Z');

    const incompleta = await api().put('/api/actividades/act-006').send({ titulo: 'abc' });
    expect(incompleta.status).toBe(422);
    expect(incompleta.body.error.code).toBe('VALIDACION_FALLIDA');

    const duplicada = await api().put('/api/actividades/act-006').send({
      ...nuevaActividad,
      titulo: 'Configurar pruebas de integración con Vitest',
      proyecto: 'Portal del Estudiante',
    });
    expect(duplicada.status).toBe(409);

    const ausente = await api().put('/api/actividades/act-999').send(nuevaActividad);
    expect(ausente.status).toBe(404);
  });

  it('PATCH /api/actividades/:id/estado cambia solo el estado y valida la entrada', async () => {
    const respuesta = await api()
      .patch('/api/actividades/act-005/estado')
      .send({ estado: 'en_progreso' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.estado).toBe('en_progreso');
    expect(respuesta.body.data.titulo).toBe('Validar formulario de inscripción en móvil');

    const invalido = await api().patch('/api/actividades/act-005/estado').send({ estado: 'volando' });
    expect(invalido.status).toBe(422);
    expect(invalido.body.error.details[0]).toMatchObject({ field: 'estado' });

    const ausente = await api().patch('/api/actividades/act-999/estado').send({ estado: 'completada' });
    expect(ausente.status).toBe(404);
  });

  it('DELETE /api/actividades/:id responde 204 sin cuerpo y luego 404', async () => {
    const eliminada = await api().delete('/api/actividades/act-014');
    expect(eliminada.status).toBe(204);
    expect(eliminada.text).toBe('');

    const repetida = await api().delete('/api/actividades/act-014');
    expect(repetida.status).toBe(404);
    expect(repetida.body.error.code).toBe('ACTIVIDAD_NO_ENCONTRADA');
  });

  it('el resumen refleja creación, cambio de estado y eliminación', async () => {
    const inicial = (await api().get('/api/resumen')).body as ResumenRespuesta;
    expect(inicial.data.total).toBe(14);
    expect(inicial.data.porEstado).toEqual({ pendiente: 7, en_progreso: 4, completada: 3 });
    expect(inicial.data.porcentajeCompletadas).toBe(21);
    expect(inicial.data.proximas).toHaveLength(4);
    expect(inicial.data.proximas.every((actividad) => actividad.estado !== 'completada')).toBe(true);

    const creada = await api().post('/api/actividades').send(nuevaActividad);
    const trasCrear = (await api().get('/api/resumen')).body as ResumenRespuesta;
    expect(trasCrear.data.total).toBe(15);
    expect(trasCrear.data.porEstado.pendiente).toBe(8);
    expect(trasCrear.data.proximas.some((actividad) => actividad.id === creada.body.data.id)).toBe(false);

    await api().patch(`/api/actividades/${creada.body.data.id}/estado`).send({ estado: 'completada' });
    const trasCompletar = (await api().get('/api/resumen')).body as ResumenRespuesta;
    expect(trasCompletar.data.porEstado).toMatchObject({ pendiente: 7, completada: 4 });

    await api().delete(`/api/actividades/${creada.body.data.id}`);
    const trasEliminar = (await api().get('/api/resumen')).body as ResumenRespuesta;
    expect(trasEliminar.data).toEqual(inicial.data);
  });
});

describe('API mock · manejo de cuerpos inválidos', () => {
  it('responde 400 JSON_INVALIDO cuando el cuerpo no es JSON válido', async () => {
    const respuesta = await api()
      .post('/api/actividades')
      .set('Content-Type', 'application/json')
      .send('{"titulo": "sin cerrar"');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('JSON_INVALIDO');
  });

  it('rechaza cuerpos mayores a 100 KB con 413', async () => {
    const respuesta = await api()
      .post('/api/actividades')
      .send({ ...nuevaActividad, descripcion: 'x'.repeat(120_000) });

    expect(respuesta.status).toBe(413);
    expect(respuesta.body.error.code).toBe('CUERPO_DEMASIADO_GRANDE');
  });
});

describe('API mock · inyección de fallas con X-Mock-Scenario', () => {
  const casos: Array<{ escenario: string; status: number; code: string; retryAfter?: string }> = [
    { escenario: 'error-400', status: 400, code: 'SOLICITUD_INVALIDA' },
    { escenario: 'error-401', status: 401, code: 'NO_AUTORIZADO' },
    { escenario: 'error-403', status: 403, code: 'PROHIBIDO' },
    { escenario: 'error-404', status: 404, code: 'RECURSO_NO_ENCONTRADO' },
    { escenario: 'error-409', status: 409, code: 'CONFLICTO' },
    { escenario: 'error-422', status: 422, code: 'VALIDACION_FALLIDA' },
    { escenario: 'error-429', status: 429, code: 'DEMASIADAS_SOLICITUDES', retryAfter: '2' },
    { escenario: 'error-500', status: 500, code: 'ERROR_INTERNO' },
    { escenario: 'error-503', status: 503, code: 'SERVICIO_NO_DISPONIBLE', retryAfter: '2' },
    { escenario: 'error-504', status: 504, code: 'TIEMPO_AGOTADO' },
  ];

  it.each(casos)('$escenario responde $status $code', async ({ escenario, status, code, retryAfter }) => {
    const respuesta = await api().get('/api/actividades').set('X-Mock-Scenario', escenario);

    expect(respuesta.status).toBe(status);
    expect(respuesta.body.error.code).toBe(code);
    expect(respuesta.body.error.requestId).toBe(respuesta.headers['x-request-id']);
    expect(typeof respuesta.body.error.timestamp).toBe('string');
    if (retryAfter) expect(respuesta.headers['retry-after']).toBe(retryAfter);
  });

  it('error-422 incluye details asociados al campo titulo', async () => {
    const respuesta = await api().get('/api/actividades').set('X-Mock-Scenario', 'error-422');
    expect(respuesta.body.error.details).toEqual([
      { field: 'titulo', message: 'El título ya está reservado por el servidor.' },
    ]);
  });

  it('empty devuelve una lista vacía solo en GET /api/actividades', async () => {
    const lista = await api().get('/api/actividades').set('X-Mock-Scenario', 'empty');
    expect(lista.status).toBe(200);
    expect(lista.body).toEqual({
      data: [],
      meta: { page: 1, pageSize: 6, total: 0, totalPages: 0 },
    });

    const resumen = await api().get('/api/resumen').set('X-Mock-Scenario', 'empty');
    expect(resumen.status).toBe(200);
    expect(resumen.body.data.total).toBe(14);
  });

  it('invalid-json devuelve un cuerpo que no se puede interpretar', async () => {
    const respuesta = await api()
      .get('/api/actividades')
      .set('X-Mock-Scenario', 'invalid-json')
      .buffer(true)
      .parse((res, callback) => {
        let texto = '';
        res.on('data', (fragmento: Buffer | string) => {
          texto += fragmento.toString();
        });
        res.on('end', () => callback(null, texto));
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['content-type']).toContain('application/json');
    expect(typeof respuesta.body).toBe('string');
    expect(() => JSON.parse(respuesta.body as string)).toThrow();
  });

  it('timeout espera faultTimeoutMs y responde 504 si el cliente sigue conectado', async () => {
    const inicio = performance.now();
    const respuesta = await api().get('/api/actividades').set('X-Mock-Scenario', 'timeout');
    const duracion = performance.now() - inicio;

    expect(respuesta.status).toBe(504);
    expect(respuesta.body.error.code).toBe('TIEMPO_AGOTADO');
    expect(duracion).toBeGreaterThanOrEqual(30);
  });

  it('normal y los escenarios desconocidos no alteran la respuesta', async () => {
    const normal = await api().get('/api/actividades').set('X-Mock-Scenario', 'normal');
    expect(normal.status).toBe(200);
    expect(normal.body.data).toHaveLength(6);

    const desconocido = await api().get('/api/actividades').set('X-Mock-Scenario', 'escenario-inexistente');
    expect(desconocido.status).toBe(200);
    expect(desconocido.body.data).toHaveLength(6);
  });

  it('con enableFaults=false el encabezado se ignora', async () => {
    const sinFallas = createMockApp({ latencyMs: 0, enableFaults: false });
    const respuesta = await request(sinFallas).get('/api/actividades').set('X-Mock-Scenario', 'error-500');
    expect(respuesta.status).toBe(200);
    expect((respuesta.body as ListaActividadesRespuesta).data).toHaveLength(6);
  });
});

describe('API mock · reproducibilidad del seed', () => {
  it('no muta el arreglo original y cada app parte del mismo estado', async () => {
    const primera = createMockApp({ latencyMs: 0 });
    await request(primera).delete('/api/actividades/act-001');
    const segunda = createMockApp({ latencyMs: 0 });
    const respuesta = await request(segunda).get('/api/actividades/act-001');

    expect(respuesta.status).toBe(200);
    expect(seedActividades).toHaveLength(14);
    expect(seedActividades[0]).toMatchObject<Partial<Actividad>>({ id: 'act-001', estado: 'en_progreso' });
  });
});
