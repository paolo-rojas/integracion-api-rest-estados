import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Inbox,
  LoaderCircle,
  Plus,
  Search,
  SearchX,
} from 'lucide-react';
import {
  ESTADOS_ACTIVIDAD,
  PRIORIDADES_ACTIVIDAD,
  SORTS_ACTIVIDAD,
  type EstadoActividad,
  type FiltrosActividades,
  type PaginacionMeta,
  type PrioridadActividad,
  type SortActividad,
} from '../../shared/types.ts';
import { useActividades } from '../hooks/useActividades.ts';
import { useDebouncedValue } from '../hooks/useDebouncedValue.ts';
import { usePageTitle } from '../hooks/usePageTitle.ts';
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_PRIORIDAD_CORTA,
  ETIQUETAS_SORT,
  formatearFechaCorta,
  infoVencimiento,
  pluralizar,
} from '../lib/format.ts';
import { EstadoBadge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { ErrorState } from '../components/ui/ErrorState.tsx';
import { Skeleton, SkeletonLinea } from '../components/ui/Skeleton.tsx';

const TAMANO_PAGINA = 6;

function esEstado(valor: string | null): valor is EstadoActividad {
  return valor !== null && (ESTADOS_ACTIVIDAD as readonly string[]).includes(valor);
}

function esPrioridad(valor: string | null): valor is PrioridadActividad {
  return valor !== null && (PRIORIDADES_ACTIVIDAD as readonly string[]).includes(valor);
}

function esSort(valor: string | null): valor is SortActividad {
  return valor !== null && (SORTS_ACTIVIDAD as readonly string[]).includes(valor);
}

function paginasVisibles(actual: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, indice) => indice + 1);
  const paginas = new Set<number>([1, total, actual - 1, actual, actual + 1]);
  const ordenadas = [...paginas].filter((pagina) => pagina >= 1 && pagina <= total).sort((a, b) => a - b);
  const resultado: Array<number | 'ellipsis'> = [];
  ordenadas.forEach((pagina, indice) => {
    const anterior = ordenadas[indice - 1];
    if (anterior !== undefined && pagina - anterior > 1) resultado.push('ellipsis');
    resultado.push(pagina);
  });
  return resultado;
}

function ListadoSkeleton() {
  return (
    <div className="list-skeleton" role="status" aria-busy="true" aria-label="Cargando actividades">
      <span className="sr-only">Cargando actividades…</span>
      {Array.from({ length: 6 }, (_, indice) => (
        <div className="list-skeleton__row" key={indice}>
          <div className="list-skeleton__main">
            <SkeletonLinea ancho={`${62 + ((indice * 7) % 22)}%`} />
            <SkeletonLinea ancho="88%" />
          </div>
          <SkeletonLinea ancho="80%" />
          <Skeleton className="skeleton--chip" />
          <Skeleton className="skeleton--chip" />
          <SkeletonLinea ancho="72%" />
        </div>
      ))}
    </div>
  );
}

function Paginacion({
  meta,
  onCambiarPagina,
}: {
  meta: PaginacionMeta;
  onCambiarPagina: (pagina: number) => void;
}) {
  const desde = meta.total === 0 ? 0 : (meta.page - 1) * meta.pageSize + 1;
  const hasta = Math.min(meta.page * meta.pageSize, meta.total);

  return (
    <footer className="pagination">
      <p className="pagination__summary">
        Mostrando <strong>{desde}–{hasta}</strong> de <strong>{meta.total}</strong>
      </p>
      <nav className="pagination__controls" aria-label="Paginación de actividades">
        <button
          type="button"
          className="page-btn"
          onClick={() => onCambiarPagina(meta.page - 1)}
          disabled={meta.page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft size={17} aria-hidden />
        </button>
        {paginasVisibles(meta.page, meta.totalPages).map((pagina, indice) =>
          pagina === 'ellipsis' ? (
            <span className="pagination__ellipsis" key={`ellipsis-${indice}`} aria-hidden>
              …
            </span>
          ) : (
            <button
              key={pagina}
              type="button"
              className={`page-btn ${pagina === meta.page ? 'page-btn--activo' : ''}`}
              onClick={() => onCambiarPagina(pagina)}
              aria-label={`Página ${pagina}`}
              aria-current={pagina === meta.page ? 'page' : undefined}
            >
              {pagina}
            </button>
          ),
        )}
        <button
          type="button"
          className="page-btn"
          onClick={() => onCambiarPagina(meta.page + 1)}
          disabled={meta.page >= meta.totalPages}
          aria-label="Página siguiente"
        >
          <ChevronRight size={17} aria-hidden />
        </button>
      </nav>
    </footer>
  );
}

export function ActividadesPage() {
  usePageTitle('Actividades');
  const [searchParams, setSearchParams] = useSearchParams();
  const listadoRef = useRef<HTMLElement>(null);

  const q = (searchParams.get('q') ?? '').trim();
  const estadoParam = searchParams.get('estado');
  const prioridadParam = searchParams.get('prioridad');
  const sortParam = searchParams.get('sort');
  const pageParam = Number.parseInt(searchParams.get('page') ?? '1', 10);

  const estado = esEstado(estadoParam) ? estadoParam : undefined;
  const prioridad = esPrioridad(prioridadParam) ? prioridadParam : undefined;
  const sort: SortActividad = esSort(sortParam) ? sortParam : 'fechaLimite:asc';
  const pagina = Number.isFinite(pageParam) && pageParam >= 1 ? pageParam : 1;

  const filtros: FiltrosActividades = useMemo(
    () => ({
      ...(q ? { q } : {}),
      ...(estado ? { estado } : {}),
      ...(prioridad ? { prioridad } : {}),
      page: pagina,
      pageSize: TAMANO_PAGINA,
      sort,
    }),
    [q, estado, prioridad, pagina, sort],
  );

  const consulta = useActividades(filtros);
  const data = consulta.data;
  const meta = data?.meta;
  const actividades = data?.data ?? [];
  const hayFiltros = Boolean(q || estado || prioridad || sort !== 'fechaLimite:asc');

  const [searchInput, setSearchInput] = useState(q);
  const searchDebounced = useDebouncedValue(searchInput, 350);

  const actualizarParams = useCallback(
    (cambios: Record<string, string | null>, reemplazar = false) => {
      setSearchParams(
        (actuales) => {
          const siguientes = new URLSearchParams(actuales);
          for (const [clave, valor] of Object.entries(cambios)) {
            if (valor === null || valor === '') siguientes.delete(clave);
            else siguientes.set(clave, valor);
          }
          return siguientes;
        },
        { replace: reemplazar },
      );
    },
    [setSearchParams],
  );

  // Si la URL cambia (atrás/adelante o limpiar filtros), sincroniza el texto del buscador.
  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  // Confirma la búsqueda en la URL solo cuando el debounce alcanzó al input actual.
  useEffect(() => {
    if (searchDebounced !== searchInput) return;
    const limpio = searchDebounced.trim();
    if (limpio === q) return;
    actualizarParams({ q: limpio || null, page: null }, true);
  }, [searchDebounced, searchInput, q, actualizarParams]);

  const manejarBusqueda = (evento: ChangeEvent<HTMLInputElement>) => {
    setSearchInput(evento.target.value);
  };

  const cambiarFiltro = (clave: 'estado' | 'prioridad' | 'sort', valor: string) => {
    actualizarParams({ [clave]: valor || null, page: null });
  };

  const limpiarFiltros = () => {
    setSearchInput('');
    actualizarParams({ q: null, estado: null, prioridad: null, sort: null, page: null });
  };

  const irAPagina = (nueva: number) => {
    actualizarParams({ page: nueva <= 1 ? null : String(nueva) });
    if (import.meta.env.MODE !== 'test') {
      listadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const reintentar = () => {
    void consulta.refetch();
  };

  const descripcionListado = !meta
    ? 'Explora, filtra y da seguimiento a cada entrega.'
    : hayFiltros
      ? `${pluralizar(meta.total, 'actividad encontrada', 'actividades encontradas')} con los filtros actuales.`
      : `${pluralizar(meta.total, 'actividad registrada', 'actividades registradas')} en el programa.`;

  const mostrarSkeletonInicial = consulta.isPending;
  const mostrarError = !mostrarSkeletonInicial && consulta.isError;
  const mostrarVacio = !mostrarSkeletonInicial && !mostrarError && actividades.length === 0;
  const mostrarListado = !mostrarSkeletonInicial && !mostrarError && actividades.length > 0;
  const actualizando = consulta.isFetching && !consulta.isPending && !consulta.isError;
  const paginaActual = meta?.page ?? pagina;

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__main">
          <p className="eyebrow">Actividades</p>
          <h1 className="page-title">
            Todo lo que tienes <em>en marcha.</em>
          </h1>
          <p className="page-lead">{descripcionListado}</p>
        </div>
        <div className="page-header__actions">
          <Link to="/actividades/nueva" className="btn btn--primary btn--md">
            <Plus size={18} aria-hidden /> Nueva actividad
          </Link>
        </div>
      </header>

      <section className="toolbar-card" aria-label="Buscar y filtrar actividades">
        <div className="search-field">
          <label htmlFor="buscar-actividades">Buscar</label>
          <div className="search-field__control">
            <Search size={18} className="search-field__icon" aria-hidden />
            <input
              id="buscar-actividades"
              type="search"
              value={searchInput}
              onChange={manejarBusqueda}
              placeholder="Título, descripción o proyecto…"
              autoComplete="off"
            />
            {consulta.isFetching && (
              <LoaderCircle size={17} className="icono-girando search-field__spinner" aria-hidden />
            )}
          </div>
        </div>

        <div className="filter-field">
          <label htmlFor="filtro-estado">Estado</label>
          <div className="select-wrap">
            <select
              id="filtro-estado"
              value={estado ?? ''}
              onChange={(evento) => cambiarFiltro('estado', evento.target.value)}
            >
              <option value="">Todos</option>
              {ESTADOS_ACTIVIDAD.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETAS_ESTADO[valor]}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden />
          </div>
        </div>

        <div className="filter-field">
          <label htmlFor="filtro-prioridad">Prioridad</label>
          <div className="select-wrap">
            <select
              id="filtro-prioridad"
              value={prioridad ?? ''}
              onChange={(evento) => cambiarFiltro('prioridad', evento.target.value)}
            >
              <option value="">Todas</option>
              {PRIORIDADES_ACTIVIDAD.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETAS_PRIORIDAD_CORTA[valor]}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden />
          </div>
        </div>

        <div className="filter-field">
          <label htmlFor="filtro-orden">Ordenar por</label>
          <div className="select-wrap">
            <select
              id="filtro-orden"
              value={sort}
              onChange={(evento) => cambiarFiltro('sort', evento.target.value)}
            >
              {SORTS_ACTIVIDAD.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETAS_SORT[valor]}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden />
          </div>
        </div>

        <div className="toolbar-card__action">
          {hayFiltros ? (
            <Button variant="ghost" size="sm" icon={<FilterX size={16} aria-hidden />} onClick={limpiarFiltros}>
              Limpiar filtros
            </Button>
          ) : (
            <span className="toolbar-card__hint">
              <kbd>Enter</kbd> no es necesario: la búsqueda se aplica sola.
            </span>
          )}
        </div>
      </section>

      <section className="panel panel--listado" aria-labelledby="titulo-listado" ref={listadoRef}>
        <header className="listado__header">
          <div>
            <h2 id="titulo-listado">Listado de actividades</h2>
            <p aria-live="polite">
              {meta
                ? `${pluralizar(meta.total, 'resultado', 'resultados')} · página ${paginaActual} de ${Math.max(meta.totalPages, 1)}`
                : 'Consultando la API…'}
            </p>
          </div>
          {actualizando && (
            <span className="sync-indicator" role="status">
              <LoaderCircle size={15} className="icono-girando" aria-hidden /> Actualizando…
            </span>
          )}
        </header>

        {mostrarSkeletonInicial && <ListadoSkeleton />}

        {mostrarError && (
          <div className="panel__state">
            <ErrorState
              error={consulta.error}
              onRetry={reintentar}
              retrying={consulta.isFetching}
            >
              {hayFiltros && (
                <Button variant="ghost" size="sm" icon={<FilterX size={15} aria-hidden />} onClick={limpiarFiltros}>
                  Limpiar filtros
                </Button>
              )}
            </ErrorState>
          </div>
        )}

        {mostrarVacio &&
          (hayFiltros ? (
            <EmptyState
              icono={SearchX}
              titulo="Sin resultados para tu búsqueda"
              descripcion="No encontramos actividades que coincidan con los filtros seleccionados. Prueba con otras palabras o restablece los filtros."
              accion={
                <Button variant="secondary" icon={<FilterX size={16} aria-hidden />} onClick={limpiarFiltros}>
                  Limpiar filtros
                </Button>
              }
            />
          ) : (
            <EmptyState
              icono={Inbox}
              titulo="Aún no hay actividades registradas"
              descripcion="Crea la primera actividad para empezar a organizar tus entregas del programa. Aquí verás su estado, prioridad y vencimiento."
              accion={
                <Link to="/actividades/nueva" className="btn btn--primary btn--md">
                  <Plus size={17} aria-hidden /> Crear actividad
                </Link>
              }
            />
          ))}

        {mostrarListado && (
          <>
            <div className="activities-head" aria-hidden>
              <span>Actividad</span>
              <span>Proyecto</span>
              <span>Estado</span>
              <span>Prioridad</span>
              <span>Vencimiento</span>
              <span />
            </div>
            <ul className={`activities-list ${actualizando ? 'is-updating' : ''}`}>
              {actividades.map((actividad) => {
                const vencimiento = infoVencimiento(actividad.fechaLimite, actividad.estado);
                return (
                  <li key={actividad.id}>
                    <article className="activity-row">
                      <div className="activity-row__main">
                        <Link to={`/actividades/${actividad.id}`} className="activity-row__title">
                          {actividad.titulo}
                        </Link>
                        <p className="activity-row__desc">{actividad.descripcion}</p>
                        <div className="activity-row__mobile-meta">
                          <span>{actividad.proyecto}</span>
                          <span className="meta-separador" aria-hidden>
                            ·
                          </span>
                          <span className={`prioridad prioridad--${actividad.prioridad} prioridad--corta`}>
                            <span className="prioridad__dot" aria-hidden />
                            {ETIQUETAS_PRIORIDAD_CORTA[actividad.prioridad]}
                          </span>
                        </div>
                      </div>
                      <span className="activity-row__project">{actividad.proyecto}</span>
                      <span className="activity-row__badge">
                        <EstadoBadge estado={actividad.estado} />
                      </span>
                      <span className="activity-row__priority">
                        <span className={`prioridad prioridad--${actividad.prioridad} prioridad--corta`}>
                          <span className="prioridad__dot" aria-hidden />
                          {ETIQUETAS_PRIORIDAD_CORTA[actividad.prioridad]}
                        </span>
                      </span>
                      <div className="activity-row__due">
                        <span>{formatearFechaCorta(actividad.fechaLimite)}</span>
                        <small className={`due-text due-text--${vencimiento.tono}`}>
                          {vencimiento.texto}
                        </small>
                      </div>
                      <Link
                        to={`/actividades/${actividad.id}`}
                        className="row-arrow"
                        aria-label={`Ver detalle de ${actividad.titulo}`}
                      >
                        <ArrowUpRight size={18} aria-hidden />
                      </Link>
                    </article>
                  </li>
                );
              })}
            </ul>
            {meta && <Paginacion meta={meta} onCambiarPagina={irAPagina} />}
          </>
        )}
      </section>
    </div>
  );
}
