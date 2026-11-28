import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

async function callSandbox(endpoint, method = 'POST', body = null, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${env.sandboxServiceUrl}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new AppError(
        `Sandbox service error (${res.status}): ${text.slice(0, 260)}`,
        502,
        'SANDBOX_SERVICE_ERROR'
      );
    }

    return await res.json();
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === 'AbortError') {
      throw new AppError('Code execution sandbox timed out.', 504, 'SANDBOX_TIMEOUT');
    }
    throw new AppError(
      'Unable to reach the isolated Code Sandbox Service.',
      503,
      'SANDBOX_UNAVAILABLE'
    );
  } finally {
    clearTimeout(timer);
  }
}

export const sandboxClient = {
  getHealth: () => callSandbox('/health', 'GET', null, 5000),
  getLanguages: () => callSandbox('/sandbox/languages', 'GET', null, 5000),
  execute: ({ language, code, stdin = '' }) =>
    callSandbox('/sandbox/execute', 'POST', { language, code, stdin }, 20000),
};
