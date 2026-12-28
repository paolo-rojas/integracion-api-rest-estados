# API Mente · Contrato y uso

API REST **mock** del Panel de Actividades del Programa Formativo Mente 2026. Está construida con Express 5 y TypeScript, mantiene los datos en memoria y sirve el frontend compilado (`dist/`) cuando se ejecuta con `npm start`.

- **Contrato formal:** [`docs/openapi.yaml`](./openapi.yaml) (OpenAPI 3.0.3)
- **Documentación interactiva:** `http://127.0.0.1:4000/api/docs` (Swagger UI)
- **URL base en desarrollo:** `/api` (Vite hace proxy de `/api` a `http://127.0.0.1:4000`)
- **URL base con el build servido por Express:** `http://127.0.0.1:4000/api`

## Cómo levantarla

```bash
npm install
npm run dev        # API en :4000 + Vite en :5173 con recarga en caliente
# o solo la API:
npm run dev:api
# o el build de producción servido por Express:
npm run build && npm start
```

| Variable | Valor por defecto | Uso |
|---|---|---|
| `PORT` | `4000` | Puerto del servidor Express. |
| `HOST` | `127.0.0.1` | Interfaz de escucha. |
| `MOCK_LATENCY_MS` | `180` | Latencia artificial por solicitud (0 la desactiva). |
| `MOCK_FAULTS` | `true` | Si es `false`, ignora `X-Mock-Scenario`. |
| `MOCK_FAULT_TIMEOUT_MS` | `12000` | Espera del escenario `timeout` antes de responder 504. |

Los datos parten de 14 actividades del seed (`server/data/seed.ts`) y **se reinician cada vez que se reinicia el proceso**: las altas, ediciones y eliminaciones no se persisten.

## Convenciones

### Éxito

Los recursos viajan dentro de un sobre `data`. Los listados agregan `meta`:

```json
{
  "data": [
    {
      "id": "act-001",
      "titulo": "Integrar autenticación con el API del portal",
      "descripcion": "Conectar el formulario de ingreso con el endpoint de sesión…",
      "proyecto": "Portal del Estudiante",
      "estado": "en_progreso",
      "prioridad": "alta",
      "fechaLimite": "2026-12-30",
      "creadaEn": "2026-12-15T14:10:00.000Z",
      "actualizadaEn": "2026-12-27T16:45:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 6, "total": 14, "totalPages": 3 }
}
```

- `204 No Content` (eliminación) no devuelve cuerpo.
- `201 Created` (alta) devuelve `Location: /api/actividades/{id}` y el recurso creado.

### Error

Todos los errores, incluidos los de rutas inexistentes bajo `/api`, usan la misma forma:

```json
{
  "error": {
    "code": "VALIDACION_FALLIDA",
    "message": "Los datos de la actividad no son válidos.",
    "details": [
      { "field": "titulo", "message": "El título debe tener entre 5 y 80 caracteres." }
    ],
    "requestId": "req_7f3c1a9be4d24c80",
    "timestamp": "2026-12-28T18:20:15.594Z"
  }
}
```

- `details` solo aparece cuando hay errores por campo (400 de parámetros, 422, 409).
- `requestId` viaja también en el encabezado `X-Request-Id`. Si el cliente envía un `X-Request-Id` válido (`[A-Za-z0-9_.-]{1,64}`), el servidor lo reutiliza; si no, genera uno.
- `Retry-After` (segundos) acompaña a `429` y `503`.

### Encabezados

| Encabezado | Dirección | Notas |
|---|---|---|
| `Accept: application/json` | Cliente → API | Lo añade el cliente HTTP propio. |
| `Content-Type: application/json` | Cliente → API | Obligatorio en `POST`, `PUT` y `PATCH` con cuerpo. |
| `X-Request-Id` | Ambos | Correlación de solicitudes y errores. |
| `X-Mock-Scenario` | Cliente → API | Solo para simular fallas en el mock (ver matriz). |
| `Retry-After` | API → Cliente | Presente en `429` y `503`. |
| `Location` | API → Cliente | Presente en `201`. |

## Endpoints

| Método | Ruta | Éxito | Errores propios | Descripción |
|---|---|---|---|---|
| `GET` | `/api/salud` | `200` | — | Disponibilidad y versión del mock. Ignora `X-Mock-Scenario`. |
| `GET` | `/api/docs` | `200` | — | Swagger UI con el contrato. Ignora `X-Mock-Scenario`. |
| `GET` | `/api/openapi.yaml` | `200` | — | Contrato OpenAPI en YAML. Ignora `X-Mock-Scenario`. |
| `GET` | `/api/resumen` | `200` | — | Indicadores agregados del panel. |
| `GET` | `/api/actividades` | `200` | `400` | Listado con búsqueda, filtros, orden y paginación. |
| `POST` | `/api/actividades` | `201` | `400`, `409`, `422` | Crea una actividad. |
| `GET` | `/api/actividades/{id}` | `200` | `400`, `404` | Obtiene una actividad. |
| `PUT` | `/api/actividades/{id}` | `200` | `400`, `404`, `422`, `409` | Reemplaza todos los campos editables. |
| `PATCH` | `/api/actividades/{id}/estado` | `200` | `400`, `404`, `422` | Cambia únicamente el estado. |
| `DELETE` | `/api/actividades/{id}` | `204` | `400`, `404` | Elimina una actividad. |

Cualquier otra ruta bajo `/api` responde `404 RUTA_NO_ENCONTRADA` con el sobre de error. `POST`/`PUT` con JSON mal formado responden `400 JSON_INVALIDO`, y un cuerpo mayor a 100 KB responde `413 CUERPO_DEMASIADO_GRANDE`.

### `GET /api/actividades`

Parámetros de consulta (todos opcionales):

| Parámetro | Tipo | Por defecto | Reglas |
|---|---|---|---|
| `q` | texto | — | Búsqueda sin distinguir mayúsculas en `titulo`, `descripcion` y `proyecto`. |
| `estado` | enum | — | `pendiente` · `en_progreso` · `completada`. |
| `prioridad` | enum | — | `alta` · `media` · `baja`. |
| `page` | entero | `1` | `>= 1`. Si supera el total de páginas, se devuelve la última página disponible (`meta.page` refleja la página efectiva). |
| `pageSize` | entero | `6` | Entre `1` y `50`. |
| `sort` | enum | `fechaLimite:asc` | `fechaLimite:asc` · `fechaLimite:desc` · `titulo:asc` · `titulo:desc` · `creadaEn:desc`. |

Un valor inválido produce `400 PARAMETROS_INVALIDOS` con un detalle por cada parámetro incorrecto. Si no hay coincidencias, responde `200` con `data: []`, `total: 0`, `totalPages: 0` y `page: 1`.

### Cuerpos de `POST` y `PUT`

```json
{
  "titulo": "Integrar autenticación con el API del portal",
  "descripcion": "Conectar el formulario de ingreso con el endpoint de sesión y manejar 401.",
  "proyecto": "Portal del Estudiante",
  "estado": "pendiente",
  "prioridad": "alta",
  "fechaLimite": "2027-01-15"
}
```

| Campo | Regla |
|---|---|
| `titulo` | Texto de 5 a 80 caracteres (se recorta). |
| `descripcion` | Texto de 10 a 500 caracteres (se recorta). |
| `proyecto` | Texto de 3 a 60 caracteres (se recorta). |
| `estado` | `pendiente` · `en_progreso` · `completada`. En `POST` se puede omitir y toma `pendiente`. |
| `prioridad` | `alta` · `media` · `baja`. En `POST` se puede omitir y toma `media`. |
| `fechaLimite` | Fecha calendario real con formato `AAAA-MM-DD`. |

- En `POST` los campos omitidos con valor por defecto son solo `estado` y `prioridad`; el resto es obligatorio.
- En `PUT` todos los campos son obligatorios.
- Los errores de validación se acumulan y se devuelven juntos en `422 VALIDACION_FALLIDA`.
- Un título repetido dentro del mismo proyecto (comparación sin distinguir mayúsculas ni espacios extra) produce `409 ACTIVIDAD_DUPLICADA` en `POST` y en `PUT`.

### `PATCH /api/actividades/{id}/estado`

```json
{ "estado": "completada" }
```

Cualquier valor fuera de `pendiente`, `en_progreso` o `completada` produce `422 VALIDACION_FALLIDA`.

### `GET /api/resumen`

Devuelve `total`, `porEstado`, `porPrioridad`, `porcentajeCompletadas`, `vencenEn7Dias` y `proximas` (actividades no completadas ordenadas por fecha límite). Los vencimientos se calculan con la fecha local del servidor, por lo que pueden variar según el día en que se ejecute.

### `GET /api/salud`

```json
{
  "data": {
    "status": "ok",
    "servicio": "mente-api-mock",
    "version": "1.0.0",
    "entorno": "mock",
    "timestamp": "2026-12-28T18:20:15.594Z"
  }
}
```

## Inyección de fallas (`X-Mock-Scenario`)

El mock permite simular fallas sin tocar el frontend. El encabezado se evalúa en todas las rutas `/api/*` **excepto** `/api/salud`, `/api/docs` y `/api/openapi.yaml`. El escenario global del laboratorio se guarda en `sessionStorage` (`mente:mock-scenario`) y el cliente HTTP lo añade automáticamente a cada solicitud, salvo a `/salud`.

| Valor de `X-Mock-Scenario` | Respuesta | Código |
|---|---|---|
| `error-400` | `400` | `SOLICITUD_INVALIDA` |
| `error-401` | `401` | `NO_AUTORIZADO` |
| `error-403` | `403` | `PROHIBIDO` |
| `error-404` | `404` | `RECURSO_NO_ENCONTRADO` |
| `error-409` | `409` | `CONFLICTO` |
| `error-422` | `422` + `details` en `titulo` | `VALIDACION_FALLIDA` |
| `error-429` | `429` + `Retry-After: 2` | `DEMASIADAS_SOLICITUDES` |
| `error-500` | `500` | `ERROR_INTERNO` |
| `error-503` | `503` + `Retry-After: 2` | `SERVICIO_NO_DISPONIBLE` |
| `error-504` | `504` | `TIEMPO_AGOTADO` |
| `timeout` | Espera `MOCK_FAULT_TIMEOUT_MS` y luego `504` | `TIEMPO_AGOTADO` |
| `invalid-json` | `200 application/json` con JSON truncado | El cliente lo reporta como `RESPUESTA_INVALIDA` |
| `empty` | `200` con `data: []` y `meta` en cero (solo `GET /api/actividades`) | — |

Notas:

- `error-*`, `timeout` e `invalid-json` se aplican a cualquier método y ruta bajo `/api` alcanzada por el middleware; `empty` solo intercepta `GET /api/actividades` y el resto de solicitudes continúa con la lógica normal.
- Sin encabezado, o con `normal`, la solicitud sigue el flujo real.
- El cliente de la app usa un timeout de 8 s por defecto (`VITE_API_TIMEOUT_MS`). Con `MOCK_FAULT_TIMEOUT_MS=12000`, el escenario `timeout` hace que el cliente aborte primero y muestre `TIEMPO_AGOTADO` de tipo `Timeout`.
- El registro de solicitudes del laboratorio vive en memoria del navegador (`src/api/requestLog.ts`) y guarda método, ruta, escenario, estado, duración, resultado, código, mensaje y `requestId`.

## Ejemplos con `curl`

```bash
# Salud
curl -s http://127.0.0.1:4000/api/salud

# Listado filtrado y ordenado
curl -s "http://127.0.0.1:4000/api/actividades?estado=pendiente&prioridad=alta&page=1&pageSize=5&sort=titulo:asc"

# Crear (201)
curl -s -i -X POST http://127.0.0.1:4000/api/actividades \
  -H "Content-Type: application/json" \
  -d '{"titulo":"Actividad de ejemplo","descripcion":"Creada desde curl para probar el endpoint.","proyecto":"Programa Formativo Mente 2026","fechaLimite":"2027-01-15"}'

# Cambiar estado (200)
curl -s -X PATCH http://127.0.0.1:4000/api/actividades/act-015/estado \
  -H "Content-Type: application/json" \
  -d '{"estado":"completada"}'

# Eliminar (204)
curl -s -i -X DELETE http://127.0.0.1:4000/api/actividades/act-015

# Forzar un 500 en cualquier endpoint de negocio
curl -s -i http://127.0.0.1:4000/api/actividades -H "X-Mock-Scenario: error-500"
```

En PowerShell 5.1, `curl` es un alias de `Invoke-WebRequest`; usa `curl.exe` para los ejemplos anteriores.

## Códigos de error

| HTTP | `code` | Cuándo aparece |
|---|---|---|
| `400` | `PARAMETROS_INVALIDOS` | Query string inválida en el listado. |
| `400` | `ID_INVALIDO` | `id` con formato distinto de `act-000` (tres o más dígitos). |
| `400` | `JSON_INVALIDO` | Cuerpo con JSON mal formado. |
| `400` | `SOLICITUD_INVALIDA` | Falla simulada `error-400`. |
| `401` | `NO_AUTORIZADO` | Falla simulada `error-401`. |
| `403` | `PROHIBIDO` | Falla simulada `error-403`. |
| `404` | `ACTIVIDAD_NO_ENCONTRADA` | `id` válido sin actividad asociada. |
| `404` | `RUTA_NO_ENCONTRADA` | Ruta desconocida bajo `/api`. |
| `404` | `RECURSO_NO_ENCONTRADO` | Falla simulada `error-404`. |
| `409` | `ACTIVIDAD_DUPLICADA` | Título repetido en el mismo proyecto. |
| `409` | `CONFLICTO` | Falla simulada `error-409`. |
| `413` | `CUERPO_DEMASIADO_GRANDE` | Cuerpo superior a 100 KB. |
| `422` | `VALIDACION_FALLIDA` | Campos inválidos o estado no permitido. |
| `429` | `DEMASIADAS_SOLICITUDES` | Falla simulada `error-429`. |
| `500` | `ERROR_INTERNO` | Falla simulada `error-500` o error no controlado. |
| `503` | `SERVICIO_NO_DISPONIBLE` | Falla simulada `error-503`. |
| `504` | `TIEMPO_AGOTADO` | Falla simulada `error-504` o `timeout` del servidor. |

El cliente HTTP del frontend (`src/api/httpClient.ts`) normaliza además fallas que no vienen del servidor: `ERROR_DE_RED` (red), `TIEMPO_AGOTADO` (timeout del cliente), `RESPUESTA_INVALIDA` (JSON corrupto o cuerpo 2xx vacío) y `SOLICITUD_CANCELADA`. Todas llegan a la UI como un `ApiError` con `kind`, `code`, `status`, `requestId`, `details` y `retryAfterSeconds`.

## Probar el contrato

```bash
npm run test              # incluye tests/api (Supertest) y tests/api/openapi.test.ts (Swagger Parser)
npm run evidence:api      # smoke de 35 casos con fetch crudo; regenera docs/evidence/api-*
```

La evidencia generada por el smoke está en [`docs/evidence/api-summary.md`](./evidence/api-summary.md), con el log legible en [`api-requests.log`](./evidence/api-requests.log) y la versión estructurada en [`api-requests.json`](./evidence/api-requests.json).
