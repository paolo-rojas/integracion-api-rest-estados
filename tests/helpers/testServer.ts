import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createMockApp, type MockAppOptions } from '../../server/app.ts';

export interface ServidorPrueba {
  baseUrl: string;
  cerrar: () => Promise<void>;
}

/**
 * Levanta la API mock real en un puerto efímero de 127.0.0.1 para que las
 * pruebas de interfaz hablen por HTTP (fetch) y no por mocks de módulos.
 */
export async function iniciarServidorPrueba(opciones: MockAppOptions = {}): Promise<ServidorPrueba> {
  const app = createMockApp({
    latencyMs: 0,
    faultTimeoutMs: 150,
    ...opciones,
  });

  const server: Server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const direccion = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${direccion.port}/api`,
    cerrar: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
