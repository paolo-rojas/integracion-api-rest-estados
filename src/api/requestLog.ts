import { useSyncExternalStore } from 'react';
import type { MockScenario } from './mockScenario.ts';

export type ResultadoSolicitud = 'exito' | 'error' | 'cancelado';

export interface RegistroSolicitud {
  id: string;
  timestamp: string;
  method: string;
  /** Ruta relativa con query string, por ejemplo /actividades?page=1&pageSize=6 */
  path: string;
  scenario: MockScenario | null;
  status: number | null;
  durationMs: number;
  outcome: ResultadoSolicitud;
  code: string | null;
  message: string | null;
  requestId: string;
}

const MAXIMO_REGISTROS = 60;
let registros: RegistroSolicitud[] = [];
let secuencia = 0;
const oyentes = new Set<() => void>();

function emitir(): void {
  for (const oyente of oyentes) oyente();
}

export function agregarRegistro(entrada: Omit<RegistroSolicitud, 'id'>): RegistroSolicitud {
  secuencia += 1;
  const completa: RegistroSolicitud = { ...entrada, id: `${entrada.timestamp}-${secuencia}` };
  registros = [completa, ...registros].slice(0, MAXIMO_REGISTROS);
  emitir();
  return completa;
}

export function getRequestLog(): RegistroSolicitud[] {
  return registros;
}

export function clearRequestLog(): void {
  registros = [];
  emitir();
}

export function subscribeRequestLog(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function useRequestLog(): RegistroSolicitud[] {
  return useSyncExternalStore(subscribeRequestLog, getRequestLog, getRequestLog);
}
