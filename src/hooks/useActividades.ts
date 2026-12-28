import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ActividadInput,
  ActividadRespuesta,
  CambiarEstadoInput,
  FiltrosActividades,
} from '../../shared/types.ts';
import { actividadesApi } from '../api/actividadesApi.ts';

export const clavesApi = {
  salud: ['salud'] as const,
  resumen: ['resumen'] as const,
  actividades: (filtros: FiltrosActividades) => ['actividades', filtros] as const,
  actividad: (id: string) => ['actividad', id] as const,
};

export function useSalud() {
  return useQuery({
    queryKey: clavesApi.salud,
    queryFn: ({ signal }) => actividadesApi.salud(signal),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

export function useResumen() {
  return useQuery({
    queryKey: clavesApi.resumen,
    queryFn: ({ signal }) => actividadesApi.resumen(signal),
  });
}

export function useActividades(filtros: FiltrosActividades) {
  return useQuery({
    queryKey: clavesApi.actividades(filtros),
    queryFn: ({ signal }) => actividadesApi.listar(filtros, signal),
    placeholderData: keepPreviousData,
  });
}

export function useActividad(id: string) {
  return useQuery({
    queryKey: clavesApi.actividad(id),
    queryFn: ({ signal }) => actividadesApi.obtener(id, signal),
    enabled: id.length > 0,
  });
}

function useInvalidarListados(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['actividades'] }),
      queryClient.invalidateQueries({ queryKey: ['resumen'] }),
    ]);
  };
}

export function useCrearActividad() {
  const queryClient = useQueryClient();
  const invalidarListados = useInvalidarListados();

  return useMutation({
    mutationFn: (input: ActividadInput) => actividadesApi.crear(input),
    onSuccess: async (respuesta) => {
      queryClient.setQueryData(clavesApi.actividad(respuesta.data.id), respuesta);
      await invalidarListados();
    },
  });
}

export function useActualizarActividad() {
  const queryClient = useQueryClient();
  const invalidarListados = useInvalidarListados();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ActividadInput }) =>
      actividadesApi.actualizar(id, input),
    onSuccess: async (respuesta) => {
      queryClient.setQueryData(clavesApi.actividad(respuesta.data.id), respuesta);
      await invalidarListados();
    },
  });
}

export function useCambiarEstado() {
  const queryClient = useQueryClient();
  const invalidarListados = useInvalidarListados();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CambiarEstadoInput }) =>
      actividadesApi.cambiarEstado(id, input),
    onSuccess: async (respuesta: ActividadRespuesta) => {
      queryClient.setQueryData(clavesApi.actividad(respuesta.data.id), respuesta);
      await invalidarListados();
    },
  });
}

export function useEliminarActividad() {
  const queryClient = useQueryClient();
  const invalidarListados = useInvalidarListados();

  return useMutation({
    mutationFn: (id: string) => actividadesApi.eliminar(id),
    onSuccess: async (_data, id) => {
      queryClient.removeQueries({ queryKey: clavesApi.actividad(id) });
      await invalidarListados();
    },
  });
}
