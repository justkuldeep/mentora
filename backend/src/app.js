import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import mentorRoutes from './routes/mentorRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import systemRoutes from './routes/systemRoutes.js';
import sandboxRoutes from './routes/sandboxRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import gamificationRoutes from './routes/gamificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'mentora-backend', platform: 'Mentora — BUILD THIS TO LEARN THAT' });
  });

  app.use('/api/system', systemRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/goals', goalRoutes);
  app.use('/api/roadmaps', roadmapRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/mentor', mentorRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/sandbox', sandboxRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/gamification', gamificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: 'ROUTE_NOT_FOUND', message: 'The requested API endpoint does not exist.' },
    });
  });

  app.use(errorHandler);
  return app;
}
