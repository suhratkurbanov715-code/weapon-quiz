/* Сервер сайта «Какое оружие тебе подходит?» — статика + сохранение результатов.
   Запуск: node server.mjs   (слушает http://127.0.0.1:8001)
   Страница всех результатов: /moi-rezultaty */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(ROOT, 'results.json');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json; charset=utf-8' };
const BLOCKED = new Set(['results.json', 'server.mjs']);

function readResults() {
  try { const arr = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); return Array.isArray(arr) ? arr : []; }
  catch { return []; }
}
function saveResults(arr) { fs.writeFileSync(DATA_FILE, JSON.stringify(arr, null, 2)); }
function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
const clean = (v, n) => String(v ?? '').trim().slice(0, n);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const pathname = decodeURIComponent(url.pathname);

  /* API: список всех результатов (новые сверху) */
  if (pathname === '/api/results' && req.method === 'GET') {
    return sendJson(res, 200, readResults().slice().reverse());
  }

  /* API: сохранить результат прохождения */
  if (pathname === '/api/results' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 16384) req.destroy(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        const entry = {
          name: clean(data.name, 30) || 'Без имени',
          weaponKey: clean(data.weaponKey, 30).replace(/[^a-z0-9_-]/gi, ''),
          weapon: clean(data.weapon, 40),
          icon: clean(data.icon, 8),
          match: Math.max(0, Math.min(100, parseInt(data.match, 10) || 0)),
          secondary: clean(data.secondary, 40),
          at: new Date().toISOString(),
        };
        if (!entry.weapon) return sendJson(res, 400, { ok: false, error: 'нет оружия' });
        const all = readResults();
        all.push(entry);
        saveResults(all);
        sendJson(res, 201, { ok: true, total: all.length });
      } catch { sendJson(res, 400, { ok: false, error: 'bad json' }); }
    });
    return;
  }

  /* Страница всех результатов по красивой ссылке */
  if (pathname === '/moi-rezultaty' || pathname === '/moi-rezultaty/') {
    return serveFile(res, path.join(ROOT, 'results.html'));
  }

  /* Статика */
  let rel = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('403'); }
  if (BLOCKED.has(path.basename(file))) { res.writeHead(404); return res.end('404'); }
  serveFile(res, file);
});

function serveFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не найдено'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
}

if (!fs.existsSync(DATA_FILE)) saveResults([]);
const PORT = parseInt(process.env.PORT, 10) || 8001;
server.listen(PORT, '0.0.0.0', () => console.log(`Сервер слушает порт ${PORT} | Все результаты: /moi-rezultaty`));
