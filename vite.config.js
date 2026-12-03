import { defineConfig, loadEnv } from 'vite';
import { processCover } from './api/fee-cover.js';

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function feeCoverDevPlugin(env) {
  return {
    name: 'yeti-studio-fee-cover',
    configureServer(server) {
      server.middlewares.use('/api/fee-cover', async (req, res) => {
        try {
          const originKey =
            (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
            req.socket?.remoteAddress ||
            'local';
          const rawText = req.method === 'POST' ? await readBody(req) : '';
          const { status, body } = await processCover(req.method, rawText, originKey, env);
          res.statusCode = status;
          res.setHeader('Cache-Control', 'no-store');
          if (body === null) {
            res.end();
            return;
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(body));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: err?.message || 'Fee cover middleware error.' }));
        }
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') };
  return {
    base: './',
    assetsInclude: ['**/*.bin'],
    build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
    server: { port: 5180 },
    plugins: [feeCoverDevPlugin(env)]
  };
});
