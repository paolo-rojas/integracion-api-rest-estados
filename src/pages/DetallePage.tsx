import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Circle,
  CircleDot,
  Clock3,
  FolderKanban,
  Hash,
  LoaderCircle,
  PencilLine,
  Trash2,
} from 'lucide-react';
import type { Actividad, EstadoActividad } from '../../shared/types.ts';
import { isApiError } from '../api/errors.ts';
import {
  useActividad,
  useCambiarEstado,
  useEliminarActividad,
} from '../hooks/useActividades.ts';
import { usePageTitle } from '../hooks/usePageTitle.ts';
import { useToast } from '../components/ui/Toast.tsx';
import {
  ETIQUETAS_ESTADO,
  formatearFechaCorta,
  formatearFechaHora,
  formatearFechaLarga,
  infoVencimiento,
} from '../lib/format.ts';
import { EstadoBadge, PrioridadBadge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx';
import { ErrorState } from '../components/ui/ErrorState.tsx';
import { Skeleton, SkeletonLinea } from '../components/ui/Skeleton.tsx';

const PASOS_ESTADO: Array<{
  valor: EstadoActividad;
  titulo: string;
  descripcion: string;
  icono: typeof Circle;
}> = [
  {
    valor: 'pendiente',
    titulo: 'Pendiente',
    descripcion: 'Registrada, aún sin empezar.',
    icono: Circle,
  },
  {
    valor: 'en_progreso',
    titulo: 'En progreso',
    descripcion: 'En desarrollo o esperando revisión.',
    icono: CircleDot,
  },
  {
    valor: 'completada',
    titulo: 'Completada',
    descripcion: 'Entrega cerrada y verificada.',
    icono: CheckCircle2,
  },
];

function DetalleSkeleton() {
  return (
    <div className="detalle-skeleton" role="status" aria-busy="true" aria-label="Cargando actividad">
      <span className="sr-only">Cargando actividad…</span>
      <SkeletonLinea ancho="22%" />
      <div className="detail-hero">
        <SkeletonLinea ancho="18%" />
        <Skeleton className="skeleton--titulo" />
        <div className="detail-skeleton__badges">
          <Skeleton className="skeleton--chip" />
          <Skeleton className="skeleton--chip" />
          <Skeleton className="skeleton--chip" />
        </div>
        <SkeletonLinea ancho="92%" />
        <SkeletonLinea ancho="76%" />
      </div>
      <div className="detail-grid">
        <div className="panel panel--skeleton">
          <SkeletonLinea ancho="34%" />
          <Skeleton className="skeleton--bloque" />
          <Skeleton className="skeleton--bloque" />
          <Skeleton className="skeleton--bloque" />
        </div>
        <div className="panel panel--skeleton">
          <SkeletonLinea ancho="45%" />
          <SkeletonLinea ancho="88%" />
          <SkeletonLinea ancho="72%" />
          <SkeletonLinea ancho="80%" />
          <SkeletonLinea ancho="64%" />
        </div>
      </div>
    </div>
  );
}

function FichaActividad({ actividad }: { actividad: Actividad }) {
  const vencimiento = infoVencimiento(actividad.fechaLimite, actividad.estado);
  return (
    <section className="panel" aria-labelledby="titulo-ficha">
      <header className="panel__header">
        <div className="panel__title-group">
          <span className="panel__icon" aria-hidden>
            <Activity size={19} />
          </span>
          <div>
            <h2 id="titulo-ficha">Ficha de la actividad</h2>
            <p>Datos registrados en la API</p>
          </div>
        </div>
      </header>
      <dl className="detail-meta">
        <div>
          <dt>
            <FolderKanban size={15} aria-hidden /> Proyecto
          </dt>
          <dd>{actividad.proyecto}</dd>
        </div>
        <div>
          <dt>
            <CalendarDays size={15} aria-hidden /> Fecha límite
          </dt>
          <dd>
            {formatearFechaLarga(actividad.fechaLimite)}
            <span className={`due-chip due-chip--${vencimiento.tono}`}>{vencimiento.texto}</span>
          </dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <EstadoBadge estado={actividad.estado} />
          </dd>
        </div>
        <div>
          <dt>Prioridad</dt>
          <dd>
            <PrioridadBadge prioridad={actividad.prioridad} />
          </dd>
        </div>
        <div>
          <dt>
            <Clock3 size={15} aria-hidden /> Creada
          </dt>
          <dd>{formatearFechaHora(actividad.creadaEn)}</dd>
        </div>
        <div>
          <dt>Última actualización</dt>
          <dd>{formatearFechaHora(actividad.actualizadaEn)}</dd>
        </div>
        <div>
          <dt>
            <Hash size={15} aria-hidden /> Identificador
          </dt>
          <dd>
            <code className="code-pill">{actividad.id}</code>
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function DetallePage() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notify } = useToast();
  const consulta = useActividad(id);
  const actividad = consulta.data?.data;

  usePageTitle(actividad?.titulo ?? 'Actividad');

  const [modalEliminar, setModalEliminar] = useState(false);
  const [estadoObjetivo, setEstadoObjetivo] = useState<EstadoActividad | null>(null);
  const cambiarEstado = useCambiarEstado();
  const eliminar = useEliminarActividad();

  const abrirModalEliminar = () => {
    eliminar.reset();
    setModalEliminar(true);
  };

  const cerrarModalEliminar = () => {
    if (eliminar.isPending) return;
    setModalEliminar(false);
    eliminar.reset();
  };

  const confirmarEliminar = () => {
    if (eliminar.isPending) return;
    eliminar.mutate(id, {
      onSuccess: () => {
        setModalEliminar(false);
        notify({
          tone: 'success',
          title: 'Actividad eliminada',
          description: 'La actividad se quitó del listado y el resumen se actualizó.',
        });
        navigate('/actividades', { replace: true });
      },
    });
  };

  const solicitarEstado = (nuevoEstado: EstadoActividad) => {
    if (cambiarEstado.isPending || !actividad || nuevoEstado === actividad.estado) return;
    setEstadoObjetivo(nuevoEstado);
    cambiarEstado.mutate(
      { id, input: { estado: nuevoEstado } },
      {
        onSuccess: () => {
          setEstadoObjetivo(null);
          notify({
            tone: 'success',
            title: 'Estado actualizado',
            description: `La actividad ahora está en "${ETIQUETAS_ESTADO[nuevoEstado]}".`,
          });
        },
      },
    );
  };

  if (consulta.isPending) {
    return (
      <div className="page">
        <DetalleSkeleton />
      </div>
    );
  }

  if (consulta.isError || !actividad) {
    const esNoEncontrada = isApiError(consulta.error) && consulta.error.status === 404;
    return (
      <div className="page">
        <Link to="/actividades" className="back-link">
          <ArrowLeft size={16} aria-hidden /> Volver a actividades
        </Link>
        <div className="panel panel--state-page">
          <ErrorState
            error={consulta.error}
            onRetry={() => void consulta.refetch()}
            retrying={consulta.isFetching}
            titulo={esNoEncontrada ? 'No encontramos esta actividad' : undefined}
            descripcion={
              esNoEncontrada
                ? 'Puede que la hayas eliminado o que el enlace ya no sea válido. Vuelve al listado para seguir explorando.'
                : undefined
            }
          >
            <Link to="/actividades" className="btn btn--secondary btn--sm">
              <ArrowLeft size={15} aria-hidden /> Ir al listado
            </Link>
          </ErrorState>
        </div>
      </div>
    );
  }

  const vencimiento = infoVencimiento(actividad.fechaLimite, actividad.estado);

  return (
    <div className="page">
      <Link to="/actividades" className="back-link">
        <ArrowLeft size={16} aria-hidden /> Volver a actividades
      </Link>

      <article className="detail-hero">
        <div className="detail-hero__top">
          <div className="detail-hero__main">
            <p className="eyebrow">{actividad.proyecto}</p>
            <h1 className="page-title detail-title">{actividad.titulo}</h1>
            <div className="detail-hero__badges">
              <EstadoBadge estado={actividad.estado} />
              <PrioridadBadge prioridad={actividad.prioridad} />
              <span className={`due-chip due-chip--${vencimiento.tono}`}>{vencimiento.texto}</span>
              <span className="meta-text">Vence el {formatearFechaCorta(actividad.fechaLimite)}</span>
            </div>
          </div>
          <div className="detail-hero__actions">
            <Link to={`/actividades/${actividad.id}/editar`} className="btn btn--secondary btn--md">
              <PencilLine size={16} aria-hidden /> Editar
            </Link>
            <Button
              variant="danger"
              size="md"
              icon={<Trash2 size={16} aria-hidden />}
              onClick={abrirModalEliminar}
            >
              Eliminar
            </Button>
          </div>
        </div>
        <p className="detail-hero__descripcion">{actividad.descripcion}</p>
      </article>

      <div className="detail-grid">
        <section className="panel" aria-labelledby="titulo-seguimiento">
          <header className="panel__header">
            <div className="panel__title-group">
              <span className="panel__icon" aria-hidden>
                <CircleDot size={19} />
              </span>
              <div>
                <h2 id="titulo-seguimiento">Estado del seguimiento</h2>
                <p>Elige una etapa; el cambio se guarda al instante.</p>
              </div>
            </div>
          </header>

          <div className="status-steps" role="group" aria-label="Cambiar estado de la actividad">
            {PASOS_ESTADO.map((paso) => {
              const Icono = paso.icono;
              const activo = actividad.estado === paso.valor;
              const cargando = cambiarEstado.isPending && estadoObjetivo === paso.valor;
              return (
                <button
                  key={paso.valor}
                  type="button"
                  className={`status-step ${activo ? 'status-step--activo' : ''}`}
                  onClick={() => solicitarEstado(paso.valor)}
                  aria-pressed={activo}
                  disabled={cambiarEstado.isPending}
                >
                  <span className="status-step__icon" aria-hidden>
                    {cargando ? (
                      <LoaderCircle size={20} className="icono-girando" />
                    ) : (
                      <Icono size={20} />
                    )}
                  </span>
                  <span className="status-step__text">
                    <strong>{paso.titulo}</strong>
                    <small>{paso.descripcion}</small>
                  </span>
                  {activo && <span className="status-step__flag">Actual</span>}
                </button>
              );
            })}
          </div>

          {cambiarEstado.isError && estadoObjetivo && (
            <div className="status-steps__error">
              <ErrorState
                compact
                error={cambiarEstado.error}
                onRetry={() => solicitarEstado(estadoObjetivo)}
                retrying={cambiarEstado.isPending}
              />
            </div>
          )}

          <p className="panel__footnote">
            <code>PATCH</code> <code>/api/actividades/{actividad.id}/estado</code> · responde con la
            actividad actualizada y se refleja en el resumen.
          </p>
        </section>

        <FichaActividad actividad={actividad} />
      </div>

      <ConfirmDialog
        open={modalEliminar}
        title="¿Eliminar esta actividad?"
        description={`Se eliminará "${actividad.titulo}" de forma permanente. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Conservar"
        loading={eliminar.isPending}
        onConfirm={confirmarEliminar}
        onCancel={cerrarModalEliminar}
      >
        {eliminar.isError && (
          <ErrorState
            compact
            error={eliminar.error}
            onRetry={confirmarEliminar}
            retrying={eliminar.isPending}
          />
        )}
      </ConfirmDialog>
    </div>
  );
}
