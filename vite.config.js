import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleCreateOrder, handleVerifyPayment } from './lib/payments.js';

const root = fileURLToPath(new URL('.', import.meta.url));

// Every .html file in the project root becomes a page in the build, so new pages
// (like agarbatti-fragrances.html) never have to be registered by hand.
const input = Object.fromEntries(
  readdirSync(root)
    .filter(file => file.endsWith('.html'))
    .map(file => [file.replace(/\.html$/, ''), resolve(root, file)])
);

function razorpayApiPlugin() {
  return {
    name: 'vite-razorpay-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ? req.url.split('?')[0] : '';

        if (url === '/api/create-order' && req.method === 'POST') {
          let rawBody = '';
          req.on('data', chunk => {
            rawBody += chunk;
          });
          req.on('end', async () => {
            let body = {};
            try {
              body = JSON.parse(rawBody || '{}');
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: 'Invalid JSON body' }));
            }

            // Always ensure latest env vars are applied
            const freshEnv = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), '');
            Object.assign(process.env, freshEnv);
            const result = await handleCreateOrder({
              amount: body.amount,
              currency: body.currency,
              receipt: body.receipt,
              order_id: body.order_id,
              notes: body.notes,
              activity: body.activity,
              accessToken: String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
            });
            res.statusCode = result.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result.body));
          });
          return;
        }

        if (url === '/api/verify-payment' && req.method === 'POST') {
          let rawBody = '';
          req.on('data', chunk => {
            rawBody += chunk;
          });
          req.on('end', async () => {
            let body = {};
            try {
              body = JSON.parse(rawBody || '{}');
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: 'Invalid JSON body' }));
            }

            const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
            const result = await handleVerifyPayment({ order_id: body.order_id, accessToken: String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''), razorpay_order_id, razorpay_payment_id, razorpay_signature });
            res.statusCode = result.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result.body));
          });
          return;
        }

        next();
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  // Load environment variables so process.env is populated in Node dev server
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env);

  return {
    root: '.',
    base: './',
    plugins: [razorpayApiPlugin(), { name: 'vercel-analytics', transformIndexHtml: { order: 'pre', handler(html, ctx) { return ctx.filename.endsWith('/admin.html') ? html : html.replace('</head>', '<script type="module" src="/js/analytics.js"></script></head>'); } } }],
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      emptyOutDir: true,
      rollupOptions: { input }
    },
    server: {
      port: 3000
    }
  };
});
