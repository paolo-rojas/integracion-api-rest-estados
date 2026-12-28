import { existsSync } from 'node:fs';
import path from 'node:path';
import { createMockApp, VERSION_API } from './app.ts';

function numeroEnv(nombre: string, porDefecto: number): number {
  const valor = process.env[nombre];
  if (valor === undefined || valor.trim() === '') return porDefecto;
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 ? numero : porDefecto;
}

const port = numeroEnv('PORT', 4000);
const host = process.env.HOST ?? '127.0.0.1';
const latencyMs = numeroEnv('MOCK_LATENCY_MS', 180);
const faultTimeoutMs = numeroEnv('MOCK_FAULT_TIMEOUT_MS', 12_000);
const enableFaults = process.env.MOCK_FAULTS !== 'false';

const app = createMockApp({
  latencyMs,
  faultTimeoutMs,
  enableFaults,
  serveStatic: true,
  staticDir: path.resolve(process.cwd(), 'dist'),
});

const server = app.listen(port, host, () => {
  const base = `http://${host}:${port}`;
  console.log('');
  console.log(`  Mente API mock v${VERSION_API}`);
  console.log(`  ➜ API:     ${base}/api`);
  console.log(`  ➜ Salud:   ${base}/api/salud`);
  console.log(`  ➜ Docs:    ${base}/api/docs`);
  console.log(`  ➜ OpenAPI: ${base}/api/openapi.yaml`);
  console.log(
    `  ➜ Web:     ${existsSync(path.resolve(process.cwd(), 'dist')) ? base : 'ejecuta "npm run build" para servir dist/ en esta URL'}`,
  );
  console.log(
    `  ➜ Mock:    latencia=${latencyMs} ms · fallas=${enableFaults ? 'activadas' : 'desactivadas'} · timeout=${faultTimeoutMs} ms`,
  );
  console.log('');
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `El puerto ${port} ya está en uso. Cierra el proceso anterior o define PORT con otro valor.`,
    );
    process.exit(1);
  }
  throw error;
});
