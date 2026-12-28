import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.tsx';
import { ActividadesPage } from './pages/ActividadesPage.tsx';
import { DetallePage } from './pages/DetallePage.tsx';
import { EditarActividadPage, NuevaActividadPage } from './pages/FormularioActividadPage.tsx';
import { LaboratorioPage } from './pages/LaboratorioPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ResumenPage } from './pages/ResumenPage.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<ResumenPage />} />
        <Route path="actividades" element={<ActividadesPage />} />
        <Route path="actividades/nueva" element={<NuevaActividadPage />} />
        <Route path="actividades/:id" element={<DetallePage />} />
        <Route path="actividades/:id/editar" element={<EditarActividadPage />} />
        <Route path="laboratorio" element={<LaboratorioPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
