import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { resetApiConfig } from '../src/api/httpClient.ts';
import { setMockScenario } from '../src/api/mockScenario.ts';
import { clearRequestLog } from '../src/api/requestLog.ts';

afterEach(() => {
  cleanup();
  setMockScenario('normal');
  clearRequestLog();
  resetApiConfig();
  try {
    window.sessionStorage.clear();
  } catch {
    // En algunos entornos sessionStorage puede no estar disponible.
  }
});
