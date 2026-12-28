import { useSyncExternalStore } from 'react';

export const MOCK_SCENARIOS = [
  'normal',
  'error-400',
  'error-401',
  'error-403',
  'error-404',
  'error-409',
  'error-422',
  'error-429',
  'error-500',
  'error-503',
  'timeout',
  'empty',
  'invalid-json',
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export function esMockScenario(valor: unknown): valor is MockScenario {
  return typeof valor === 'string' && (MOCK_SCENARIOS as readonly string[]).includes(valor);
}

const CLAVE_SESION = 'mente:mock-scenario';

function leerEscenarioInicial(): MockScenario {
  if (typeof window === 'undefined') return 'normal';
  try {
    const guardado = window.sessionStorage.getItem(CLAVE_SESION);
    return esMockScenario(guardado) ? guardado : 'normal';
  } catch {
    return 'normal';
  }
}

let escenarioActual: MockScenario = leerEscenarioInicial();
const oyentes = new Set<() => void>();

function emitir(): void {
  for (const oyente of oyentes) oyente();
}

export function getMockScenario(): MockScenario {
  return escenarioActual;
}

export function setMockScenario(siguiente: MockScenario): void {
  const normalizado: MockScenario = esMockScenario(siguiente) ? siguiente : 'normal';
  if (normalizado === escenarioActual) return;
  escenarioActual = normalizado;
  try {
    if (normalizado === 'normal') {
      window.sessionStorage.removeItem(CLAVE_SESION);
    } else {
      window.sessionStorage.setItem(CLAVE_SESION, normalizado);
    }
  } catch {
    // sessionStorage puede estar bloqueado (modo privado); el escenario sigue en memoria.
  }
  emitir();
}

export function subscribeMockScenario(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function useMockScenario(): MockScenario {
  return useSyncExternalStore(subscribeMockScenario, getMockScenario, getMockScenario);
}
