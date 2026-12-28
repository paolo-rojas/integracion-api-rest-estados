import type { ReactNode } from 'react';
import { Inbox, type LucideIcon } from 'lucide-react';

export interface EmptyStateProps {
  titulo: string;
  descripcion: string;
  icono?: LucideIcon;
  accion?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  titulo,
  descripcion,
  icono: Icono = Inbox,
  accion,
  compact = false,
}: EmptyStateProps) {
  return (
    <div className={['empty-state', compact ? 'empty-state--compact' : ''].filter(Boolean).join(' ')} role="status">
      <div className="empty-state__icon" aria-hidden>
        <Icono size={compact ? 24 : 28} strokeWidth={1.8} />
      </div>
      <h3>{titulo}</h3>
      <p>{descripcion}</p>
      {accion && <div className="empty-state__action">{accion}</div>}
    </div>
  );
}
