import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';

let server;

async function bootstrap() {
  await connectDatabase();
  const app = createApp();

  server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`[API] BUILD THIS TO LEARN THAT backend listening on http://0.0.0.0:${env.port}`);
  });
}

async function shutdown(signal) {
  console.log(`\n[API] Received ${signal}, shutting down cleanly...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

bootstrap().catch((err) => {
  console.error('[API] Failed to start backend:', err);
  process.exit(1);
});
