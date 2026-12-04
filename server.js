// SpeekEnglish – local development server (zero dependencies).
// Serves the Angular build and the same /api endpoints that run as Vercel Functions in production.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'dist', 'speek-english', 'browser'); // Angular build output

try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* no .env – users bring their own key */ }
const { handle, MOCK } = await import('./server/core.js'); // after .env is loaded

const PORT = Number(process.env.PORT) || 3000;
const ROUTES = new Set(['status', 'chat', 'transcribe', 'tts']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.txt': 'text/plain' };

function readBody(req, limit = 4.5 * 1024 * 1024) { // same limit as Vercel
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(new Uint8Array(Buffer.concat(chunks))));
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.normalize(path.join(PUBLIC, urlPath === '/' ? 'index.html' : urlPath));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  // Angular routes (e.g. /meeting) have no file → serve index.html (SPA fallback)
  if (!path.extname(file) || !fs.existsSync(file)) file = path.join(PUBLIC, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Angular app is not built yet. Run: npm start');
    }
    const immutable = /-[A-Za-z0-9_]{8}\.(js|css)$/.test(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname.startsWith('/api/')) {
    const route = pathname.slice(5);
    if (!ROUTES.has(route)) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"Unknown endpoint"}'); }
    const r = await handle(route, {
      method: req.method,
      groqKey: req.headers['x-groq-key'],
      authorization: req.headers['authorization'] || '',
      contentType: req.headers['content-type'] || '',
      body: () => readBody(req),
    }).catch(e => ({ status: e.status || 500, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: e.message }) }));
    res.writeHead(r.status, r.headers);
    return res.end(r.body);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🎙️  SpeekEnglish is running → http://localhost:${PORT}`);
  if (MOCK) console.log('   MOCK mode: no AI, canned answers (for trying the UI).');
  else if (process.env.GROQ_API_KEY) console.log('   Using GROQ_API_KEY from .env as a fallback when the user has not added their own key.');
  else console.log('   No server key: every user adds their own free Groq key in the app settings.');
  console.log('   Open it in Google Chrome or Microsoft Edge for the best voice support.\n');
});
