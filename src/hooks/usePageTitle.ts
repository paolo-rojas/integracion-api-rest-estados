import { useEffect } from 'react';

/** Actualiza el título de la pestaña y lo restaura al desmontar la página. */
export function usePageTitle(titulo?: string): void {
  useEffect(() => {
    const anterior = document.title;
    document.title = titulo ? `${titulo} · Mente` : 'Mente · Panel de actividades';
    return () => {
      document.title = anterior;
    };
  }, [titulo]);
}
