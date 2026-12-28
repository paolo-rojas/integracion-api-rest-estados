import { CheckCircle2, Circle, CircleDot } from 'lucide-react';
import type { EstadoActividad, PrioridadActividad } from '../../../shared/types.ts';
import { ETIQUETAS_ESTADO, ETIQUETAS_PRIORIDAD, ETIQUETAS_PRIORIDAD_CORTA } from '../../lib/format.ts';

const ICONO_ESTADO = {
  pendiente: Circle,
  en_progreso: CircleDot,
  completada: CheckCircle2,
} as const;

export function EstadoBadge({ estado }: { estado: EstadoActividad }) {
  const Icono = ICONO_ESTADO[estado];
  return (
    <span className={`estado-badge estado-badge--${estado}`}>
      <Icono size={14} strokeWidth={2.2} aria-hidden />
      {ETIQUETAS_ESTADO[estado]}
    </span>
  );
}

export function PrioridadBadge({
  prioridad,
  corta = false,
}: {
  prioridad: PrioridadActividad;
  corta?: boolean;
}) {
  return (
    <span className={`prioridad prioridad--${prioridad}`}>
      <span className="prioridad__dot" aria-hidden />
      {corta ? ETIQUETAS_PRIORIDAD_CORTA[prioridad] : ETIQUETAS_PRIORIDAD[prioridad]}
    </span>
  );
}
