import {
  ESTADOS_ACTIVIDAD,
  PRIORIDADES_ACTIVIDAD,
  SORTS_ACTIVIDAD,
  type ErrorDetalle,
  type EstadoActividad,
  type PrioridadActividad,
  type SortActividad,
} from '../shared/types.ts';
import type { ResultadoValidacion } from './validation.ts';

export interface ConsultaLista {
  q: string;
  estado?: EstadoActividad;
  prioridad?: PrioridadActividad;
  page: number;
  pageSize: number;
  sort: SortActividad;
}

type ValorQuery = string | string[] | Record<string, unknown> | undefined;

function unico(valor: ValorQuery): string | undefined {
  if (typeof valor === 'string') return valor;
  if (Array.isArray(valor) && typeof valor[0] === 'string') return valor[0];
  return undefined;
}

function entero(valor: string | undefined, porDefecto: number): number | null {
  if (valor === undefined || valor === '') return porDefecto;
  if (!/^\d+$/.test(valor)) return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) ? numero : null;
}

/** Valida los parámetros de GET /api/actividades. Cualquier valor inválido produce 400. */
export function parsearQueryLista(query: Record<string, unknown>): ResultadoValidacion<ConsultaLista> {
  const errors: ErrorDetalle[] = [];

  const q = (unico(query.q as ValorQuery) ?? '').trim();

  const estadoRaw = unico(query.estado as ValorQuery);
  let estado: EstadoActividad | undefined;
  if (estadoRaw !== undefined && estadoRaw !== '') {
    if ((ESTADOS_ACTIVIDAD as readonly string[]).includes(estadoRaw)) {
      estado = estadoRaw as EstadoActividad;
    } else {
      errors.push({
        field: 'estado',
        message: `El estado debe ser uno de: ${ESTADOS_ACTIVIDAD.join(', ')}.`,
      });
    }
  }

  const prioridadRaw = unico(query.prioridad as ValorQuery);
  let prioridad: PrioridadActividad | undefined;
  if (prioridadRaw !== undefined && prioridadRaw !== '') {
    if ((PRIORIDADES_ACTIVIDAD as readonly string[]).includes(prioridadRaw)) {
      prioridad = prioridadRaw as PrioridadActividad;
    } else {
      errors.push({
        field: 'prioridad',
        message: `La prioridad debe ser una de: ${PRIORIDADES_ACTIVIDAD.join(', ')}.`,
      });
    }
  }

  const page = entero(unico(query.page as ValorQuery), 1);
  if (page === null || page < 1) {
    errors.push({ field: 'page', message: 'page debe ser un entero mayor o igual a 1.' });
  }

  const pageSize = entero(unico(query.pageSize as ValorQuery), 6);
  if (pageSize === null || pageSize < 1 || pageSize > 50) {
    errors.push({ field: 'pageSize', message: 'pageSize debe ser un entero entre 1 y 50.' });
  }

  const sortRaw = unico(query.sort as ValorQuery);
  let sort: SortActividad = 'fechaLimite:asc';
  if (sortRaw !== undefined && sortRaw !== '') {
    if ((SORTS_ACTIVIDAD as readonly string[]).includes(sortRaw)) {
      sort = sortRaw as SortActividad;
    } else {
      errors.push({
        field: 'sort',
        message: `sort debe ser uno de: ${SORTS_ACTIVIDAD.join(', ')}.`,
      });
    }
  }

  if (errors.length > 0 || page === null || pageSize === null) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      q,
      ...(estado ? { estado } : {}),
      ...(prioridad ? { prioridad } : {}),
      page,
      pageSize,
      sort,
    },
  };
}
