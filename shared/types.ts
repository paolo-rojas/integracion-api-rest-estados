export const ESTADOS_ACTIVIDAD = ['pendiente', 'en_progreso', 'completada'] as const;
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number];

export const PRIORIDADES_ACTIVIDAD = ['alta', 'media', 'baja'] as const;
export type PrioridadActividad = (typeof PRIORIDADES_ACTIVIDAD)[number];

export const SORTS_ACTIVIDAD = [
  'fechaLimite:asc',
  'fechaLimite:desc',
  'titulo:asc',
  'titulo:desc',
  'creadaEn:desc',
] as const;
export type SortActividad = (typeof SORTS_ACTIVIDAD)[number];

/** Recurso principal expuesto por la API. */
export interface Actividad {
  id: string;
  titulo: string;
  descripcion: string;
  proyecto: string;
  estado: EstadoActividad;
  prioridad: PrioridadActividad;
  /** Fecha calendario en formato AAAA-MM-DD (sin zona horaria). */
  fechaLimite: string;
  creadaEn: string;
  actualizadaEn: string;
}

/** Cuerpo completo para POST /actividades y PUT /actividades/:id. */
export interface ActividadInput {
  titulo: string;
  descripcion: string;
  proyecto: string;
  estado: EstadoActividad;
  prioridad: PrioridadActividad;
  fechaLimite: string;
}

export interface CambiarEstadoInput {
  estado: EstadoActividad;
}

export interface ErrorDetalle {
  field: string;
  message: string;
}

export interface ErrorRespuesta {
  error: {
    code: string;
    message: string;
    details?: ErrorDetalle[];
    requestId: string;
    timestamp: string;
  };
}

export interface PaginacionMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ListaActividadesRespuesta {
  data: Actividad[];
  meta: PaginacionMeta;
}

export interface ActividadRespuesta {
  data: Actividad;
}

export interface Resumen {
  total: number;
  porEstado: Record<EstadoActividad, number>;
  porPrioridad: Record<PrioridadActividad, number>;
  porcentajeCompletadas: number;
  vencenEn7Dias: number;
  proximas: Actividad[];
}

export interface ResumenRespuesta {
  data: Resumen;
}

export interface Salud {
  status: 'ok';
  servicio: string;
  version: string;
  entorno: 'mock';
  timestamp: string;
}

export interface SaludRespuesta {
  data: Salud;
}

export interface FiltrosActividades {
  q?: string;
  estado?: EstadoActividad;
  prioridad?: PrioridadActividad;
  page?: number;
  pageSize?: number;
  sort?: SortActividad;
}
