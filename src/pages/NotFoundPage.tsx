import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, FlaskConical } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle.ts';

export function NotFoundPage() {
  usePageTitle('Página no encontrada');
  return (
    <div className="page">
      <div className="panel not-found">
        <span className="not-found__icon" aria-hidden>
          <Compass size={32} />
        </span>
        <p className="eyebrow">Error 404 · Ruta no encontrada</p>
        <h1 className="page-title">
          Esta página <em>no existe.</em>
        </h1>
        <p className="page-lead">
          El enlace puede estar incompleto o la vista cambió de lugar. Vuelve al resumen o revisa tus
          actividades; la API sigue disponible desde el laboratorio.
        </p>
        <div className="button-row">
          <Link to="/" className="btn btn--primary btn--md">
            <ArrowLeft size={17} aria-hidden /> Volver al resumen
          </Link>
          <Link to="/actividades" className="btn btn--secondary btn--md">
            Ver actividades
          </Link>
          <Link to="/laboratorio" className="btn btn--ghost btn--md">
            <FlaskConical size={16} aria-hidden /> Laboratorio API
          </Link>
        </div>
      </div>
    </div>
  );
}
