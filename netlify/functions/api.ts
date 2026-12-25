import express, { type Request, type Response } from 'express';
import serverless from 'serverless-http';
import { createApiRouter } from '../../server/routes.ts';
import { getDb } from '../../server/store.ts';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  express.json({
    limit: '15mb',
    verify: (req: RawBodyRequest, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// Ensure catalog and starter assets are initialized in serverless runtime
app.use((_req, _res, next) => {
  getDb();
  next();
});

// Mount under both /api and /.netlify/functions/api to handle rewrite paths cleanly
const apiRouter = createApiRouter();
app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);
app.use('/', apiRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

export const handler = serverless(app);
