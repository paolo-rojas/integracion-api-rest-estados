import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import SwaggerParser from '@apidevtools/swagger-parser';
import YAML from 'yaml';

const rutaContrato = path.resolve(process.cwd(), 'docs', 'openapi.yaml');

describe('Contrato OpenAPI', () => {
  it('es un documento OpenAPI 3.0.3 válido según Swagger Parser', async () => {
    const raw = await readFile(rutaContrato, 'utf8');
    const documento = (await SwaggerParser.validate(
      YAML.parse(raw) as Parameters<typeof SwaggerParser.validate>[0],
    )) as unknown as { openapi?: string; info: { title: string } };
    expect(documento.openapi).toBe('3.0.3');
    expect(documento.info.title).toContain('Mente');
  });

  it('documenta los siete endpoints de negocio, salud y el parámetro de fallas', async () => {
    const raw = await readFile(rutaContrato, 'utf8');
    const doc = YAML.parse(raw) as {
      paths: Record<string, Record<string, unknown>>;
      components: { parameters?: Record<string, unknown>; schemas?: Record<string, unknown> };
    };

    const operaciones = [
      ['get', '/salud'],
      ['get', '/resumen'],
      ['get', '/actividades'],
      ['post', '/actividades'],
      ['get', '/actividades/{id}'],
      ['put', '/actividades/{id}'],
      ['delete', '/actividades/{id}'],
      ['patch', '/actividades/{id}/estado'],
    ] as const;

    for (const [metodo, ruta] of operaciones) {
      expect(doc.paths[ruta]?.[metodo], `${metodo.toUpperCase()} ${ruta}`).toBeDefined();
    }

    expect(doc.components.parameters?.MockScenario).toMatchObject({
      name: 'X-Mock-Scenario',
      in: 'header',
    });

    const esquemas = Object.keys(doc.components.schemas ?? {});
    for (const esperado of ['Actividad', 'ActividadInput', 'ListaActividadesRespuesta', 'ErrorRespuesta', 'Resumen', 'Salud']) {
      expect(esquemas).toContain(esperado);
    }

    expect(raw).toContain('X-Request-Id');
    expect(raw).toContain('Retry-After');
    expect(raw).toContain('timeout');
    expect(raw).toContain('invalid-json');
  });

  it('todas las operaciones declaran respuestas de error documentadas', async () => {
    const raw = await readFile(rutaContrato, 'utf8');
    const doc = YAML.parse(raw) as {
      paths: Record<string, Record<string, { responses?: Record<string, unknown> }>>;
    };

    const metodos = ['get', 'post', 'put', 'patch', 'delete'];
    for (const [ruta, operaciones] of Object.entries(doc.paths)) {
      for (const metodo of metodos) {
        const operacion = operaciones[metodo];
        if (!operacion) continue;
        const codigos = Object.keys(operacion.responses ?? {});
        expect(codigos.some((codigo) => codigo.startsWith('2')), `${metodo.toUpperCase()} ${ruta} declara respuesta 2xx`).toBe(true);
        // /salud es el único endpoint que no recibe X-Mock-Scenario ni simulaciones de error.
        if (ruta === '/salud') continue;
        expect(
          codigos.some((codigo) => codigo.startsWith('4') || codigo.startsWith('5')),
          `${metodo.toUpperCase()} ${ruta} declara al menos una respuesta de error 4xx/5xx`,
        ).toBe(true);
      }
    }
  });
});
