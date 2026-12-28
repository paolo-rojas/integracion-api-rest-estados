import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../src/App.tsx';
import { ToastProvider } from '../../src/components/ui/Toast.tsx';
import { crearQueryClient } from '../../src/lib/queryClient.ts';

export interface ResultadoRender extends RenderResult {
  usuario: ReturnType<typeof userEvent.setup>;
}

/** Monta la app completa con sus providers reales y un router en memoria. */
export function renderApp(ruta = '/'): ResultadoRender {
  const queryClient = crearQueryClient();
  const usuario = userEvent.setup();

  const arbol: ReactElement = (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[ruta]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );

  return { usuario, ...render(arbol) };
}
