import type { Actividad } from '../../shared/types.ts';

/**
 * Datos iniciales del API mock. Las fechas son estáticas para que las pruebas
 * y la evidencia sean reproducibles; los cálculos de vencimiento se hacen
 * contra la fecha del servidor.
 */
export const seedActividades: Actividad[] = [
  {
    id: 'act-001',
    titulo: 'Integrar autenticación con el API del portal',
    descripcion:
      'Conectar el formulario de ingreso con el endpoint de sesión, guardar el token y manejar respuestas 401 sin perder el contexto.',
    proyecto: 'Portal del Estudiante',
    estado: 'en_progreso',
    prioridad: 'alta',
    fechaLimite: '2026-12-30',
    creadaEn: '2026-12-15T14:10:00.000Z',
    actualizadaEn: '2026-12-27T16:45:00.000Z',
  },
  {
    id: 'act-002',
    titulo: 'Documentar contratos de endpoints en OpenAPI',
    descripcion:
      'Registrar rutas, esquemas de respuesta, códigos de error y ejemplos para que el equipo frontend y backend trabaje con el mismo contrato.',
    proyecto: 'Programa Formativo Mente 2026',
    estado: 'completada',
    prioridad: 'alta',
    fechaLimite: '2026-12-26',
    creadaEn: '2026-12-10T09:00:00.000Z',
    actualizadaEn: '2026-12-26T18:20:00.000Z',
  },
  {
    id: 'act-003',
    titulo: 'Diseñar estados vacíos para el catálogo de cursos',
    descripcion:
      'Definir mensajes claros, ilustraciones ligeras y acciones sugeridas cuando la búsqueda no devuelve resultados.',
    proyecto: 'Programa Formativo Mente 2026',
    estado: 'en_progreso',
    prioridad: 'media',
    fechaLimite: '2027-01-03',
    creadaEn: '2026-12-16T11:30:00.000Z',
    actualizadaEn: '2026-12-27T10:15:00.000Z',
  },
  {
    id: 'act-004',
    titulo: 'Configurar pruebas de integración con Vitest',
    descripcion:
      'Levantar el servidor mock en un puerto efímero y validar respuestas exitosas, errores 4xx, 5xx y timeouts.',
    proyecto: 'Portal del Estudiante',
    estado: 'completada',
    prioridad: 'media',
    fechaLimite: '2026-12-27',
    creadaEn: '2026-12-11T15:20:00.000Z',
    actualizadaEn: '2026-12-27T21:05:00.000Z',
  },
  {
    id: 'act-005',
    titulo: 'Validar formulario de inscripción en móvil',
    descripcion:
      'Revisar que los campos obligatorios, los mensajes de error y el botón de envío funcionen en pantallas pequeñas.',
    proyecto: 'App Móvil UPN',
    estado: 'pendiente',
    prioridad: 'alta',
    fechaLimite: '2026-12-29',
    creadaEn: '2026-12-18T08:45:00.000Z',
    actualizadaEn: '2026-12-18T08:45:00.000Z',
  },
  {
    id: 'act-006',
    titulo: 'Migrar componentes de filtros a TypeScript',
    descripcion:
      'Tipar propiedades, eventos y opciones de los filtros reutilizables para reducir errores en tiempo de compilación.',
    proyecto: 'Portal del Estudiante',
    estado: 'pendiente',
    prioridad: 'media',
    fechaLimite: '2027-01-05',
    creadaEn: '2026-12-19T10:00:00.000Z',
    actualizadaEn: '2026-12-19T10:00:00.000Z',
  },
  {
    id: 'act-007',
    titulo: 'Preparar evidencia de pruebas de API',
    descripcion:
      'Reunir logs de solicitudes, resultados de la suite y capturas de los estados loading, error y vacío para adjuntarlos al entregable.',
    proyecto: 'Programa Formativo Mente 2026',
    estado: 'pendiente',
    prioridad: 'alta',
    fechaLimite: '2026-12-31',
    creadaEn: '2026-12-20T12:10:00.000Z',
    actualizadaEn: '2026-12-20T12:10:00.000Z',
  },
  {
    id: 'act-008',
    titulo: 'Revisar accesibilidad de la barra de navegación',
    descripcion:
      'Comprobar navegación por teclado, foco visible, etiquetas ARIA y contraste del menú lateral en escritorio y móvil.',
    proyecto: 'Portal del Estudiante',
    estado: 'en_progreso',
    prioridad: 'baja',
    fechaLimite: '2027-01-08',
    creadaEn: '2026-12-21T09:25:00.000Z',
    actualizadaEn: '2026-12-27T12:40:00.000Z',
  },
  {
    id: 'act-009',
    titulo: 'Optimizar consultas del resumen semanal',
    descripcion:
      'Reducir el número de solicitudes del panel inicial agrupando los indicadores en un solo endpoint.',
    proyecto: 'App Móvil UPN',
    estado: 'pendiente',
    prioridad: 'media',
    fechaLimite: '2027-01-10',
    creadaEn: '2026-12-22T16:30:00.000Z',
    actualizadaEn: '2026-12-22T16:30:00.000Z',
  },
  {
    id: 'act-010',
    titulo: 'Corregir mensajes de error 422 en formularios',
    descripcion:
      'Asociar cada detalle de validación del servidor con su campo correspondiente y conservar lo escrito por la persona usuaria.',
    proyecto: 'Portal del Estudiante',
    estado: 'completada',
    prioridad: 'alta',
    fechaLimite: '2026-12-24',
    creadaEn: '2026-12-12T13:15:00.000Z',
    actualizadaEn: '2026-12-24T17:50:00.000Z',
  },
  {
    id: 'act-011',
    titulo: 'Actualizar guía de contribución del equipo',
    descripcion:
      'Documentar convenciones de ramas, mensajes de commit y criterios de revisión para los siguientes entregables.',
    proyecto: 'Programa Formativo Mente 2026',
    estado: 'pendiente',
    prioridad: 'baja',
    fechaLimite: '2027-01-15',
    creadaEn: '2026-12-23T11:05:00.000Z',
    actualizadaEn: '2026-12-23T11:05:00.000Z',
  },
  {
    id: 'act-012',
    titulo: 'Definir política de reintentos para timeout',
    descripcion:
      'Acordar cuándo reintentar automáticamente una solicitud y cuándo pedir confirmación para evitar operaciones duplicadas.',
    proyecto: 'App Móvil UPN',
    estado: 'pendiente',
    prioridad: 'media',
    fechaLimite: '2027-01-12',
    creadaEn: '2026-12-23T17:40:00.000Z',
    actualizadaEn: '2026-12-23T17:40:00.000Z',
  },
  {
    id: 'act-013',
    titulo: 'Preparar demo del módulo de actividades',
    descripcion:
      'Grabar un recorrido de cinco minutos mostrando listado, detalle, creación, validación y recuperación ante errores.',
    proyecto: 'Programa Formativo Mente 2026',
    estado: 'en_progreso',
    prioridad: 'media',
    fechaLimite: '2027-01-07',
    creadaEn: '2026-12-24T10:20:00.000Z',
    actualizadaEn: '2026-12-28T08:10:00.000Z',
  },
  {
    id: 'act-014',
    titulo: 'Revisar logs de errores 5xx en staging',
    descripcion:
      'Identificar las solicitudes que terminaron con error interno, correlacionarlas por requestId y proponer mitigaciones.',
    proyecto: 'Portal del Estudiante',
    estado: 'pendiente',
    prioridad: 'alta',
    fechaLimite: '2026-12-28',
    creadaEn: '2026-12-26T09:30:00.000Z',
    actualizadaEn: '2026-12-26T09:30:00.000Z',
  },
];
