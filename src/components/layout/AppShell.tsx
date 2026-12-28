import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  ExternalLink,
  FileJson,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react';
import { useSalud } from '../../hooks/useActividades.ts';
import { useMockScenario } from '../../api/mockScenario.ts';

function BrandMark() {
  return (
    <span className="brand__mark" aria-hidden>
      <svg viewBox="0 0 48 48" width="34" height="34" fill="none">
        <rect width="48" height="48" rx="13" fill="#F6F1E7" />
        <path
          d="M11 34V15.5c0-1.1 1.3-1.6 2-.7L25 28.4l11-13.6c.7-.9 2-.4 2 .7V34"
          stroke="#13231d"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="37" cy="34" r="3.2" fill="#F0784D" />
      </svg>
    </span>
  );
}

const NAV_PRINCIPAL = [
  { to: '/', label: 'Resumen', icon: LayoutDashboard, end: true },
  { to: '/actividades', label: 'Actividades', icon: ListChecks, end: false },
  { to: '/laboratorio', label: 'Laboratorio API', icon: FlaskConical, end: true, badge: 'MOCK' },
] as const;

export function AppShell() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const location = useLocation();
  const salud = useSalud();
  const escenarioMock = useMockScenario();
  const queryClient = useQueryClient();
  const primerEscenario = useRef(true);

  // Al cambiar el escenario del laboratorio, los datos de negocio en caché quedan
  // obsoletos: al volver a una vista se vuelven a pedir con el nuevo encabezado.
  useEffect(() => {
    if (primerEscenario.current) {
      primerEscenario.current = false;
      return;
    }
    void queryClient.invalidateQueries({
      predicate: (query) => {
        const clave = query.queryKey[0];
        return clave !== 'salud' && clave !== 'laboratorio';
      },
    });
  }, [escenarioMock, queryClient]);

  useEffect(() => {
    setMenuAbierto(false);
    if (import.meta.env.MODE !== 'test') window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuAbierto) return;
    const alPulsarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setMenuAbierto(false);
    };
    document.addEventListener('keydown', alPulsarTecla);
    return () => document.removeEventListener('keydown', alPulsarTecla);
  }, [menuAbierto]);

  const estadoApi = salud.isPending ? 'checking' : salud.isSuccess ? 'ok' : 'down';
  const etiquetaSalud =
    estadoApi === 'checking'
      ? 'Comprobando API…'
      : estadoApi === 'ok'
        ? 'API operativa'
        : 'API sin conexión';
  const detalleSalud =
    estadoApi === 'ok' && salud.data
      ? `v${salud.data.data.version} · entorno ${salud.data.data.entorno}`
      : estadoApi === 'down'
        ? 'Revisa que el servidor mock esté activo'
        : 'Consultando /api/salud';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido-principal">
        Saltar al contenido principal
      </a>

      <header className="mobile-bar">
        <NavLink to="/" className="brand brand--mobile" aria-label="Mente, ir al resumen">
          <BrandMark />
          <span className="brand__text">
            <strong>Mente</strong>
            <small>Programa Formativo 2026</small>
          </span>
        </NavLink>
        <div className="mobile-bar__actions">
          <span className={`status-dot status-dot--${estadoApi}`} title={etiquetaSalud} aria-label={etiquetaSalud} />
          <button
            type="button"
            className="icon-btn icon-btn--dark"
            onClick={() => setMenuAbierto(true)}
            aria-label="Abrir menú de navegación"
            aria-expanded={menuAbierto}
            aria-controls="navegacion-lateral"
          >
            <Menu size={22} aria-hidden />
          </button>
        </div>
      </header>

      {menuAbierto && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Cerrar menú de navegación"
          onClick={() => setMenuAbierto(false)}
        />
      )}

      <aside
        id="navegacion-lateral"
        className={`sidebar ${menuAbierto ? 'sidebar--abierta' : ''}`}
        aria-label="Barra lateral"
      >
        <div className="sidebar__top">
          <NavLink to="/" className="brand" aria-label="Mente, ir al resumen">
            <BrandMark />
            <span className="brand__text">
              <strong>Mente</strong>
              <small>Programa Formativo 2026</small>
            </span>
          </NavLink>
          <button
            type="button"
            className="icon-btn icon-btn--dark sidebar__close"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú de navegación"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="Navegación principal">
          <p className="sidebar__label">Espacio de trabajo</p>
          {NAV_PRINCIPAL.map((item) => {
            const Icono = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link--activo' : ''}`}
              >
                <Icono size={19} strokeWidth={1.9} aria-hidden />
                <span>{item.label}</span>
                {'badge' in item && item.badge && <em className="nav-link__badge">{item.badge}</em>}
              </NavLink>
            );
          })}

          <p className="sidebar__label sidebar__label--separada">Recursos</p>
          <a className="nav-link" href="/api/docs" target="_blank" rel="noreferrer">
            <BookOpen size={19} strokeWidth={1.9} aria-hidden />
            <span>Documentación API</span>
            <ExternalLink size={14} className="nav-link__external" aria-hidden />
          </a>
          <a className="nav-link" href="/api/openapi.yaml" target="_blank" rel="noreferrer">
            <FileJson size={19} strokeWidth={1.9} aria-hidden />
            <span>Contrato OpenAPI</span>
            <ExternalLink size={14} className="nav-link__external" aria-hidden />
          </a>
        </nav>

        <div className="sidebar__bottom">
          <button
            type="button"
            className={`api-status api-status--${estadoApi}`}
            onClick={() => void salud.refetch()}
            aria-label={`${etiquetaSalud}. Pulsa para volver a comprobar.`}
            title="Volver a comprobar /api/salud"
          >
            <span className="api-status__dot" aria-hidden />
            <span className="api-status__text">
              <strong>{etiquetaSalud}</strong>
              <small>{detalleSalud}</small>
            </span>
            <RefreshCw
              size={14}
              className={salud.isFetching ? 'icono-girando' : ''}
              aria-hidden
            />
          </button>

          <div className="profile-card">
            <span className="profile-card__avatar" aria-hidden>
              LP
            </span>
            <span className="profile-card__text">
              <strong>Leonardo P.</strong>
              <small>Estudiante · Mente 2026</small>
            </span>
          </div>

          <p className="sidebar__footnote">Entregable v1.0.0 · React + TypeScript</p>
        </div>
      </aside>

      <div className="app-content">
        <main id="contenido-principal" className="app-main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
