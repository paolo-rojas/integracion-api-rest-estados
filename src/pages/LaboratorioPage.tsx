import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  Download,
  FlaskConical,
  Inbox,
  LoaderCircle,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
} from 'lucide-react';
import { actividadesApi } from '../api/actividadesApi.ts';
import { getApiConfig } from '../api/httpClient.ts';
import {
  setMockScenario,
  useMockScenario,
  type MockScenario,
} from '../api/mockScenario.ts';
import {
  clearRequestLog,
  useRequestLog,
  type RegistroSolicitud,
} from '../api/requestLog.ts';
import { usePageTitle } from '../hooks/usePageTitle.ts';
import { formatearFechaCorta, formatearHora, pluralizar } from '../lib/format.ts';
import { EstadoBadge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { ErrorState } from '../components/ui/ErrorState.tsx';
import { Skeleton, SkeletonLinea } from '../components/ui/Skeleton.tsx';
import { useToast } from '../components/ui/Toast.tsx';

type TonoEscenario = 'ok' | 'cliente' | 'servidor' | 'especial';

interface EscenarioLab {
  id: MockScenario;
  codigo: string;
  etiqueta: string;
  descripcion: string;
  tono: TonoEscenario;
}

const ESCENARIOS_LAB: EscenarioLab[] = [
  {
    id: 'normal',
    codigo: '200 OK',
    etiqueta: 'Respuesta normal',
    descripcion: 'Datos reales del mock, sin encabezado de falla.',
    tono: 'ok',
  },
  {
    id: 'error-400',
    codigo: '400',
    etiqueta: 'Solicitud inválida',
    descripcion: 'Error de cliente por parámetros inválidos; no se reintenta.',
    tono: 'cliente',
  },
  {
    id: 'error-401',
    codigo: '401',
    etiqueta: 'No autorizado',
    descripcion: 'La solicitud requiere una sesión válida.',
    tono: 'cliente',
  },
  {
    id: 'error-403',
    codigo: '403',
    etiqueta: 'Acceso denegado',
    descripcion: 'La sesión no tiene permisos para este recurso.',
    tono: 'cliente',
  },
  {
    id: 'error-404',
    codigo: '404',
    etiqueta: 'No encontrado',
    descripcion: 'El recurso solicitado no existe en el mock.',
    tono: 'cliente',
  },
  {
    id: 'error-409',
    codigo: '409',
    etiqueta: 'Conflicto',
    descripcion: 'La operación choca con un recurso existente.',
    tono: 'cliente',
  },
  {
    id: 'error-422',
    codigo: '422',
    etiqueta: 'Validación',
    descripcion: 'Devuelve details con un error asociado al campo titulo.',
    tono: 'cliente',
  },
  {
    id: 'error-429',
    codigo: '429',
    etiqueta: 'Demasiadas solicitudes',
    descripcion: 'Incluye Retry-After de 2 s; el cliente lo muestra.',
    tono: 'cliente',
  },
  {
    id: 'error-500',
    codigo: '500',
    etiqueta: 'Error interno',
    descripcion: 'Falla inesperada del servidor; permite reintentar.',
    tono: 'servidor',
  },
  {
    id: 'error-503',
    codigo: '503',
    etiqueta: 'No disponible',
    descripcion: 'Servicio temporalmente caído con Retry-After de 2 s.',
    tono: 'servidor',
  },
  {
    id: 'timeout',
    codigo: 'TIMEOUT',
    etiqueta: 'Sin respuesta a tiempo',
    descripcion: 'El mock espera 12 s; el cliente corta a los 8 s y marca TIEMPO_AGOTADO.',
    tono: 'especial',
  },
  {
    id: 'empty',
    codigo: '200 · []',
    etiqueta: 'Lista vacía',
    descripcion: 'La colección responde sin elementos para mostrar el estado vacío.',
    tono: 'especial',
  },
  {
    id: 'invalid-json',
    codigo: '200 · JSON roto',
    etiqueta: 'Respuesta inválida',
    descripcion: 'El cuerpo no se puede interpretar: RESPUESTA_INVALIDA.',
    tono: 'especial',
  },
];

function escenarioInfo(id: MockScenario): EscenarioLab {
  return ESCENARIOS_LAB.find((escenario) => escenario.id === id) ?? ESCENARIOS_LAB[0]!;
}

function resumenLog(registro: RegistroSolicitud): string {
  if (registro.outcome === 'exito') return 'Éxito';
  if (registro.outcome === 'cancelado') return 'Cancelado';
  return 'Error';
}

function VistaPrevia({
  consulta,
  onReintentar,
}: {
  consulta: ReturnType<typeof useLaboratorioQuery>;
  onReintentar: () => void;
}) {
  if (consulta.isPending) {
    return (
      <div className="lab-preview__loading" role="status" aria-busy="true">
        <span className="lab-preview__loading-title">
          <LoaderCircle size={16} className="icono-girando" aria-hidden /> Esperando respuesta del mock…
        </span>
        <SkeletonLinea ancho="72%" />
        <SkeletonLinea ancho="55%" />
        <div className="lab-preview__loading-rows">
          {Array.from({ length: 3 }, (_, indice) => (
            <div className="lab-preview__loading-row" key={indice}>
              <Skeleton className="skeleton--cuadrado" />
              <div>
                <SkeletonLinea ancho="70%" />
                <SkeletonLinea ancho="42%" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (consulta.isError) {
    return (
      <ErrorState
        compact
        error={consulta.error}
        onRetry={onReintentar}
        retrying={consulta.isFetching}
      />
    );
  }

  const respuesta = consulta.data;
  if (!respuesta || respuesta.data.length === 0) {
    return (
      <EmptyState
        compact
        icono={Inbox}
        titulo="La API respondió sin actividades"
        descripcion="Estado vacío controlado: la vista muestra un mensaje claro, explica por qué no hay datos y ofrece una acción para continuar."
        accion={
          <Link to="/actividades" className="btn btn--secondary btn--sm">
            <ArrowUpRight size={15} aria-hidden /> Abrir el listado completo
          </Link>
        }
      />
    );
  }

  return (
    <div className="lab-preview__result">
      <div className="lab-preview__meta">
        <span className="pill pill--success">HTTP 200</span>
        <span className="meta-text">
          {pluralizar(respuesta.meta.total, 'actividad disponible', 'actividades disponibles')} en la
          API · se muestran {respuesta.data.length}
        </span>
      </div>
      <ul className="lab-preview__list">
        {respuesta.data.map((actividad) => (
          <li key={actividad.id}>
            <Link to={`/actividades/${actividad.id}`} className="lab-preview__item">
              <span className="lab-preview__item-main">
                <strong>{actividad.titulo}</strong>
                <small>
                  {actividad.proyecto} · vence el {formatearFechaCorta(actividad.fechaLimite)}
                </small>
              </span>
              <EstadoBadge estado={actividad.estado} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function useLaboratorioQuery(escenario: MockScenario, ejecucion: number) {
  return useQuery({
    queryKey: ['laboratorio', 'actividades', escenario, ejecucion],
    queryFn: ({ signal }) =>
      actividadesApi.listar({ page: 1, pageSize: 3, sort: 'fechaLimite:asc' }, signal),
    staleTime: 0,
    gcTime: 0,
  });
}

export function LaboratorioPage() {
  usePageTitle('Laboratorio API');
  const { notify } = useToast();
  const escenario = useMockScenario();
  const [ejecucion, setEjecucion] = useState(1);
  const log = useRequestLog();
  const config = getApiConfig();

  const consulta = useLaboratorioQuery(escenario, ejecucion);
  const info = escenarioInfo(escenario);

  const estadoVista = consulta.isPending
    ? { texto: 'Esperando respuesta…', tono: 'espera' }
    : consulta.isError
      ? { texto: 'Error controlado', tono: 'error' }
      : consulta.data && consulta.data.data.length === 0
        ? { texto: 'Estado vacío', tono: 'vacio' }
        : { texto: 'Respuesta exitosa', tono: 'exito' };

  const rutaPrueba = '/api/actividades?page=1&pageSize=3&sort=fechaLimite:asc';

  const seleccionarEscenario = (nuevo: MockScenario) => {
    setMockScenario(nuevo);
    setEjecucion((actual) => actual + 1);
  };

  const reenviar = () => {
    setEjecucion((actual) => actual + 1);
  };

  const restablecer = () => {
    setMockScenario('normal');
    setEjecucion((actual) => actual + 1);
    notify({
      tone: 'info',
      title: 'Escenario restablecido',
      description: 'La app vuelve a trabajar con respuestas normales del mock.',
    });
  };

  const exportarLog = () => {
    if (typeof URL.createObjectURL !== 'function') return;
    const contenido = {
      exportadoEn: new Date().toISOString(),
      escenarioActivo: escenario,
      timeoutClienteMs: config.timeoutMs,
      totalRegistros: log.length,
      registros: log,
    };
    const blob = new Blob([JSON.stringify(contenido, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'mente-api-log.json';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
    notify({
      tone: 'success',
      title: 'Log exportado',
      description: 'Se descargó mente-api-log.json con las últimas solicitudes.',
    });
  };

  const limpiarLog = () => {
    clearRequestLog();
    notify({ tone: 'info', title: 'Historial limpio', description: 'Se borraron las solicitudes registradas en esta sesión.' });
  };

  const totalEscenarios = useMemo(() => ESCENARIOS_LAB.length, []);

  return (
    <div className="page page--lab">
      <header className="page-header">
        <div className="page-header__main">
          <p className="eyebrow">Laboratorio API · {totalEscenarios} escenarios</p>
          <h1 className="page-title">
            Provoca errores <em>sin romper la app.</em>
          </h1>
          <p className="page-lead">
            Elige un escenario para simularlo con el encabezado <code>X-Mock-Scenario</code>. Se
            aplica a las solicitudes de negocio de toda la app y cada llamada queda en el registro.
          </p>
        </div>
        <div className="page-header__actions">
          <Button
            variant="secondary"
            size="md"
            icon={<RotateCcw size={16} aria-hidden />}
            onClick={restablecer}
            disabled={escenario === 'normal'}
          >
            Restablecer a normal
          </Button>
        </div>
      </header>

      <section className={`lab-banner lab-banner--${info.tono}`} aria-live="polite">
        <span className="lab-banner__icon" aria-hidden>
          <FlaskConical size={21} />
        </span>
        <div className="lab-banner__text">
          <strong>
            Escenario activo: {info.etiqueta} <code>{info.codigo}</code>
          </strong>
          <p>
            {escenario === 'normal'
              ? 'Las respuestas llegan sin alteraciones. Elige otro escenario para ver cómo reacciona la interfaz.'
              : `El encabezado X-Mock-Scenario: ${escenario} viaja en las solicitudes de negocio. /api/salud queda fuera para seguir monitoreando el servidor.`}
          </p>
        </div>
        {escenario !== 'normal' && (
          <Button variant="secondary" size="sm" icon={<RotateCcw size={15} aria-hidden />} onClick={restablecer}>
            Restablecer
          </Button>
        )}
      </section>

      <section className="panel lab-scenarios" aria-labelledby="titulo-escenarios">
        <header className="panel__header">
          <div className="panel__title-group">
            <span className="panel__icon" aria-hidden>
              <FlaskConical size={19} />
            </span>
            <div>
              <h2 id="titulo-escenarios">1. Elige un escenario</h2>
              <p>Al seleccionarlo se aplica a toda la app y se ejecuta una solicitud de prueba.</p>
            </div>
          </div>
        </header>
        <div className="scenario-grid" role="group" aria-label="Escenarios de error disponibles">
          {ESCENARIOS_LAB.map((item) => {
            const activo = item.id === escenario;
            return (
              <button
                key={item.id}
                type="button"
                className={`scenario-card ${activo ? 'scenario-card--activo' : ''}`}
                onClick={() => seleccionarEscenario(item.id)}
                aria-pressed={activo}
              >
                <span className={`scenario-card__code scenario-card__code--${item.tono}`}>{item.codigo}</span>
                <span className="scenario-card__body">
                  <strong>{item.etiqueta}</strong>
                  <small>{item.descripcion}</small>
                </span>
                <span className="scenario-card__check" aria-hidden>
                  {activo && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="lab-workspace">
        <section className="panel lab-preview" aria-labelledby="titulo-preview-lab">
          <header className="panel__header">
            <div className="panel__title-group">
              <span className="panel__icon" aria-hidden>
                <Play size={19} />
              </span>
              <div>
                <h2 id="titulo-preview-lab">2. Respuesta en pantalla</h2>
                <p>Así reacciona la vista del listado ante el escenario activo.</p>
              </div>
            </div>
            <div className="lab-preview__actions">
              <span className={`state-chip state-chip--${estadoVista.tono}`}>{estadoVista.texto}</span>
              <Button
                variant="secondary"
                size="sm"
                icon={<RotateCcw size={15} aria-hidden />}
                onClick={reenviar}
                loading={consulta.isFetching}
              >
                Reenviar
              </Button>
            </div>
          </header>
          <div className="lab-preview__body" aria-live="polite">
            <VistaPrevia consulta={consulta} onReintentar={reenviar} />
          </div>
        </section>

        <section className="panel lab-request" aria-labelledby="titulo-solicitud">
          <header className="panel__header">
            <div className="panel__title-group">
              <span className="panel__icon" aria-hidden>
                <Terminal size={19} />
              </span>
              <div>
                <h2 id="titulo-solicitud">Solicitud de prueba</h2>
                <p>Lo que el cliente envía al API mock.</p>
              </div>
            </div>
          </header>
          <dl className="request-card">
            <div>
              <dt>Método</dt>
              <dd>
                <span className="method-badge method-badge--get">GET</span>
              </dd>
            </div>
            <div>
              <dt>Ruta</dt>
              <dd>
                <code>{rutaPrueba}</code>
              </dd>
            </div>
            <div>
              <dt>Escenario</dt>
              <dd>
                {escenario === 'normal' ? (
                  <span className="meta-text">Sin encabezado de falla</span>
                ) : (
                  <code>X-Mock-Scenario: {escenario}</code>
                )}
              </dd>
            </div>
            <div>
              <dt>Timeout del cliente</dt>
              <dd>
                <code>{config.timeoutMs} ms</code>
              </dd>
            </div>
            <div>
              <dt>Respuesta esperada</dt>
              <dd>
                <code>{info.codigo}</code> · {info.etiqueta}
              </dd>
            </div>
          </dl>
          <p className="panel__footnote">
            <code>GET /api/salud</code> nunca recibe el encabezado, por eso el indicador lateral sigue
            reflejando el estado real del servidor.
          </p>
        </section>
      </div>

      <section className="panel lab-log" aria-labelledby="titulo-log">
        <header className="panel__header">
          <div className="panel__title-group">
            <span className="panel__icon" aria-hidden>
              <Terminal size={19} />
            </span>
            <div>
              <h2 id="titulo-log">Registro de solicitudes</h2>
              <p>
                Últimas 60 solicitudes de esta sesión, de la más reciente a la más antigua. Listo para
                adjuntar como evidencia.
              </p>
            </div>
          </div>
          <div className="lab-log__actions">
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 size={15} aria-hidden />}
              onClick={limpiarLog}
              disabled={log.length === 0}
            >
              Limpiar
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={15} aria-hidden />}
              onClick={exportarLog}
              disabled={log.length === 0}
            >
              Exportar JSON
            </Button>
          </div>
        </header>

        {log.length === 0 ? (
          <EmptyState
            compact
            icono={Terminal}
            titulo="Aún no hay solicitudes registradas"
            descripcion="Ejecuta un escenario para ver aquí el método, la ruta, el estado HTTP, la duración, el código de error y el requestId."
          />
        ) : (
          <div className="log-table-wrap">
            <table className="log-table">
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  <th scope="col">Método</th>
                  <th scope="col">Ruta</th>
                  <th scope="col">Escenario</th>
                  <th scope="col">HTTP</th>
                  <th scope="col">Duración</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">requestId</th>
                </tr>
              </thead>
              <tbody>
                {log.map((registro) => (
                  <tr key={registro.id} className={`log-row log-row--${registro.outcome}`}>
                    <td>
                      <code>{formatearHora(registro.timestamp)}</code>
                    </td>
                    <td>
                      <span className={`method-badge method-badge--${registro.method.toLowerCase()}`}>
                        {registro.method}
                      </span>
                    </td>
                    <td>
                      <code className="log-path">{registro.path}</code>
                    </td>
                    <td>
                      {registro.scenario ? (
                        <code>{registro.scenario}</code>
                      ) : (
                        <span className="meta-text">normal</span>
                      )}
                    </td>
                    <td>
                      <span className={`status-badge status-badge--${registro.outcome}`}>
                        {registro.status ?? '—'}
                      </span>
                    </td>
                    <td className="log-duration">{registro.durationMs} ms</td>
                    <td>
                      <span className={`outcome outcome--${registro.outcome}`}>
                        {registro.outcome === 'exito' && <CircleCheck size={14} aria-hidden />}
                        {resumenLog(registro)}
                      </span>
                      {registro.code && <code className="log-code">{registro.code}</code>}
                    </td>
                    <td>
                      <code className="log-request-id">{registro.requestId}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
