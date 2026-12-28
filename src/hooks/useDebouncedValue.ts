import { useEffect, useState } from 'react';

/** Devuelve el valor tras un retraso; útil para búsquedas que actualizan la URL. */
export function useDebouncedValue<T>(valor: T, retrasoMs = 350): T {
  const [valorDiferido, setValorDiferido] = useState(valor);

  useEffect(() => {
    const temporizador = setTimeout(() => setValorDiferido(valor), retrasoMs);
    return () => clearTimeout(temporizador);
  }, [valor, retrasoMs]);

  return valorDiferido;
}
