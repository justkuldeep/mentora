import express from 'express';
import { getDbStatus } from '../config/db.js';
import { aiClient } from '../services/aiClient.js';
import { sandboxClient } from '../services/sandboxClient.js';

const router = express.Router();

router.get('/status', async (_req, res) => {
  const db = getDbStatus();
  let ai = null;
  let sandbox = null;
  try {
    ai = await aiClient.getStatus();
  } catch (err) {
    ai = {
      reachable: false,
      ai_mode: 'unavailable',
      error: err.message,
    };
  }

  try {
    sandbox = await sandboxClient.getHealth();
  } catch (err) {
    sandbox = {
      reachable: false,
      status: 'unavailable',
      error: err.message,
    };
  }

  res.json({
    status: db.connected ? 'ok' : 'degraded',
    service: 'mentora-backend',
    platform: 'Mentora — BUILD THIS TO LEARN THAT',
    database: db,
    aiService: {
      reachable: ai?.ai_mode !== 'unavailable',
      ...ai,
    },
    sandboxService: {
      reachable: sandbox?.status === 'ok',
      ...sandbox,
    },
  });
});

export default router;
