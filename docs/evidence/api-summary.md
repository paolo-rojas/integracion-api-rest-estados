# Evidencia · Solicitudes a la API mock

- **Generado:** 2026-12-28T18:20:15.594Z
- **Servidor:** API mock Express en `http://127.0.0.1:63727` (puerto efímero, datos del seed)
- **Casos ejecutados:** 35 · **Cumplen:** 35 · **Fallan:** 0
- **Script reproducible:** `npm run evidence:api` (`scripts/api-smoke.ts --write`)

| # | Caso | Solicitud | Escenario | HTTP | Resultado | Código | Tiempo | Estado |
|---:|---|---|---|---:|---|---|---:|---|
| 1 | Salud del API (ignora X-Mock-Scenario: error-500) | `GET /api/salud` | `error-500` | 200 | exito | — | 33 ms | CUMPLE |
| 2 | Contrato OpenAPI en YAML (ignora la falla simulada) | `GET /api/openapi.yaml` | `error-500` | 200 | exito | — | 5 ms | CUMPLE |
| 3 | Documentación Swagger UI (ignora la falla simulada) | `GET /api/docs/` | `error-500` | 200 | exito | — | 4 ms | CUMPLE |
| 4 | Resumen agregado del programa | `GET /api/resumen` | — | 200 | exito | — | 20 ms | CUMPLE |
| 5 | Listado paginado y ordenado por fecha límite | `GET /api/actividades?page=1&pageSize=6&sort=fechaLimite:asc` | — | 200 | exito | — | 3 ms | CUMPLE |
| 6 | Listado filtrado por texto, estado y prioridad | `GET /api/actividades?q=api&estado=pendiente&prioridad=alta&page=1&pageSize=10&sort=titulo:asc` | — | 200 | exito | — | 2 ms | CUMPLE |
| 7 | Segunda página del listado por defecto | `GET /api/actividades?page=2&pageSize=5` | — | 200 | exito | — | 2 ms | CUMPLE |
| 8 | Parámetros de consulta inválidos | `GET /api/actividades?page=0&pageSize=999&sort=invalido&estado=desconocido` | — | 400 | error-http | PARAMETROS_INVALIDOS | 2 ms | CUMPLE |
| 9 | Detalle de una actividad existente | `GET /api/actividades/act-001` | — | 200 | exito | — | 2 ms | CUMPLE |
| 10 | Identificador con formato inválido | `GET /api/actividades/123` | — | 400 | error-http | ID_INVALIDO | 2 ms | CUMPLE |
| 11 | Actividad inexistente | `GET /api/actividades/act-999` | — | 404 | error-http | ACTIVIDAD_NO_ENCONTRADA | 1 ms | CUMPLE |
| 12 | Crear actividad válida | `POST /api/actividades` | — | 201 | exito | — | 20 ms | CUMPLE |
| 13 | Crear actividad duplicada (mismo título y proyecto) | `POST /api/actividades` | — | 409 | error-http | ACTIVIDAD_DUPLICADA | 2 ms | CUMPLE |
| 14 | Crear actividad con datos inválidos | `POST /api/actividades` | — | 422 | error-http | VALIDACION_FALLIDA | 1 ms | CUMPLE |
| 15 | Cuerpo JSON mal formado | `POST /api/actividades` | — | 400 | error-http | JSON_INVALIDO | 3 ms | CUMPLE |
| 16 | Actualizar actividad (PUT completo) | `PUT /api/actividades/act-015` | — | 200 | exito | — | 2 ms | CUMPLE |
| 17 | Actualizar actividad con cuerpo vacío | `PUT /api/actividades/act-015` | — | 422 | error-http | VALIDACION_FALLIDA | 1 ms | CUMPLE |
| 18 | Cambiar solo el estado de la actividad | `PATCH /api/actividades/act-015/estado` | — | 200 | exito | — | 2 ms | CUMPLE |
| 19 | Cambiar estado con un valor no permitido | `PATCH /api/actividades/act-015/estado` | — | 422 | error-http | VALIDACION_FALLIDA | 1 ms | CUMPLE |
| 20 | Eliminar actividad (204 sin cuerpo) | `DELETE /api/actividades/act-015` | — | 204 | exito | — | 1 ms | CUMPLE |
| 21 | Consultar la actividad eliminada | `GET /api/actividades/act-015` | — | 404 | error-http | ACTIVIDAD_NO_ENCONTRADA | 1 ms | CUMPLE |
| 22 | Falla simulada error-400 → HTTP 400 | `GET /api/actividades` | `error-400` | 400 | error-http | SOLICITUD_INVALIDA | 2 ms | CUMPLE |
| 23 | Falla simulada error-401 → HTTP 401 | `GET /api/actividades` | `error-401` | 401 | error-http | NO_AUTORIZADO | 1 ms | CUMPLE |
| 24 | Falla simulada error-403 → HTTP 403 | `GET /api/actividades` | `error-403` | 403 | error-http | PROHIBIDO | 1 ms | CUMPLE |
| 25 | Falla simulada error-404 → HTTP 404 | `GET /api/actividades` | `error-404` | 404 | error-http | RECURSO_NO_ENCONTRADO | 1 ms | CUMPLE |
| 26 | Falla simulada error-409 → HTTP 409 | `GET /api/actividades` | `error-409` | 409 | error-http | CONFLICTO | 1 ms | CUMPLE |
| 27 | Falla simulada error-422 → HTTP 422 | `GET /api/actividades` | `error-422` | 422 | error-http | VALIDACION_FALLIDA | 1 ms | CUMPLE |
| 28 | Falla simulada error-429 → HTTP 429 | `GET /api/actividades` | `error-429` | 429 | error-http | DEMASIADAS_SOLICITUDES | 1 ms | CUMPLE |
| 29 | Falla simulada error-500 → HTTP 500 | `GET /api/actividades` | `error-500` | 500 | error-http | ERROR_INTERNO | 1 ms | CUMPLE |
| 30 | Falla simulada error-503 → HTTP 503 | `GET /api/actividades` | `error-503` | 503 | error-http | SERVICIO_NO_DISPONIBLE | 1 ms | CUMPLE |
| 31 | Falla simulada error-504 → HTTP 504 | `GET /api/actividades` | `error-504` | 504 | error-http | TIEMPO_AGOTADO | 1 ms | CUMPLE |
| 32 | Timeout: el cliente aborta antes de que el servidor responda | `GET /api/resumen` | `timeout` | — | timeout | TIEMPO_AGOTADO | 163 ms | CUMPLE |
| 33 | Respuesta 200 con JSON corrupto | `GET /api/actividades` | `invalid-json` | 200 | json-invalido | RESPUESTA_INVALIDA | 3 ms | CUMPLE |
| 34 | Colección vacía (data: [] y meta en cero) | `GET /api/actividades` | `empty` | 200 | exito | — | 2 ms | CUMPLE |
| 35 | Ruta /api inexistente | `GET /api/inexistente` | — | 404 | error-http | RUTA_NO_ENCONTRADA | 1 ms | CUMPLE |

> El log legible completo está en `docs/evidence/api-requests.log` y la versión estructurada en `docs/evidence/api-requests.json`.
