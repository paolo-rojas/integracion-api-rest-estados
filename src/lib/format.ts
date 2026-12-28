import type { EstadoActividad, PrioridadActividad, SortActividad } from '../../shared/types.ts';

export const ETIQUETAS_ESTADO: Record<EstadoActividad, string> = {
  pendiente: 'Pendiente',
  en_progreso: 'En progreso',
  completada: 'Completada',
};

export const ETIQUETAS_PRIORIDAD: Record<PrioridadActividad, string> = {
  alta: 'Prioridad alta',
  media: 'Prioridad media',
  baja: 'Prioridad baja',
};

export const ETIQUETAS_PRIORIDAD_CORTA: Record<PrioridadActividad, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

export const ETIQUETAS_SORT: Record<SortActividad, string> = {
  'fechaLimite:asc': 'Vence primero',
  'fechaLimite:desc': 'Vence último',
  'titulo:asc': 'Título (A–Z)',
  'titulo:desc': 'Título (Z–A)',
  'creadaEn:desc': 'Creadas recientemente',
};

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Convierte AAAA-MM-DD en Date local a medianoche (evita desfases por UTC). */
export function parsearFechaLocal(iso: string): Date {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(anio ?? 1970, (mes ?? 1) - 1, dia ?? 1);
}

export function formatearFechaCorta(iso: string): string {
  const fecha = parsearFechaLocal(iso);
  return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]} ${fecha.getFullYear()}`;
}

export function formatearFechaLarga(iso: string): string {
  const fecha = parsearFechaLocal(iso);
  return `${fecha.getDate()} de ${MESES_LARGOS[fecha.getMonth()]} de ${fecha.getFullYear()}`;
}

export function partesFecha(iso: string): { dia: string; mes: string; anio: number } {
  const fecha = parsearFechaLocal(iso);
  return {
    dia: String(fecha.getDate()).padStart(2, '0'),
    mes: MESES_CORTOS[fecha.getMonth()] ?? '',
    anio: fecha.getFullYear(),
  };
}

export function formatearFechaHora(isoDateTime: string): string {
  const fecha = new Date(isoDateTime);
  if (Number.isNaN(fecha.getTime())) return '—';
  const hora = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]} ${fecha.getFullYear()} · ${hora}:${minutos}`;
}

export function formatearHora(isoDateTime: string): string {
  const fecha = new Date(isoDateTime);
  if (Number.isNaN(fecha.getTime())) return '—';
  const hora = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  const segundos = String(fecha.getSeconds()).padStart(2, '0');
  return `${hora}:${minutos}:${segundos}`;
}

function aUTCMedianoche(fecha: Date): number {
  return Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/** Diferencia en días calendario entre fechaLimite y hoy (positivo = futuro). */
export function diasHastaFecha(iso: string, hoy: Date = new Date()): number {
  const objetivo = parsearFechaLocal(iso);
  return Math.round((aUTCMedianoche(objetivo) - aUTCMedianoche(hoy)) / 86_400_000);
}

export type TonoVencimiento = 'vencida' | 'hoy' | 'proxima' | 'normal' | 'completada';

export interface InfoVencimiento {
  texto: string;
  tono: TonoVencimiento;
}

export function infoVencimiento(
  fechaLimite: string,
  estado: EstadoActividad,
  hoy: Date = new Date(),
): InfoVencimiento {
  if (estado === 'completada') {
    return { texto: `Finalizó el ${formatearFechaCorta(fechaLimite)}`, tono: 'completada' };
  }
  const dias = diasHastaFecha(fechaLimite, hoy);
  if (dias < 0) {
    const abs = Math.abs(dias);
    return {
      texto: `Venció hace ${abs} ${abs === 1 ? 'día' : 'días'}`,
      tono: 'vencida',
    };
  }
  if (dias === 0) return { texto: 'Vence hoy', tono: 'hoy' };
  if (dias === 1) return { texto: 'Vence mañana', tono: 'proxima' };
  if (dias <= 7) return { texto: `Vence en ${dias} días`, tono: 'proxima' };
  return { texto: `Vence en ${dias} días`, tono: 'normal' };
}

export function fechaLocalISO(fecha: Date = new Date()): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function sumarDiasISO(dias: number, base: Date = new Date()): string {
  const copia = new Date(base);
  copia.setDate(copia.getDate() + dias);
  return fechaLocalISO(copia);
}

export function pluralizar(cantidad: number, singular: string, plural: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? '')
    .join('');
}
