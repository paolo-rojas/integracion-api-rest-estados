import { describe, expect, it } from 'vitest';
import {
  diasHastaFecha,
  fechaLocalISO,
  formatearFechaCorta,
  formatearFechaLarga,
  formatearFechaHora,
  formatearHora,
  infoVencimiento,
  iniciales,
  partesFecha,
  pluralizar,
  sumarDiasISO,
} from '../../src/lib/format.ts';

describe('format · fechas y vencimientos', () => {
  const hoy = new Date(2026, 11, 28, 15, 30, 0);

  it('formatea fechas ISO sin desfase por zona horaria', () => {
    expect(formatearFechaCorta('2026-12-28')).toBe('28 dic 2026');
    expect(formatearFechaLarga('2027-01-03')).toBe('3 de enero de 2027');
    expect(partesFecha('2026-12-28')).toEqual({ dia: '28', mes: 'dic', anio: 2026 });
  });

  it('calcula fechas locales y sumas de días', () => {
    expect(fechaLocalISO(hoy)).toBe('2026-12-28');
    expect(sumarDiasISO(7, hoy)).toBe('2027-01-04');
    expect(sumarDiasISO(-277, new Date(2026, 11, 28))).toBe('2026-03-26');
  });

  it('calcula días restantes y clasifica el vencimiento', () => {
    expect(diasHastaFecha('2026-12-28', hoy)).toBe(0);
    expect(diasHastaFecha('2026-12-30', hoy)).toBe(2);
    expect(diasHastaFecha('2026-12-24', hoy)).toBe(-4);

    expect(infoVencimiento('2026-12-28', 'pendiente', hoy)).toEqual({ texto: 'Vence hoy', tono: 'hoy' });
    expect(infoVencimiento('2026-12-29', 'pendiente', hoy)).toEqual({ texto: 'Vence mañana', tono: 'proxima' });
    expect(infoVencimiento('2027-01-04', 'en_progreso', hoy)).toEqual({ texto: 'Vence en 7 días', tono: 'proxima' });
    expect(infoVencimiento('2027-01-20', 'en_progreso', hoy)).toEqual({ texto: 'Vence en 23 días', tono: 'normal' });
    expect(infoVencimiento('2026-12-24', 'pendiente', hoy)).toEqual({ texto: 'Venció hace 4 días', tono: 'vencida' });
    expect(infoVencimiento('2026-12-27', 'pendiente', hoy)).toEqual({ texto: 'Venció hace 1 día', tono: 'vencida' });
    expect(infoVencimiento('2026-12-24', 'completada', hoy)).toEqual({
      texto: 'Finalizó el 24 dic 2026',
      tono: 'completada',
    });
  });

  it('formatea fecha-hora y hora locales, y tolera valores inválidos', () => {
    expect(formatearFechaHora(new Date(2026, 11, 28, 9, 5).toISOString())).toBe('28 dic 2026 · 09:05');
    expect(formatearHora(new Date(2026, 11, 28, 9, 5, 7).toISOString())).toBe('09:05:07');
    expect(formatearFechaHora('no-es-fecha')).toBe('—');
    expect(formatearHora('no-es-fecha')).toBe('—');
  });

  it('pluraliza e inicializa nombres', () => {
    expect(pluralizar(1, 'actividad', 'actividades')).toBe('1 actividad');
    expect(pluralizar(0, 'actividad', 'actividades')).toBe('0 actividades');
    expect(pluralizar(14, 'resultado', 'resultados')).toBe('14 resultados');
    expect(iniciales('Leonardo Paolo Rojas')).toBe('LP');
    expect(iniciales('  ')).toBe('');
  });
});
