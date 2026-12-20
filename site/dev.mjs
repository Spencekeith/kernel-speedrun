// Serves the site locally the way Vercel would: static files, the rewrites in vercel.json, and api/*.js.
//   node site/dev.mjs        then open http://localhost:4173
// Restart it after editing a function: modules are cached once loaded.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp4': 'video/mp4' };
const { rewrites = [] } = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));

async function api(req, res, url, path) {
  const name = path.slice('/api/'.length);
  if (!/^[a-z0-9-]+$/.test(name)) return send(res, 404, 'not found');
  const mod = await import(pathToFileURL(join(root, 'api', `${name}.js`)).href).catch(() => null);
  if (!mod) return send(res, 404, 'not found');
  if (!mod[req.method]) return send(res, 405, 'method not allowed');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v != null && k !== 'connection') headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const body = req.method === 'GET' ? undefined : Buffer.concat(chunks);
  const response = await mod[req.method](new Request(url, { method: req.method, headers, body }));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function file(res, url) {
  const rel = normalize(decodeURIComponent(url.pathname));
  const base = join(root, rel);
  if (!base.startsWith(root) || rel.split(sep).some((p) => p.startsWith('.') && p.length > 1)) return send(res, 404, 'not found');
  for (const f of [base, `${base}.html`, join(base, 'index.html')]) { // cleanUrls, as on Vercel
    try {
      if (!(await stat(f)).isFile() || f.includes(`${sep}api${sep}`) || f.endsWith('dev.mjs')) continue;
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      return res.end(await readFile(f));
    } catch { /* try the next one */ }
  }
  send(res, 404, 'not found');
}

function send(res, status, text) { res.writeHead(status, { 'content-type': 'text/plain' }); res.end(text); }

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = rewrites.find((r) => r.source === url.pathname)?.destination ?? url.pathname;
  try { path.startsWith('/api/') ? await api(req, res, url, path) : await file(res, url); }
  catch (e) { console.error(e); send(res, 500, 'server error'); }
}).listen(port, () => console.log(`speedrun site on http://localhost:${port}`));
