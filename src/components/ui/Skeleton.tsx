export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden />;
}

export function SkeletonLinea({ ancho = '100%' }: { ancho?: string }) {
  return <span className="skeleton skeleton--linea" style={{ width: ancho }} aria-hidden />;
}
