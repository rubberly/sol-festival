// Sol Festival server: serves the game and relays live positions between players in a room.
// Rooms live in memory only. Nothing about players is stored.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 3000;
const ROOM_MAX = 8, CONN_MAX = 400, MSG_PER_SEC = 40;
const PUB = fileURLToPath(new URL('./docs/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: wss.clients.size }));
  }
  const clean = path === '/' ? '/index.html' : path, type = TYPES[extname(clean)];
  // only plain names inside docs/ are served: no dots at the start of a part, so no way out of the folder
  if (!type || !/^(\/[a-z0-9_-][a-z0-9_.-]*)+$/i.test(clean) || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404); return res.end('Not found'); }
  try {
    const body = await readFile(join(PUB, clean));
    res.writeHead(200, {
      'content-type': type, 'content-length': body.length, 'x-content-type-options': 'nosniff',
      'cache-control': /\.(html|js|json)$/.test(clean) && clean !== '/three.min.js' ? 'no-cache' : 'public, max-age=86400',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404); res.end('Not found'); }
});

const rooms = new Map(); // code -> Map(id -> ws)
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
const send = (ws, o) => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(JSON.stringify(o)); };
const others = (ws, o) => { const r = rooms.get(ws.room); if (r) for (const p of r.values()) if (p !== ws) send(p, o); };
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);

function leave(ws) {
  const r = rooms.get(ws.room);
  if (!r) return;
  r.delete(ws.id);
  others(ws, { t: 'bye', id: ws.id });
  if (!r.size) rooms.delete(ws.room);
  ws.room = null;
}

wss.on('connection', ws => {
  if (wss.clients.size > CONN_MAX) return ws.close(4003, 'server full');
  ws.alive = true; ws.room = null; ws.id = randomBytes(6).toString('hex'); ws.pres = {};
  let windowAt = 0, count = 0;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => leave(ws));
  ws.on('message', raw => {
    const now = Date.now();
    if (now - windowAt > 1000) { windowAt = now; count = 0; }
    if (++count > MSG_PER_SEC) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!isObj(m)) return;
    if (m.t === 'join' && !ws.room) {
      const code = String(m.room || '').toLowerCase();
      if (!/^[a-z0-9]{3,6}$/.test(code)) return ws.close(4001, 'bad room');
      let r = rooms.get(code);
      if (r && r.size >= ROOM_MAX) return ws.close(4002, 'room full');
      if (!r) rooms.set(code, r = new Map());
      if (isObj(m.p)) ws.pres = m.p;
      send(ws, { t: 'welcome', id: ws.id, now, peers: [...r.values()].map(p => ({ id: p.id, p: p.pres })) });
      r.set(ws.id, ws); ws.room = code;
      others(ws, { t: 'p', id: ws.id, p: ws.pres });
    } else if (m.t === 'p' && ws.room && isObj(m.p)) {
      ws.pres = m.p;
      others(ws, { t: 'p', id: ws.id, p: m.p });
    }
  });
});

// drop players whose connection silently died
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 20000).unref();

server.listen(PORT, () => console.log('Sol Festival on port ' + PORT));
