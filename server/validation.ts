import {
  ESTADOS_ACTIVIDAD,
  PRIORIDADES_ACTIVIDAD,
  type ActividadInput,
  type CambiarEstadoInput,
  type ErrorDetalle,
  type EstadoActividad,
  type PrioridadActividad,
} from '../shared/types.ts';

export type ResultadoValidacion<T> =
  | { ok: true; data: T }
  | { ok: false; errors: ErrorDetalle[] };

const PATRON_ID = /^act-\d{3,}$/;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function esIdActividadValido(id: string): boolean {
  return PATRON_ID.test(id);
}

/** Comprueba formato AAAA-MM-DD y que la fecha exista en el calendario. */
export function esFechaCalendarioValida(valor: string): boolean {
  if (!PATRON_FECHA.test(valor)) return false;
  const [anio, mes, dia] = valor.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

interface OpcionesActividad {
  /** En POST se permiten omitir estado y prioridad para usar valores por defecto. */
  usarValoresPorDefecto?: boolean;
}

/**
 * Valida y normaliza el cuerpo de POST/PUT /actividades. Devuelve todos los
 * errores juntos para que el frontend pueda mostrarlos por campo (HTTP 422).
 */
export function validarActividadInput(
  body: unknown,
  opciones: OpcionesActividad = {},
): ResultadoValidacion<ActividadInput> {
  if (!esObjetoPlano(body)) {
    return {
      ok: false,
      errors: [{ field: 'body', message: 'El cuerpo de la solicitud debe ser un objeto JSON.' }],
    };
  }

  const errors: ErrorDetalle[] = [];

  const leerTexto = (campo: string): string => {
    const valor = body[campo];
    return typeof valor === 'string' ? valor.trim() : '';
  };

  const titulo = leerTexto('titulo');
  if (titulo.length < 5 || titulo.length > 80) {
    errors.push({ field: 'titulo', message: 'El título debe tener entre 5 y 80 caracteres.' });
  }

  const descripcion = leerTexto('descripcion');
  if (descripcion.length < 10 || descripcion.length > 500) {
    errors.push({
      field: 'descripcion',
      message: 'La descripción debe tener entre 10 y 500 caracteres.',
    });
  }

  const proyecto = leerTexto('proyecto');
  if (proyecto.length < 3 || proyecto.length > 60) {
    errors.push({ field: 'proyecto', message: 'El proyecto debe tener entre 3 y 60 caracteres.' });
  }

  const estadoValor = body.estado === undefined && opciones.usarValoresPorDefecto
    ? 'pendiente'
    : body.estado;
  let estado: EstadoActividad = 'pendiente';
  if (typeof estadoValor === 'string' && (ESTADOS_ACTIVIDAD as readonly string[]).includes(estadoValor)) {
    estado = estadoValor as EstadoActividad;
  } else {
    errors.push({
      field: 'estado',
      message: `El estado debe ser uno de: ${ESTADOS_ACTIVIDAD.join(', ')}.`,
    });
  }

  const prioridadValor = body.prioridad === undefined && opciones.usarValoresPorDefecto
    ? 'media'
    : body.prioridad;
  let prioridad: PrioridadActividad = 'media';
  if (
    typeof prioridadValor === 'string' &&
    (PRIORIDADES_ACTIVIDAD as readonly string[]).includes(prioridadValor)
  ) {
    prioridad = prioridadValor as PrioridadActividad;
  } else {
    errors.push({
      field: 'prioridad',
      message: `La prioridad debe ser una de: ${PRIORIDADES_ACTIVIDAD.join(', ')}.`,
    });
  }

  const fechaLimite = leerTexto('fechaLimite');
  if (!esFechaCalendarioValida(fechaLimite)) {
    errors.push({
      field: 'fechaLimite',
      message: 'Usa una fecha válida con formato AAAA-MM-DD.',
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: { titulo, descripcion, proyecto, estado, prioridad, fechaLimite },
  };
}

export function validarCambioEstado(body: unknown): ResultadoValidacion<CambiarEstadoInput> {
  if (!esObjetoPlano(body)) {
    return {
      ok: false,
      errors: [{ field: 'body', message: 'El cuerpo de la solicitud debe ser un objeto JSON.' }],
    };
  }

  const { estado } = body;
  if (typeof estado !== 'string' || !(ESTADOS_ACTIVIDAD as readonly string[]).includes(estado)) {
    return {
      ok: false,
      errors: [
        {
          field: 'estado',
          message: `El estado debe ser uno de: ${ESTADOS_ACTIVIDAD.join(', ')}.`,
        },
      ],
    };
  }

  return { ok: true, data: { estado: estado as EstadoActividad } };
}
