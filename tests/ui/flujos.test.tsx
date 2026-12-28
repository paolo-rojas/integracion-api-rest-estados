import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { setApiConfig } from '../../src/api/httpClient.ts';
import { setMockScenario } from '../../src/api/mockScenario.ts';
import { getRequestLog } from '../../src/api/requestLog.ts';
import { iniciarServidorPrueba, type ServidorPrueba } from '../helpers/testServer.ts';
import { renderApp } from '../helpers/renderApp.tsx';

let servidor: ServidorPrueba;

const TITULO_NUEVO = 'Actividad creada desde la interfaz';
const TITULO_EDITADO = 'Actividad creada desde la interfaz (editada)';
const DESCRIPCION_NUEVA = 'Descripción creada por la prueba de integración de la interfaz.';
const PROYECTO_MENTE = 'Programa Formativo Mente 2026';

beforeAll(async () => {
  servidor = await iniciarServidorPrueba({ faultTimeoutMs: 160 });
});

afterAll(async () => {
  await servidor.cerrar();
});

beforeEach(() => {
  setApiConfig({ baseUrl: servidor.baseUrl, timeoutMs: 1200 });
});

afterEach(() => {
  setMockScenario('normal');
});

type Usuario = ReturnType<typeof userEvent.setup>;

async function llenarFormulario(
  usuario: Usuario,
  datos: {
    titulo: string;
    descripcion: string;
    proyecto: string;
    fechaLimite: string;
    estado?: 'pendiente' | 'en_progreso' | 'completada';
    prioridad?: 'alta' | 'media' | 'baja';
  },
) {
  const inputTitulo = await screen.findByLabelText('Título');
  await usuario.type(inputTitulo, datos.titulo);
  await usuario.type(screen.getByLabelText('Descripción'), datos.descripcion);

  const inputProyecto = screen.getByLabelText('Proyecto');
  await usuario.clear(inputProyecto);
  await usuario.type(inputProyecto, datos.proyecto);

  fireEvent.change(screen.getByLabelText('Fecha límite'), {
    target: { value: datos.fechaLimite },
  });
  if (datos.estado) await usuario.selectOptions(screen.getByLabelText('Estado'), datos.estado);
  if (datos.prioridad) await usuario.selectOptions(screen.getByLabelText('Prioridad'), datos.prioridad);
}

function textoDeTabla(region: HTMLElement): string[] {
  return within(region)
    .getAllByRole('row')
    .map((fila) => fila.textContent ?? '');
}

describe('UI · flujos funcionales contra la API real', () => {
  it('pagina, filtra por estado, busca con debounce y limpia filtros', async () => {
    const { usuario } = renderApp('/actividades');

    expect(await screen.findByText('Integrar autenticación con el API del portal')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 1–6 de 14');

    await usuario.click(screen.getByRole('button', { name: 'Página 2' }));
    await waitFor(() =>
      expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 7–12 de 14'),
    );
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(
      screen.queryByText('Integrar autenticación con el API del portal'),
    ).not.toBeInTheDocument();

    await usuario.selectOptions(screen.getByLabelText('Estado'), 'completada');
    await waitFor(() => expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 1–3 de 3'));
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('Corregir mensajes de error 422 en formularios')).toBeInTheDocument();
    expect(
      screen.queryByText('Integrar autenticación con el API del portal'),
    ).not.toBeInTheDocument();

    await waitFor(() => {
      expect(
        getRequestLog().some(
          (registro) =>
            registro.method === 'GET' &&
            registro.path.includes('/actividades') &&
            registro.path.includes('estado=completada') &&
            !registro.path.includes('page=2'),
        ),
      ).toBe(true);
    });

    await usuario.type(screen.getByLabelText('Buscar'), 'no-existe-xyz');
    expect(
      await screen.findByText('Sin resultados para tu búsqueda', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(
        getRequestLog().some(
          (registro) =>
            registro.method === 'GET' &&
            registro.path.includes('q=no-existe-xyz') &&
            registro.path.includes('estado=completada') &&
            registro.status === 200,
        ),
      ).toBe(true);
    });

    const botonesLimpiar = screen.getAllByRole('button', { name: /Limpiar filtros/i });
    await usuario.click(botonesLimpiar[0]!);

    expect(await screen.findByText('Integrar autenticación con el API del portal')).toBeInTheDocument();
    expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 1–6 de 14');
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.getByLabelText('Buscar')).toHaveValue('');
    expect(screen.getByLabelText('Estado')).toHaveValue('');
  });

  it('crea una actividad, la edita, cambia su estado y la elimina (POST, GET, PUT, PATCH y DELETE)', async () => {
    const { usuario } = renderApp('/actividades/nueva');

    expect(
      await screen.findByRole('heading', { level: 1, name: /Crea una actividad/i }),
    ).toBeInTheDocument();

    await llenarFormulario(usuario, {
      titulo: TITULO_NUEVO,
      descripcion: DESCRIPCION_NUEVA,
      proyecto: PROYECTO_MENTE,
      fechaLimite: '2027-01-15',
      estado: 'pendiente',
      prioridad: 'media',
    });

    await usuario.click(screen.getByRole('button', { name: 'Crear actividad' }));

    expect(await screen.findByRole('heading', { level: 1, name: TITULO_NUEVO })).toBeInTheDocument();
    expect(await screen.findByText('Actividad creada')).toBeInTheDocument();
    expect(screen.getByText('act-015')).toBeInTheDocument();
    await waitFor(() => {
      expect(
        getRequestLog().some(
          (registro) =>
            registro.method === 'POST' && registro.path === '/actividades' && registro.status === 201,
        ),
      ).toBe(true);
    });

    await usuario.click(screen.getByRole('link', { name: /Editar/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /Ajusta los detalles/i }),
    ).toBeInTheDocument();

    const inputTitulo = await screen.findByLabelText('Título');
    await waitFor(() => expect(inputTitulo).toHaveValue(TITULO_NUEVO));
    await usuario.clear(inputTitulo);
    await usuario.type(inputTitulo, TITULO_EDITADO);
    await usuario.selectOptions(screen.getByLabelText('Estado'), 'completada');
    await usuario.selectOptions(screen.getByLabelText('Prioridad'), 'alta');
    await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: TITULO_EDITADO }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
    await waitFor(() => {
      expect(
        getRequestLog().some(
          (registro) =>
            registro.method === 'PUT' &&
            registro.path === '/actividades/act-015' &&
            registro.status === 200,
        ),
      ).toBe(true);
    });

    const grupoEstados = screen.getByRole('group', { name: 'Cambiar estado de la actividad' });
    const botonEnProgreso = within(grupoEstados).getByRole('button', { name: /En progreso/ });
    await usuario.click(botonEnProgreso);

    expect(await screen.findByText('Estado actualizado')).toBeInTheDocument();
    await waitFor(() => expect(botonEnProgreso).toHaveAttribute('aria-pressed', 'true'));
    expect(
      within(grupoEstados).getByRole('button', { name: /Completada/ }),
    ).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => {
      expect(
        getRequestLog().some(
          (registro) =>
            registro.method === 'PATCH' &&
            registro.path === '/actividades/act-015/estado' &&
            registro.status === 200,
        ),
      ).toBe(true);
    });

    await usuario.click(screen.getByRole('button', { name: 'Eliminar' }));
    const dialogo = await screen.findByRole('dialog', { name: '¿Eliminar esta actividad?' });
    expect(within(dialogo).getByText(TITULO_EDITADO, { exact: false })).toBeInTheDocument();
    await usuario.click(within(dialogo).getByRole('button', { name: /Sí, eliminar/i }));

    expect(await screen.findByText('Actividad eliminada')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: /Todo lo que tienes/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Mostrando/)).toHaveTextContent('Mostrando 1–6 de 14');
    expect(screen.queryByText(TITULO_EDITADO)).not.toBeInTheDocument();
    await waitFor(() => {
      expect(
        getRequestLog().some(
          (registro) =>
            registro.method === 'DELETE' &&
            registro.path === '/actividades/act-015' &&
            registro.status === 204,
        ),
      ).toBe(true);
    });
  });

  it('muestra el 422 de la API por campo, conserva lo escrito y registra una sola solicitud', async () => {
    setMockScenario('error-422');
    const { usuario } = renderApp('/actividades/nueva');

    const titulo = 'Actividad que el servidor rechazará';
    await llenarFormulario(usuario, {
      titulo,
      descripcion: DESCRIPCION_NUEVA,
      proyecto: PROYECTO_MENTE,
      fechaLimite: '2027-01-15',
    });

    await usuario.click(screen.getByRole('button', { name: 'Crear actividad' }));

    expect(
      (await screen.findAllByText('El título ya está reservado por el servidor.')).length,
    ).toBeGreaterThan(0);
    expect((await screen.findAllByText('HTTP 422')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('VALIDACION_FALLIDA').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Revisa los datos enviados').length).toBeGreaterThan(0);

    expect(screen.getByLabelText('Título')).toHaveValue(titulo);
    expect(screen.getByLabelText('Descripción')).toHaveValue(DESCRIPCION_NUEVA);

    const solicitudesPost = getRequestLog().filter(
      (registro) => registro.method === 'POST' && registro.path === '/actividades',
    );
    expect(solicitudesPost).toHaveLength(1);
    expect(solicitudesPost[0]).toMatchObject({
      status: 422,
      outcome: 'error',
      code: 'VALIDACION_FALLIDA',
      scenario: 'error-422',
    });
  });

  it('muestra el 409 real del servidor cuando el título ya existe en el mismo proyecto', async () => {
    const { usuario } = renderApp('/actividades/nueva');

    await llenarFormulario(usuario, {
      titulo: 'Integrar autenticación con el API del portal',
      descripcion: DESCRIPCION_NUEVA,
      proyecto: 'Portal del Estudiante',
      fechaLimite: '2027-01-15',
    });

    await usuario.click(screen.getByRole('button', { name: 'Crear actividad' }));

    expect(
      (await screen.findAllByText('Usa un título distinto dentro de este proyecto.')).length,
    ).toBeGreaterThan(0);
    expect((await screen.findAllByText('HTTP 409')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('ACTIVIDAD_DUPLICADA').length).toBeGreaterThan(0);
    expect(screen.getByText('Ya existe una actividad con ese título en el proyecto.')).toBeInTheDocument();
    // El formulario sigue en /actividades/nueva y no se creó ninguna actividad.
    expect(screen.getByRole('heading', { level: 1, name: /Crea una actividad/i })).toBeInTheDocument();

    const solicitudesPost = getRequestLog().filter(
      (registro) => registro.method === 'POST' && registro.path === '/actividades',
    );
    expect(solicitudesPost).toHaveLength(1);
    expect(solicitudesPost[0]).toMatchObject({
      status: 409,
      outcome: 'error',
      code: 'ACTIVIDAD_DUPLICADA',
    });
  });

  it('en el laboratorio aplica escenarios a toda la app, actualiza la vista previa y alimenta el registro', async () => {
    const { usuario } = renderApp('/laboratorio');

    expect(
      await screen.findByRole('heading', { level: 1, name: /Provoca errores/i }),
    ).toBeInTheDocument();

    const vistaPrevia = screen.getByRole('region', { name: '2. Respuesta en pantalla' });
    const registro = screen.getByRole('region', { name: 'Registro de solicitudes' });

    expect(await within(vistaPrevia).findByText(/14 actividades disponibles/)).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /Error interno/ }));
    expect(await within(vistaPrevia).findByRole('alert')).toBeInTheDocument();
    expect(within(vistaPrevia).getAllByText('HTTP 500').length).toBeGreaterThan(0);
    expect(within(vistaPrevia).getAllByText('ERROR_INTERNO').length).toBeGreaterThan(0);
    expect(screen.getByText(/Escenario activo: Error interno/)).toBeInTheDocument();

    await waitFor(() => {
      expect(
        textoDeTabla(registro).some(
          (texto) =>
            texto.includes('/actividades') &&
            texto.includes('error-500') &&
            texto.includes('ERROR_INTERNO') &&
            texto.includes('500'),
        ),
      ).toBe(true);
    });

    await usuario.click(screen.getByRole('button', { name: /Lista vacía/ }));
    expect(await within(vistaPrevia).findByText('La API respondió sin actividades')).toBeInTheDocument();
    expect(screen.getByText(/Escenario activo: Lista vacía/)).toBeInTheDocument();

    await waitFor(() => {
      expect(
        textoDeTabla(registro).some(
          (texto) =>
            texto.includes('/actividades') &&
            texto.includes('empty') &&
            texto.includes('Éxito') &&
            texto.includes('200'),
        ),
      ).toBe(true);
    });

    await usuario.click(screen.getByRole('button', { name: 'Restablecer a normal' }));
    expect(await within(vistaPrevia).findByText(/14 actividades disponibles/)).toBeInTheDocument();
    expect(screen.getByText(/Escenario activo: Respuesta normal/)).toBeInTheDocument();
  });
});
