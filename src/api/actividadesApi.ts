import type {
  ActividadInput,
  ActividadRespuesta,
  CambiarEstadoInput,
  FiltrosActividades,
  ListaActividadesRespuesta,
  ResumenRespuesta,
  SaludRespuesta,
} from '../../shared/types.ts';
import { request } from './httpClient.ts';

export const actividadesApi = {
  salud: (signal?: AbortSignal): Promise<SaludRespuesta> =>
    request<SaludRespuesta>('/salud', { signal, skipMockScenario: true, silent: true }),

  resumen: (signal?: AbortSignal): Promise<ResumenRespuesta> =>
    request<ResumenRespuesta>('/resumen', { signal }),

  listar: (filtros: FiltrosActividades = {}, signal?: AbortSignal): Promise<ListaActividadesRespuesta> =>
    request<ListaActividadesRespuesta>('/actividades', {
      signal,
      query: {
        q: filtros.q,
        estado: filtros.estado,
        prioridad: filtros.prioridad,
        page: filtros.page,
        pageSize: filtros.pageSize,
        sort: filtros.sort,
      },
    }),

  obtener: (id: string, signal?: AbortSignal): Promise<ActividadRespuesta> =>
    request<ActividadRespuesta>(`/actividades/${encodeURIComponent(id)}`, { signal }),

  crear: (input: ActividadInput): Promise<ActividadRespuesta> =>
    request<ActividadRespuesta>('/actividades', { method: 'POST', body: input }),

  actualizar: (id: string, input: ActividadInput): Promise<ActividadRespuesta> =>
    request<ActividadRespuesta>(`/actividades/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: input,
    }),

  cambiarEstado: (id: string, input: CambiarEstadoInput): Promise<ActividadRespuesta> =>
    request<ActividadRespuesta>(`/actividades/${encodeURIComponent(id)}/estado`, {
      method: 'PATCH',
      body: input,
    }),

  eliminar: (id: string): Promise<void> =>
    request<void>(`/actividades/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
