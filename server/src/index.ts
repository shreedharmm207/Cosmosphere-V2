import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { serve } from '@hono/node-server';
import { config } from './config.js';
import { authMiddleware } from './middleware/auth.js';
import { globalApiRateLimiter, authStrictRateLimiter } from './middleware/rateLimiter.js';
import { authRouter } from './routes/auth.js';
import { issuesRouter } from './routes/issues.js';
import { articlesRouter } from './routes/articles.js';
import { eventsRouter } from './routes/events.js';
import { registrationsRouter } from './routes/registrations.js';
import { adminRouter } from './routes/admin.js';
import { auditRouter } from './routes/audit.js';
import { certificatesRouter } from './routes/certificates.js';
import { achievementsRouter } from './routes/achievements.js';
import { badgesRouter } from './routes/badges.js';
import { notificationsRouter } from './routes/notifications.js';
import { facultyRouter } from './routes/faculty.js';
import { documentsRouter } from './routes/documents.js';

export const app = new Hono();

// Global Middlewares
app.use('*', logger());
app.use('*', cors({
  origin: (origin) => {
    if (!origin) return '*';
    if (!config.isProduction) return origin;
    if (origin === config.clientUrl || origin.endsWith('.pages.dev') || origin.endsWith('.jnnce.ac.in') || origin.includes('localhost')) {
      return origin;
    }
    return config.clientUrl;
  },
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Security Headers
app.use('*', async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('X-XSS-Protection', '1; mode=block');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  await next();
});

// Rate Limiting Defenses (Anti-Brute Force & DoS Protection)
app.use('/api/v1/auth/login', authStrictRateLimiter);
app.use('/api/v1/auth/register*', authStrictRateLimiter);
app.use('/api/v1/auth/request-otp', authStrictRateLimiter);
app.use('/api/v1/auth/verify-otp', authStrictRateLimiter);
app.use('/api/v1/auth/reset-password', authStrictRateLimiter);
app.use('/api/v1/*', globalApiRateLimiter);

// Authentication Context Middleware
app.use('*', authMiddleware);

// Health Check
app.get('/api/health', (c) => {
  return c.json({
    status: 'healthy',
    platform: 'COSMOSPHERE',
    institution: config.collegeName,
    department: config.departmentName,
    timestamp: new Date().toISOString(),
  });
});

// Mount API v1 Routers
app.route('/api/v1/auth', authRouter);
app.route('/api/v1/issues', issuesRouter);
app.route('/api/v1/articles', articlesRouter);
app.route('/api/v1/events', eventsRouter);
app.route('/api/v1/registrations', registrationsRouter);
app.route('/api/v1/admin', adminRouter);
app.route('/api/v1/audit', auditRouter);
app.route('/api/v1/certificates', certificatesRouter);
app.route('/api/v1/achievements', achievementsRouter);
app.route('/api/v1/badges', badgesRouter);
app.route('/api/v1/notifications', notificationsRouter);
app.route('/api/v1/faculty', facultyRouter);
app.route('/api/v1/documents', documentsRouter);

// 404 Handler
app.notFound((c) => {
  return c.json({ error: 'Endpoint not found', path: c.req.path }, 404);
});

// Error Handler
app.onError((err, c) => {
  console.error('Unhandled Server Exception:', err);
  return c.json({
    error: 'Internal Server Error',
    message: config.isProduction ? 'An unexpected server error occurred.' : err.message,
  }, 500);
});

// Start Node HTTP Server if executed directly
if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('index.ts') || process.argv[1]?.includes('index.js')) {
  console.log(`Starting COSMOSPHERE Backend Server on http://${config.host}:${config.port}`);
  serve({
    fetch: app.fetch,
    port: config.port,
    hostname: config.host,
  });
}
