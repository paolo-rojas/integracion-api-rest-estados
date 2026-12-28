import type { ReactNode } from 'react';
import {
  FileWarning,
  RefreshCw,
  ServerCrash,
  TimerOff,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { describirError, isApiError } from '../../api/errors.ts';
import { Button } from './Button.tsx';

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
  /** Permite reemplazar el título genérico (por ejemplo, en un 404 de detalle). */
  titulo?: string;
  descripcion?: string;
  /** Acciones adicionales (volver, limpiar filtros, etc.). */
  children?: ReactNode;
}

function iconoParaError(error: unknown): LucideIcon {
  if (!isApiError(error)) return TriangleAlert;
  if (error.kind === 'timeout') return TimerOff;
  if (error.kind === 'network') return WifiOff;
  if (error.kind === 'parse') return FileWarning;
  if (error.kind === 'http' && (error.status ?? 0) >= 500) return ServerCrash;
  return TriangleAlert;
}

export function ErrorState({
  error,
  onRetry,
  retrying = false,
  compact = false,
  titulo,
  descripcion,
  children,
}: ErrorStateProps) {
  const info = describirError(error);
  const Icono = iconoParaError(error);
  const detalles = isApiError(error) ? error.details : [];
  const mostrarReintento = Boolean(onRetry) && info.retryable;
  const clase = ['error-state', compact ? 'error-state--compact' : ''].filter(Boolean).join(' ');

  return (
    <div className={clase} role="alert" aria-live="assertive">
      <div className="error-state__icon" aria-hidden>
        <Icono size={compact ? 22 : 26} />
      </div>
      <div className="error-state__body">
        <div className="error-state__tags">
          <span className="pill pill--danger">{info.etiqueta}</span>
          <code className="code-pill">{info.code}</code>
          {info.status !== null && <span className="meta-text">HTTP {info.status}</span>}
        </div>
        <h3>{titulo ?? info.titulo}</h3>
        <p>{descripcion ?? info.descripcion}</p>

        {detalles.length > 0 && (
          <ul className="error-state__details">
            {detalles.map((detalle) => (
              <li key={`${detalle.field}-${detalle.message}`}>
                <code>{detalle.field}</code> {detalle.message}
              </li>
            ))}
          </ul>
        )}

        {info.retryAfterSeconds !== undefined && (
          <p className="error-state__hint">
            El servidor sugiere esperar {info.retryAfterSeconds} s antes de reintentar.
          </p>
        )}

        <div className="error-state__actions">
          {mostrarReintento && (
            <Button
              variant="secondary"
              size="sm"
              loading={retrying}
              icon={<RefreshCw size={15} aria-hidden />}
              onClick={onRetry}
            >
              {retrying ? 'Reintentando…' : 'Reintentar'}
            </Button>
          )}
          {children}
        </div>

        {(info.requestId || info.code) && (
          <dl className="error-state__meta">
            {info.requestId && (
              <div>
                <dt>requestId</dt>
                <dd>
                  <code>{info.requestId}</code>
                </dd>
              </div>
            )}
            <div>
              <dt>error.code</dt>
              <dd>
                <code>{info.code}</code>
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
