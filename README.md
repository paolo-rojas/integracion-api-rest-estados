# Integración API REST · Estados loading, error y empty

**Actividad 11/12 — Programa Formativo Mente 2026**  
Cierre de endpoints REST y manejo explícito de estados de carga, error y colección vacía en una aplicación **React 19 + TypeScript + Vite** con **API REST mock documentada en OpenAPI 3.0.3**.

Repositorio: `paolo-rojas/integracion-api-rest-estados`

## Resultado en una mirada

Verificación | Resultado  
---|---  
TypeScript estricto (`npm run typecheck`) | Sin errores  
Pruebas Vitest (`npm run test`) | **87/87** en 6 archivos  
Smoke de API con `fetch` crudo (`npm run evidence:api`) | **35/35** casos cumplen  
Pruebas E2E Playwright (`npm run e2e`) | **13/13** (4 funcionales + 9 de evidencia visual)  
Contrato OpenAPI 3.0.3 | Validado con Swagger Parser y probado contra la API real  
Build de producción (`npm run build`) | Correcto; Express sirve `dist/` y hace fallback de rutas SPA  
CI | GitHub Actions: typecheck + tests + build  

> Los resultados completos y las capturas están en `docs/evidence/`.

## La aplicación

**Mente · Panel de Actividades del Programa Formativo 2026** permite consultar el avance del programa, gestionar actividades académicas y provocar fallas controladas para observar cómo responde la interfaz.

Ruta | Vista | Dato que consume  
---|---|---  
`/` | Resumen del programa: indicadores, distribución por estado y próximos vencimientos | `GET /api/resumen`  
`/actividades` | Listado con búsqueda (debounce 350 ms), filtros por estado y prioridad, orden y paginación | `GET /api/actividades`  
`/actividades/nueva` | Formulario de alta con validación en cliente y errores del servidor por campo | `POST /api/actividades`  
`/actividades/:id` | Detalle, cambio rápido de estado y eliminación con confirmación | `GET`, `PATCH .../estado`, `DELETE`  
`/actividades/:id/editar` | Edición completa de la actividad | `GET`, `PUT`  
`/laboratorio` | Laboratorio de fallas: 13 escenarios, vista previa de la respuesta, registro de solicitudes y exportación JSON | Cualquier endpoint de negocio  
`/api/docs` | Swagger UI con el contrato OpenAPI | `GET /api/openapi.yaml`  
`*` | Página 404 para rutas SPA desconocidas | —  

El API expone **10 endpoints** sobre `/api`: salud, documentación, OpenAPI, resumen, listado, alta, detalle, reemplazo, cambio de estado y eliminación (las 8 operaciones de negocio están documentadas en el contrato OpenAPI). La guía completa y los ejemplos están en `docs/api.md` y `docs/openapi.yaml`.

## Estados loading / error / empty

Estado | Cómo se ve en la interfaz | Dónde se demuestra  
---|---|---  
**Loading** | Skeletons con `role="status"` y `aria-busy` en resumen, listado, detalle y formulario; estados de carga en botones y en la vista previa del laboratorio | Resumen cargando · Listado cargando  
**Error HTTP 4xx/5xx** | Panel de error con etiqueta (`HTTP 500`, `HTTP 422`…), título, mensaje del servidor, código, `requestId`, botón **Reintentar** manual y espera indicada si hay `Retry-After` | Error 500 · 422 y 409 por campo en formulario  
**Timeout** | El cliente aborta a los 8 s con `AbortController` y muestra `Timeout · TIEMPO_AGOTADO` con reintento | Timeout  
**Sin conexión / respuesta inválida** | `Sin conexión · ERROR_DE_RED` o `Respuesta inválida · RESPUESTA_INVALIDA` si el cuerpo 2xx no es JSON | Cubierto en Vitest (UI y cliente HTTP)  
**Empty** | Estado vacío inicial con llamada a la acción, estado vacío de búsqueda con **Limpiar filtros** y estado vacío del laboratorio | Colección vacía  
**Errores de formulario** | `422` y `409` se mapean a cada campo con `aria-invalid` y texto de ayuda; se conserva lo escrito y no se duplica la solicitud | Tests de UI y E2E  
**Éxito** | Toasts (`Actividad creada`, `Cambios guardados`, `Estado actualizado`, `Actividad eliminada`) y datos actualizados | Resumen · Detalle  

## Modo claro / oscuro y diseño responsive

- **Tema claro/oscuro** con botón de icono (🌙/☀️) en la barra móvil y en el sidebar de escritorio. Persiste en `localStorage` bajo la clave `mente:theme` y respeta `prefers-color-scheme` si no hay preferencia guardada.
- **Diseño responsive** con barra superior móvil (`mobile-bar`), menú lateral desplegable (`sidebar--abierta`), overlay para cerrar tocando fuera y rejillas que se adaptan a 1 o 2 columnas según el ancho.
- El botón `X` del sidebar se oculta en escritorio (`@media (min-width: 901px)`) porque el menú lateral siempre está visible.
- `vite.config.ts` incluye `server.host = true` para exponer la app en la red local (`http://192.168.x.x:5173`) y probarla desde el celular.

## Inicio rápido

Requisitos: **Node.js 22 LTS o superior** (probado con Node 26.15) y npm. Para las pruebas E2E se requiere **Google Chrome** instalado (Playwright usa `channel: 'chrome'`).

    npm install
    npm run dev

  * Aplicación local: `http://localhost:5173`
  * Red local (móvil): `http://<tu-IP-local>:5173`
  * API mock: `http://127.0.0.1:4000/api`
  * Swagger UI: `http://127.0.0.1:4000/api/docs`
  * OpenAPI YAML: `http://127.0.0.1:4000/api/openapi.yaml`

En desarrollo, Vite hace proxy de `/api` hacia el servidor Express. Para servir el build de producción desde Express:

    npm run build
    npm start          # http://127.0.0.1:4000

Variables opcionales (ver `.env.example`):

Variable | Por defecto | Descripción  
---|---|---  
`VITE_API_BASE_URL` | `/api` | URL base que usa el cliente HTTP.  
`VITE_API_TIMEOUT_MS` | `8000` | Timeout por solicitud en el cliente.  
`PORT` | `4000` | Puerto de Express.  
`MOCK_LATENCY_MS` | `180` | Latencia simulada por solicitud.  
`MOCK_FAULTS` | `true` | Activa o desactiva `X-Mock-Scenario`.  
`MOCK_FAULT_TIMEOUT_MS` | `12000` | Espera del escenario `timeout`.  

## Scripts disponibles

Comando | Qué hace  
---|---  
`npm run dev` | Levanta API mock (`tsx watch`) y Vite en paralelo.  
`npm run typecheck` | `tsc --noEmit` sobre frontend, backend, pruebas y scripts.  
`npm run test` | Vitest: API (Supertest), contrato OpenAPI, cliente HTTP, formato y UI con Testing Library.  
`npm run test:watch` | Vitest en modo vigilancia.  
`npm run test:ui` | Solo pruebas de interfaz (`tests/ui`).  
`npm run test:evidence` | Vitest con reporter verbose para adjuntar a la entrega.  
`npm run evidence:api` | Smoke de 35 casos con `fetch` crudo; regenera `docs/evidence/api-*`.  
`npm run e2e` | Playwright sobre el build de producción en el puerto 4317 (Chrome).  
`npm run e2e:evidence` | Solo la suite que captura las 12 imágenes de `docs/evidence/screenshots/`.  
`npm run build` | Typecheck + build de Vite a `dist/`.  
`npm start` | Express sirve la API y el build de `dist/`.  
`npm run verify` | Typecheck + pruebas + build. Es lo que ejecuta la CI.  

## Arquitectura

    ├─ shared/types.ts          Tipos y enums compartidos entre API y frontend
    ├─ server/
    │  ├─ app.ts                Express: middlewares, 10 endpoints, fallas y estáticos
    │  ├─ data/seed.ts          14 actividades iniciales en memoria
    │  ├─ query.ts / validation.ts  Validación de query string y cuerpos (400 / 422)
    │  ├─ http.ts               Sobre de error, requestId, Retry-After y matriz de fallas
    │  └─ index.ts              Arranque HTTP (puerto, latencia, estáticos)
    ├─ src/
    │  ├─ api/httpClient.ts     fetch + timeout + cancelación + requestId + normalización
    │  ├─ api/errors.ts         ApiError y mensajes amigables por tipo/estado
    │  ├─ api/requestLog.ts     Registro de solicitudes para el laboratorio
    │  ├─ api/mockScenario.ts   Escenario global en sessionStorage (mente:mock-scenario)
    │  ├─ hooks/useActividades.ts  Consultas y mutaciones TanStack Query
    │  ├─ hooks/useTheme.ts     Tema claro/oscuro persistente en localStorage
    │  ├─ components/ui/        Skeleton, ErrorState, EmptyState, Toast, ConfirmDialog, ThemeToggle…
    │  ├─ pages/                Resumen, Actividades, Detalle, Formulario, Laboratorio, 404
    │  └─ styles/               Sistema visual propio (Manrope, Fraunces, JetBrains Mono)
    ├─ scripts/api-smoke.ts     Generador reproducible de evidencia de API
    ├─ tests/                   API, OpenAPI, lib, UI (jsdom) y E2E (Playwright)
    ├─ docs/                    Contrato OpenAPI, guía de API y evidencia generada
    └─ .github/workflows/ci.yml Typecheck + tests + build en GitHub Actions

Flujo de una pantalla:

  1. La página usa un hook de TanStack Query (`useResumen`, `useActividades`, `useActividad`…).
  2. El hook llama a `src/api/actividadesApi.ts`, que arma la solicitud con `request<T>()` de `src/api/httpClient.ts`.
  3. `request<T>()` añade `X-Request-Id`, adjunta `X-Mock-Scenario` si hay un escenario activo (excepto en `/salud`), aplica timeout con `AbortController` y registra la solicitud en el historial del laboratorio.
  4. Cualquier fallo se normaliza a `ApiError` (`http`, `network`, `timeout`, `parse` o `canceled`).
  5. La página decide qué renderizar: skeleton (`isPending`), `ErrorState` con reintento manual (`isError`) o contenido/`EmptyState`. Las mutaciones invalidan las claves afectadas para refrescar resumen, listado y detalle.

### Decisiones técnicas

  * **Sin reintentos automáticos:** ante 5xx, 429 o timeout la UI muestra un botón **Reintentar** ; si el servidor envía `Retry-After`, el botón se habilita cuando termina la espera. Así el comportamiento es predecible y fácil de evidenciar.
  * **Cliente HTTP propio:** centraliza timeout, cancelación, correlación, parseo y normalización sin depender de una librería externa.
  * **Testing de UI contra la API real:** `tests/ui/*` levanta la app Express en un puerto efímero (`tests/helpers/testServer.ts`) en lugar de simular módulos. Se prueban códigos, contratos y tiempos reales; el escenario `timeout` usa un `faultTimeoutMs` corto para no alargar la suite.
  * **Fallas por encabezado:** `X-Mock-Scenario` permite simular 10 códigos HTTP, `timeout`, `empty` e `invalid-json` sin cambiar el código de negocio. `/salud`, `/docs` y `/openapi.yaml` quedan fuera para que el sidebar y la documentación sigan operativos.
  * **Evidencia reproducible:** el smoke de API usa `fetch` crudo (no el cliente de la app) para verificar el contrato de forma independiente; Playwright captura las pantallas en Chrome real con viewport 1440×1000 y fuentes cargadas.
  * **Contrato como fuente de verdad:** `docs/openapi.yaml` se valida con Swagger Parser y una prueba comprueba que todas las operaciones documentadas respondan 2xx y que las de error respondan 4xx/5xx.

## Pruebas

    tests/
    ├─ api/api.test.ts          37  endpoints, validaciones, CRUD, fallas, cabeceras, CORS
    ├─ api/openapi.test.ts       3  YAML válido, operaciones cubiertas y sin deriva
    ├─ lib/format.test.ts        5  Fechas, etiquetas y porcentajes
    ├─ lib/httpClient.test.ts   27  URL/query, timeout, cancelación, JSON, errores, log
    ├─ ui/estados.test.tsx      10  loading, 500, 503/429, empty, JSON inválido, timeout, red
    └─ ui/flujos.test.tsx        5  filtros/paginación/búsqueda, CRUD, 422, 409, laboratorio
    tests/e2e/
    ├─ app.spec.ts               4  navegación, CRUD en navegador, laboratorio, 404
    └─ evidencia.spec.ts         9  capturas de loading, éxito, error, empty, timeout, docs, móvil

    npm run verify          # typecheck + 87 tests + build
    npm run e2e             # 13 pruebas en Chrome; regenera las capturas de evidencia
    npm run evidence:api    # 35 casos de API; regenera los logs y el resumen

### Evidencia generada

  * `docs/evidence/api-summary.md`: tabla de los 35 casos del smoke (método, ruta, escenario, HTTP, código, duración y estado).
  * `docs/evidence/api-requests.log`: log legible solicitud por solicitud, con `requestId`, código y mensaje.
  * `docs/evidence/api-requests.json`: los mismos registros en JSON estructurado.
  * `docs/evidence/screenshots/`: 12 capturas de loading, éxito, error 500, vacío, timeout, detalle, laboratorio, Swagger UI y vista móvil.
  * `docs/evidence/verificacion.log`: salida real de `npm run verify` y `npm run e2e` en la última ejecución local.
  * `docs/evidence/README.md`: índice explicado de toda la evidencia y cómo regenerarla.

## Alcance y limitaciones

  * El API es un **mock docente** : los datos viven en memoria y se reinician al reiniciar el proceso; no hay autenticación real ni base de datos.
  * `vencenEn7Dias` y `proximas` del resumen se calculan con la fecha local del servidor, por lo que sus valores cambian con el día. Las pruebas no dependen de cifras exactas de vencimientos.
  * Las pruebas E2E usan el Chrome instalado en el sistema (`channel: 'chrome'`), no descargan un navegador propio. En CI solo se ejecuta la verificación con Vitest y el build.
  * El escenario `timeout` tarda ~9 s en E2E porque respeta el timeout real de 8 s del cliente; en Vitest y en el smoke se usan timeouts cortos.
  * El registro de solicitudes del laboratorio es una ayuda didáctica del mock y vive solo en la sesión del navegador.

## Publicación

El proyecto se publica en GitHub como `paolo-rojas/integracion-api-rest-estados` con la rama `main` y el flujo de CI en `.github/workflows/ci.yml`.
