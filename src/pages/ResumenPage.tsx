import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  Clock3,
  FlaskConical,
  Layers,
  Plus,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import type { EstadoActividad, PrioridadActividad, Resumen } from '../../shared/types.ts';
import { useResumen } from '../hooks/useActividades.ts';
import { usePageTitle } from '../hooks/usePageTitle.ts';
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_PRIORIDAD_CORTA,
  fechaLocalISO,
  formatearFechaLarga,
  infoVencimiento,
  partesFecha,
} from '../lib/format.ts';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { ErrorState } from '../components/ui/ErrorState.tsx';
import { Skeleton, SkeletonLinea } from '../components/ui/Skeleton.tsx';

const ORDEN_ESTADOS: EstadoActividad[] = ['pendiente', 'en_progreso', 'completada'];
const ORDEN_PRIORIDADES: PrioridadActividad[] = ['alta', 'media', 'baja'];

const COLOR_ESTADO: Record<EstadoActividad, string> = {
  pendiente: 'var(--color-pendiente)',
  en_progreso: 'var(--color-progreso)',
  completada: 'var(--color-completada)',
};

function ResumenSkeleton() {
  return (
    <div className="resumen-skeleton" role="status" aria-busy="true" aria-label="Cargando resumen">
      <span className="sr-only">Cargando resumen…</span>
      <div className="stats-grid">
        {Array.from({ length: 4 }, (_, indice) => (
          <div className="stat-card" key={indice}>
            <Skeleton className="skeleton--icono" />
            <Skeleton className="skeleton--numero" />
            <SkeletonLinea ancho="70%" />
            <SkeletonLinea ancho="45%" />
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="panel panel--skeleton">
          <SkeletonLinea ancho="40%" />
          {Array.from({ length: 4 }, (_, indice) => (
            <div className="skeleton-fila" key={indice}>
              <Skeleton className="skeleton--cuadrado" />
              <div className="skeleton-fila__texto">
                <SkeletonLinea ancho="75%" />
                <SkeletonLinea ancho="40%" />
              </div>
            </div>
          ))}
        </div>
        <div className="panel panel--skeleton">
          <SkeletonLinea ancho="50%" />
          <Skeleton className="skeleton--rueda" />
          <SkeletonLinea ancho="80%" />
          <SkeletonLinea ancho="65%" />
        </div>
      </div>
    </div>
  );
}

function TarjetaResumen({
  icono,
  tono,
  valor,
  etiqueta,
  nota,
}: {
  icono: React.ReactNode;
  tono: 'verde' | 'ambar' | 'menta' | 'coral';
  valor: number;
  etiqueta: string;
  nota: string;
}) {
  return (
    <article className={`stat-card stat-card--${tono}`}>
      <div className="stat-card__top">
        <span className="stat-card__icon" aria-hidden>
          {icono}
        </span>
        <span className="stat-card__etiqueta">{etiqueta}</span>
      </div>
      <strong className="stat-card__valor">{valor}</strong>
      <p className="stat-card__nota">{nota}</p>
    </article>
  );
}

function ContenidoResumen({ resumen }: { resumen: Resumen }) {
  const grados = Math.max(0, Math.min(100, resumen.porcentajeCompletadas)) * 3.6;
  const estiloRueda = { '--avance': `${grados}deg` } as CSSProperties;

  return (
    <>
      <section className="stats-grid" aria-label="Indicadores principales">
        <TarjetaResumen
          icono={<Layers size={20} />}
          tono="verde"
          valor={resumen.total}
          etiqueta="Total"
          nota={`${resumen.porEstado.pendiente} pendientes por iniciar`}
        />
        <TarjetaResumen
          icono={<CircleDot size={20} />}
          tono="ambar"
          valor={resumen.porEstado.en_progreso}
          etiqueta="En progreso"
          nota={`${resumen.porPrioridad.alta} actividades de prioridad alta`}
        />
        <TarjetaResumen
          icono={<CheckCircle2 size={20} />}
          tono="menta"
          valor={resumen.porEstado.completada}
          etiqueta="Completadas"
          nota={`${resumen.porcentajeCompletadas}% del total ya cerrado`}
        />
        <TarjetaResumen
          icono={<CalendarClock size={20} />}
          tono="coral"
          valor={resumen.vencenEn7Dias}
          etiqueta="Vencen en 7 días"
          nota={resumen.vencenEn7Dias > 0 ? 'Prioriza estas actividades' : 'Sin entregas inmediatas'}
        />
      </section>

      <div className="dashboard-grid">
        <section className="panel" aria-labelledby="titulo-proximos">
          <header className="panel__header">
            <div className="panel__title-group">
              <span className="panel__icon" aria-hidden>
                <Clock3 size={19} />
              </span>
              <div>
                <h2 id="titulo-proximos">Próximos vencimientos</h2>
                <p>Actividades abiertas ordenadas por fecha límite</p>
              </div>
            </div>
            <Link to="/actividades?estado=pendiente" className="text-link">
              Ver pendientes <ArrowRight size={15} aria-hidden />
            </Link>
          </header>

          {resumen.proximas.length === 0 ? (
            <EmptyState
              compact
              icono={Sparkles}
              titulo="Todo al día"
              descripcion="No tienes actividades abiertas con fecha próxima. Buen momento para adelantar la siguiente entrega."
              accion={
                <Link to="/actividades/nueva" className="btn btn--secondary btn--sm">
                  <Plus size={15} aria-hidden /> Nueva actividad
                </Link>
              }
            />
          ) : (
            <ul className="upcoming-list">
              {resumen.proximas.map((actividad) => {
                const fecha = partesFecha(actividad.fechaLimite);
                const vencimiento = infoVencimiento(actividad.fechaLimite, actividad.estado);
                return (
                  <li key={actividad.id}>
                    <Link to={`/actividades/${actividad.id}`} className="upcoming-item">
                      <span className="date-tile" aria-hidden>
                        <strong>{fecha.dia}</strong>
                        <small>{fecha.mes}</small>
                      </span>
                      <span className="upcoming-item__body">
                        <strong className="upcoming-item__title">{actividad.titulo}</strong>
                        <span className="upcoming-item__meta">
                          <span>{actividad.proyecto}</span>
                          <span className="meta-separador" aria-hidden>
                            ·
                          </span>
                          <span className={`prioridad prioridad--${actividad.prioridad} prioridad--corta`}>
                            <span className="prioridad__dot" aria-hidden />
                            {ETIQUETAS_PRIORIDAD_CORTA[actividad.prioridad]}
                          </span>
                        </span>
                      </span>
                      <span className="upcoming-item__side">
                        <span className={`due-chip due-chip--${vencimiento.tono}`}>
                          {vencimiento.texto}
                        </span>
                        <ArrowUpRight size={17} className="upcoming-item__arrow" aria-hidden />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="titulo-avance">
          <header className="panel__header">
            <div className="panel__title-group">
              <span className="panel__icon" aria-hidden>
                <Sparkles size={19} />
              </span>
              <div>
                <h2 id="titulo-avance">Avance del programa</h2>
                <p>Distribución por estado y prioridad</p>
              </div>
            </div>
          </header>

          <div className="progress-layout">
            <div className="progress-ring" style={estiloRueda} role="img" aria-label={`${resumen.porcentajeCompletadas}% de actividades completadas`}>
              <div className="progress-ring__inner">
                <strong>{resumen.porcentajeCompletadas}%</strong>
                <span>completado</span>
              </div>
            </div>
            <ul className="legend-list">
              {ORDEN_ESTADOS.map((estado) => (
                <li key={estado} className="legend-row">
                  <span
                    className="legend-row__dot"
                    style={{ backgroundColor: COLOR_ESTADO[estado] }}
                    aria-hidden
                  />
                  <span className="legend-row__label">{ETIQUETAS_ESTADO[estado]}</span>
                  <strong className="legend-row__value">{resumen.porEstado[estado]}</strong>
                </li>
              ))}
            </ul>
          </div>

          <div className="bars" aria-label="Actividades por prioridad">
            {ORDEN_PRIORIDADES.map((prioridad) => {
              const cantidad = resumen.porPrioridad[prioridad];
              const porcentaje = resumen.total === 0 ? 0 : Math.round((cantidad / resumen.total) * 100);
              return (
                <div className="bar-row" key={prioridad}>
                  <div className="bar-row__head">
                    <span>{ETIQUETAS_PRIORIDAD_CORTA[prioridad]}</span>
                    <strong>
                      {cantidad} <small>({porcentaje}%)</small>
                    </strong>
                  </div>
                  <div className="bar-track" aria-hidden>
                    <span
                      className={`bar-fill bar-fill--${prioridad}`}
                      style={{ width: `${porcentaje}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="integration-panel" aria-labelledby="titulo-cierre">
        <div className="integration-panel__intro">
          <span className="pill pill--light">
            <ShieldCheck size={14} aria-hidden /> Cierre de integración
          </span>
          <h2 id="titulo-cierre">Contrato, estados y evidencia en un solo lugar.</h2>
          <p>
            Cada vista consume la API documentada y distingue entre carga, vacío, error de cliente,
            error de servidor y timeout. Las pruebas y sus logs quedan versionados en el repositorio.
          </p>
          <Link to="/laboratorio" className="btn btn--light btn--md">
            <FlaskConical size={17} aria-hidden /> Abrir laboratorio API
          </Link>
        </div>
        <ul className="integration-checks">
          <li>
            <CheckCircle2 size={19} aria-hidden />
            <div>
              <strong>7 endpoints REST documentados</strong>
              <span>Contrato OpenAPI 3.0 + Swagger UI interactivo</span>
            </div>
          </li>
          <li>
            <CheckCircle2 size={19} aria-hidden />
            <div>
              <strong>Estados loading, error y empty</strong>
              <span>En resumen, listado, detalle y formulario</span>
            </div>
          </li>
          <li>
            <CheckCircle2 size={19} aria-hidden />
            <div>
              <strong>Errores 4xx, 5xx y timeout normalizados</strong>
              <span>ApiError con código, requestId y reintento manual</span>
            </div>
          </li>
          <li>
            <TriangleAlert size={19} aria-hidden />
            <div>
              <strong>Evidencia reproducible</strong>
              <span>Vitest, Playwright, smoke de API y capturas en docs/evidence</span>
            </div>
          </li>
        </ul>
      </section>
    </>
  );
}

export function ResumenPage() {
  usePageTitle('Resumen');
  const consulta = useResumen();
  const resumen = consulta.data?.data;

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__main">
          <p className="eyebrow">Resumen · {formatearFechaLarga(fechaLocalISO())}</p>
          <h1 className="page-title">
            Tu programa, <em>de un vistazo.</em>
          </h1>
          <p className="page-lead">
            Un espacio para organizar las actividades del Programa Formativo Mente 2026 y cerrar cada
            entrega con evidencia.
          </p>
        </div>
        <div className="page-header__actions">
          <Link to="/actividades/nueva" className="btn btn--primary btn--md">
            <Plus size={18} aria-hidden /> Nueva actividad
          </Link>
        </div>
      </header>

      {consulta.isPending ? (
        <ResumenSkeleton />
      ) : consulta.isError ? (
        <ErrorState
          error={consulta.error}
          onRetry={() => void consulta.refetch()}
          retrying={consulta.isFetching}
        />
      ) : !resumen || resumen.total === 0 ? (
        <div className="panel">
          <EmptyState
            icono={Sparkles}
            titulo="Tu tablero está listo para empezar"
            descripcion="Aún no hay actividades registradas. Crea la primera para ver tus indicadores y próximos vencimientos."
            accion={
              <div className="button-row">
                <Link to="/actividades/nueva" className="btn btn--primary btn--md">
                  <Plus size={17} aria-hidden /> Crear primera actividad
                </Link>
                <Link to="/laboratorio" className="btn btn--secondary btn--md">
                  <FlaskConical size={17} aria-hidden /> Probar la API
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <ContenidoResumen resumen={resumen} />
      )}
    </div>
  );
}
