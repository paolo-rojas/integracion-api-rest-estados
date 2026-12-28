import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/manrope';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/jetbrains-mono';
import './styles/global.css';
import './styles/pages.css';
import { App } from './App.tsx';
import { ToastProvider } from './components/ui/Toast.tsx';
import { crearQueryClient } from './lib/queryClient.ts';

const queryClient = crearQueryClient();

const contenedor = document.getElementById('root');
if (!contenedor) throw new Error('No se encontró el elemento #root.');

createRoot(contenedor).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
