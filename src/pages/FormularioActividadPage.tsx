import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  FolderKanban,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  ESTADOS_ACTIVIDAD,
  PRIORIDADES_ACTIVIDAD,
  type Actividad,
  type ActividadInput,
  type EstadoActividad,
  type PrioridadActividad,
} from '../../shared/types.ts';
import { isApiError } from '../api/errors.ts';
import {
  useActualizarActividad,
  useActividad,
  useCrearActividad,
} from '../hooks/useActividades.ts';
import { usePageTitle } from '../hooks/usePageTitle.ts';
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_PRIORIDAD_CORTA,
  fechaLocalISO,
  formatearFechaCorta,
  sumarDiasISO,
} from '../lib/format.ts';
import { EstadoBadge, PrioridadBadge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { ErrorState } from '../components/ui/ErrorState.tsx';
import { Skeleton, SkeletonLinea } from '../components/ui/Skeleton.tsx';
import { useToast } from '../components/ui/Toast.tsx';

const CAMPOS = ['titulo', 'descripcion', 'proyecto', 'fechaLimite', 'estado', 'prioridad'] as const;
type CampoFormulario = (typeof CAMPOS)[number];
type ErroresCampo = Partial<Record<CampoFormulario, string>>;

const PROYECTOS_SUGERIDOS = [
  'Programa Formativo Mente 2026',
  'Portal del Estudiante',
  'App Móvil UPN',
];

const LARGOS = {
  titulo: { min: 5, max: 80 },
  descripcion: { min: 10, max: 500 },
  proyecto: { min: 3, max: 60 },
} as const;

interface ValoresFormulario {
  titulo: string;
  descripcion: string;
  proyecto: string;
  estado: EstadoActividad;
  prioridad: PrioridadActividad;
  fechaLimite: string;
}

function valoresIniciales(): ValoresFormulario {
  return {
    titulo: '',
    descripcion: '',
    proyecto: 'Programa Formativo Mente 2026',
    estado: 'pendiente',
    prioridad: 'media',
    fechaLimite: sumarDiasISO(7),
  };
}

function valoresDesdeActividad(actividad: Actividad): ValoresFormulario {
  return {
    titulo: actividad.titulo,
    descripcion: actividad.descripcion,
    proyecto: actividad.proyecto,
    estado: actividad.estado,
    prioridad: actividad.prioridad,
    fechaLimite: actividad.fechaLimite,
  };
}

function esFechaISOValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [anio, mes, dia] = valor.split('-').map(Number);
  const fecha = new Date(anio!, mes! - 1, dia!);
  return (
    fecha.getFullYear() === anio && fecha.getMonth() === mes! - 1 && fecha.getDate() === dia
  );
}

function validarFormulario(valores: ValoresFormulario, esNuevo: boolean): ErroresCampo {
  const errores: ErroresCampo = {};
  const titulo = valores.titulo.trim();
  const descripcion = valores.descripcion.trim();
  const proyecto = valores.proyecto.trim();

  if (titulo.length < LARGOS.titulo.min || titulo.length > LARGOS.titulo.max) {
    errores.titulo = `El título debe tener entre ${LARGOS.titulo.min} y ${LARGOS.titulo.max} caracteres.`;
  }
  if (descripcion.length < LARGOS.descripcion.min || descripcion.length > LARGOS.descripcion.max) {
    errores.descripcion = `La descripción debe tener entre ${LARGOS.descripcion.min} y ${LARGOS.descripcion.max} caracteres.`;
  }
  if (proyecto.length < LARGOS.proyecto.min || proyecto.length > LARGOS.proyecto.max) {
    errores.proyecto = `El proyecto debe tener entre ${LARGOS.proyecto.min} y ${LARGOS.proyecto.max} caracteres.`;
  }
  if (!esFechaISOValida(valores.fechaLimite)) {
    errores.fechaLimite = 'Elige una fecha límite válida.';
  } else if (esNuevo && valores.fechaLimite < fechaLocalISO()) {
    errores.fechaLimite = 'La fecha límite no puede ser anterior a hoy.';
  }
  if (!(ESTADOS_ACTIVIDAD as readonly string[]).includes(valores.estado)) {
    errores.estado = 'Selecciona un estado válido.';
  }
  if (!(PRIORIDADES_ACTIVIDAD as readonly string[]).includes(valores.prioridad)) {
    errores.prioridad = 'Selecciona una prioridad válida.';
  }
  return errores;
}

function FormularioSkeleton() {
  return (
    <div className="form-skeleton" role="status" aria-busy="true" aria-label="Cargando actividad">
      <span className="sr-only">Cargando actividad…</span>
      <SkeletonLinea ancho="20%" />
      <Skeleton className="skeleton--titulo" />
      <div className="form-layout">
        <div className="panel panel--skeleton">
          <SkeletonLinea ancho="35%" />
          <Skeleton className="skeleton--campo" />
          <Skeleton className="skeleton--campo" />
          <Skeleton className="skeleton--campo" />
        </div>
        <div className="panel panel--skeleton">
          <SkeletonLinea ancho="55%" />
          <SkeletonLinea ancho="85%" />
          <SkeletonLinea ancho="70%" />
        </div>
      </div>
    </div>
  );
}

function FormularioActividad({
  modo,
  id,
}: {
  modo: 'crear' | 'editar';
  id?: string;
}) {
  const esEdicion = modo === 'editar';
  const navigate = useNavigate();
  const { notify } = useToast();
  usePageTitle(esEdicion ? 'Editar actividad' : 'Nueva actividad');

  const consulta = useActividad(esEdicion ? (id ?? '') : '');
  const crear = useCrearActividad();
  const actualizar = useActualizarActividad();

  const [valores, setValores] = useState<ValoresFormulario>(valoresIniciales);
  const [erroresCampo, setErroresCampo] = useState<ErroresCampo>({});
  const idInicializado = useRef<string | null>(null);

  useEffect(() => {
    if (!esEdicion || !consulta.data) return;
    const actividad = consulta.data.data;
    if (idInicializado.current === actividad.id) return;
    idInicializado.current = actividad.id;
    setValores(valoresDesdeActividad(actividad));
    setErroresCampo({});
  }, [esEdicion, consulta.data]);

  const mutacionActiva = esEdicion ? actualizar : crear;
  const guardando = mutacionActiva.isPending;
  const errorMutacion = mutacionActiva.error;

  const errorServidorCampo = useMemo<ErroresCampo>(() => {
    if (!isApiError(errorMutacion)) return {};
    const mapa: ErroresCampo = {};
    for (const detalle of errorMutacion.details) {
      if ((CAMPOS as readonly string[]).includes(detalle.field)) {
        mapa[detalle.field as CampoFormulario] = detalle.message;
      }
    }
    return mapa;
  }, [errorMutacion]);

  const reiniciarMutacion = () => {
    if (crear.isError) crear.reset();
    if (actualizar.isError) actualizar.reset();
  };

  const actualizarCampo = <C extends CampoFormulario>(campo: C, valor: ValoresFormulario[C]) => {
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
    setErroresCampo((actuales) => {
      if (!actuales[campo]) return actuales;
      const copia = { ...actuales };
      delete copia[campo];
      return copia;
    });
    if (errorMutacion) reiniciarMutacion();
  };

  const mensajeCampo = (campo: CampoFormulario): string | undefined =>
    erroresCampo[campo] ?? errorServidorCampo[campo];

  const enviar = (input: ActividadInput) => {
    const callbacks = {
      onSuccess: (respuesta: { data: Actividad }) => {
        notify({
          tone: 'success',
          title: esEdicion ? 'Cambios guardados' : 'Actividad creada',
          description: esEdicion
            ? 'La ficha y el listado ya reflejan la versión actualizada.'
            : 'Ya forma parte de tu tablero y del listado de actividades.',
        });
        navigate(`/actividades/${respuesta.data.id}`, { replace: esEdicion });
      },
    };

    if (esEdicion && id) actualizar.mutate({ id, input }, callbacks);
    else crear.mutate(input, callbacks);
  };

  const manejarEnvio = (evento?: FormEvent<HTMLFormElement>) => {
    evento?.preventDefault();
    if (guardando) return;

    reiniciarMutacion();
    const errores = validarFormulario(valores, !esEdicion);
    setErroresCampo(errores);

    const primerCampoInvalido = CAMPOS.find((campo) => errores[campo]);
    if (primerCampoInvalido) {
      document.getElementById(primerCampoInvalido)?.focus();
      return;
    }

    enviar({
      titulo: valores.titulo.trim(),
      descripcion: valores.descripcion.trim(),
      proyecto: valores.proyecto.trim(),
      estado: valores.estado,
      prioridad: valores.prioridad,
      fechaLimite: valores.fechaLimite,
    });
  };

  const enlaceVolver = esEdicion && id ? `/actividades/${id}` : '/actividades';

  if (esEdicion && consulta.isPending) {
    return (
      <div className="page">
        <FormularioSkeleton />
      </div>
    );
  }

  if (esEdicion && consulta.isError) {
    const noEncontrada = isApiError(consulta.error) && consulta.error.status === 404;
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
            titulo={noEncontrada ? 'No encontramos la actividad que quieres editar' : undefined}
            descripcion={
              noEncontrada
                ? 'Es posible que haya sido eliminada. Vuelve al listado y elige otra actividad.'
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

  if (esEdicion && !consulta.data) {
    return (
      <div className="page">
        <Link to="/actividades" className="back-link">
          <ArrowLeft size={16} aria-hidden /> Volver a actividades
        </Link>
        <div className="panel">
          <EmptyState
            titulo="No hay datos para editar"
            descripcion="La actividad solicitada no devolvió información. Vuelve al listado e inténtalo de nuevo."
            accion={
              <Link to="/actividades" className="btn btn--secondary btn--md">
                Volver al listado
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const errorTitulo = mensajeCampo('titulo');
  const errorDescripcion = mensajeCampo('descripcion');
  const errorProyecto = mensajeCampo('proyecto');
  const errorFechaLimite = mensajeCampo('fechaLimite');

  return (
    <div className="page">
      <Link to={enlaceVolver} className="back-link">
        <ArrowLeft size={16} aria-hidden /> {esEdicion ? 'Volver al detalle' : 'Volver a actividades'}
      </Link>

      <header className="page-header">
        <div className="page-header__main">
          <p className="eyebrow">{esEdicion ? 'Editar actividad' : 'Nueva actividad'}</p>
          <h1 className="page-title">
            {esEdicion ? (
              <>
                Ajusta los detalles <em>sin perder el hilo.</em>
              </>
            ) : (
              <>
                Crea una actividad <em>con todo el contexto.</em>
              </>
            )}
          </h1>
          <p className="page-lead">
            {esEdicion
              ? 'Actualiza la información y guarda los cambios. El formulario y la API validan los mismos campos.'
              : 'Define qué hay que hacer, para qué proyecto y cuándo vence. Los campos se validan en el navegador y en el servidor.'}
          </p>
        </div>
      </header>

      <div className="form-layout">
        <form className="panel form-card" onSubmit={manejarEnvio} noValidate aria-label="Formulario de actividad">
          <header className="form-card__header">
            <h2>Datos de la actividad</h2>
            <p>Todos los campos son obligatorios.</p>
          </header>

          {errorMutacion && (
            <ErrorState
              compact
              error={errorMutacion}
              onRetry={() => manejarEnvio()}
              retrying={guardando}
            />
          )}

          <div className="form-grid">
            <div className="form-field form-field--full">
              <div className="form-field__label-row">
                <label htmlFor="titulo">Título</label>
                <span className={`char-counter ${valores.titulo.length > LARGOS.titulo.max ? 'is-over' : ''}`}>
                  {valores.titulo.length}/{LARGOS.titulo.max}
                </span>
              </div>
              <input
                id="titulo"
                name="titulo"
                type="text"
                value={valores.titulo}
                onChange={(evento) => actualizarCampo('titulo', evento.target.value)}
                placeholder="Ej. Preparar la demo del módulo de actividades"
                autoComplete="off"
                aria-invalid={Boolean(errorTitulo) || undefined}
                aria-describedby={errorTitulo ? 'titulo-error titulo-hint' : 'titulo-hint'}
                className={errorTitulo ? 'input--error' : ''}
              />
              <p id="titulo-hint" className="field-hint">
                Entre 5 y 80 caracteres. Debe ser distinto de otras actividades del mismo proyecto.
              </p>
              {errorTitulo && (
                <p id="titulo-error" className="field-error" role="alert">
                  {errorTitulo}
                </p>
              )}
            </div>

            <div className="form-field form-field--full">
              <div className="form-field__label-row">
                <label htmlFor="descripcion">Descripción</label>
                <span className={`char-counter ${valores.descripcion.length > LARGOS.descripcion.max ? 'is-over' : ''}`}>
                  {valores.descripcion.length}/{LARGOS.descripcion.max}
                </span>
              </div>
              <textarea
                id="descripcion"
                name="descripcion"
                rows={4}
                value={valores.descripcion}
                onChange={(evento) => actualizarCampo('descripcion', evento.target.value)}
                placeholder="¿En qué consiste la actividad y qué resultado se espera?"
                aria-invalid={Boolean(errorDescripcion) || undefined}
                aria-describedby={errorDescripcion ? 'descripcion-error descripcion-hint' : 'descripcion-hint'}
                className={errorDescripcion ? 'input--error' : ''}
              />
              <p id="descripcion-hint" className="field-hint">
                Entre 10 y 500 caracteres.
              </p>
              {errorDescripcion && (
                <p id="descripcion-error" className="field-error" role="alert">
                  {errorDescripcion}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="proyecto">Proyecto</label>
              <input
                id="proyecto"
                name="proyecto"
                type="text"
                list="proyectos-sugeridos"
                value={valores.proyecto}
                onChange={(evento) => actualizarCampo('proyecto', evento.target.value)}
                placeholder="Elige o escribe un proyecto"
                autoComplete="off"
                aria-invalid={Boolean(errorProyecto) || undefined}
                aria-describedby={errorProyecto ? 'proyecto-error' : undefined}
                className={errorProyecto ? 'input--error' : ''}
              />
              <datalist id="proyectos-sugeridos">
                {PROYECTOS_SUGERIDOS.map((proyecto) => (
                  <option key={proyecto} value={proyecto} />
                ))}
              </datalist>
              {errorProyecto && (
                <p id="proyecto-error" className="field-error" role="alert">
                  {errorProyecto}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="fechaLimite">Fecha límite</label>
              <input
                id="fechaLimite"
                name="fechaLimite"
                type="date"
                value={valores.fechaLimite}
                min={esEdicion ? undefined : fechaLocalISO()}
                onChange={(evento) => actualizarCampo('fechaLimite', evento.target.value)}
                aria-invalid={Boolean(errorFechaLimite) || undefined}
                aria-describedby={errorFechaLimite ? 'fechaLimite-error' : undefined}
                className={errorFechaLimite ? 'input--error' : ''}
              />
              {errorFechaLimite && (
                <p id="fechaLimite-error" className="field-error" role="alert">
                  {errorFechaLimite}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="estado">Estado</label>
              <div className="select-wrap">
                <select
                  id="estado"
                  name="estado"
                  value={valores.estado}
                  onChange={(evento) => actualizarCampo('estado', evento.target.value as EstadoActividad)}
                >
                  {ESTADOS_ACTIVIDAD.map((estado) => (
                    <option key={estado} value={estado}>
                      {ETIQUETAS_ESTADO[estado]}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="prioridad">Prioridad</label>
              <div className="select-wrap">
                <select
                  id="prioridad"
                  name="prioridad"
                  value={valores.prioridad}
                  onChange={(evento) =>
                    actualizarCampo('prioridad', evento.target.value as PrioridadActividad)
                  }
                >
                  {PRIORIDADES_ACTIVIDAD.map((prioridad) => (
                    <option key={prioridad} value={prioridad}>
                      {ETIQUETAS_PRIORIDAD_CORTA[prioridad]}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden />
              </div>
            </div>
          </div>

          <footer className="form-actions">
            <Link to={enlaceVolver} className="btn btn--ghost btn--md">
              Cancelar
            </Link>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={guardando}
              icon={<Save size={17} aria-hidden />}
            >
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear actividad'}
            </Button>
          </footer>
        </form>

        <aside className="form-aside" aria-label="Vista previa y ayuda">
          <section className="panel preview-card" aria-labelledby="titulo-preview">
            <p className="eyebrow">Vista previa</p>
            <h2 id="titulo-preview">Así se verá en tu tablero</h2>
            <div className="preview-card__body">
              <div className="preview-card__badges">
                <EstadoBadge estado={valores.estado} />
                <PrioridadBadge prioridad={valores.prioridad} corta />
              </div>
              <h3>{valores.titulo.trim() || 'Título de la actividad'}</h3>
              <p>
                {valores.descripcion.trim() ||
                  'Aquí aparecerá la descripción que escribas para dar contexto a la entrega.'}
              </p>
              <div className="preview-card__meta">
                <span>
                  <FolderKanban size={15} aria-hidden /> {valores.proyecto.trim() || 'Proyecto'}
                </span>
                <span>
                  <CalendarDays size={15} aria-hidden />{' '}
                  {esFechaISOValida(valores.fechaLimite)
                    ? formatearFechaCorta(valores.fechaLimite)
                    : 'Fecha límite'}
                </span>
              </div>
            </div>
          </section>

          <section className="panel api-note" aria-labelledby="titulo-validacion">
            <span className="panel__icon" aria-hidden>
              <ShieldCheck size={19} />
            </span>
            <div>
              <h2 id="titulo-validacion">Validación en dos capas</h2>
              <p>
                El formulario valida antes de enviar y la API responde <code>422</code> con el
                detalle por campo si algo no cumple el contrato. Un título repetido en el mismo
                proyecto devuelve <code>409</code>.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function NuevaActividadPage() {
  return <FormularioActividad modo="crear" />;
}

export function EditarActividadPage() {
  const { id = '' } = useParams<{ id: string }>();
  return <FormularioActividad key={id} modo="editar" id={id} />;
}
