import { QueryClient } from '@tanstack/react-query';

/**
 * Configuración única de React Query: sin reintentos automáticos para que los
 * errores sean visibles de inmediato y el reintento sea una acción explícita.
 */
export function crearQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 10_000,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
