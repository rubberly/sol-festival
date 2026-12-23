// Starts the real server on a spare port and checks the room protocol.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
const PORT = 3977, srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const client = (room, p = {}) => new Promise((res, rej) => {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`), c = { ws, log: [], code: 0 };
  ws.on('open', () => ws.send(JSON.stringify({ t: 'join', room, p })));
  ws.on('message', d => { const m = JSON.parse(d); c.log.push(m); if (m.t === 'welcome') { c.id = m.id; res(c); } });
  ws.on('close', code => { c.code = code; res(c); }); ws.on('error', rej);
});
try {
  await new Promise(r => srv.stdout.once('data', r));
  for (const [p, st] of [['/', 200], ['/net.js', 200], ['/show.js', 200], ['/three.min.js', 200], ['/people/people.bin', 200], ['/vo/lines.json', 200], ['/people/..%2f..%2fserver.js', 404], ['/people', 404], ['/.nojekyll', 404], ['/health', 200], ['/server.js', 404], ['/../server.js', 404]])
    assert.equal((await fetch(`http://localhost:${PORT}${p}`)).status, st, p);
  const a = await client('abcd', { n: 'A' }), b = await client('ABCD', { n: 'B' }), x = await client('zzzz');
  assert.deepEqual(b.log[0].peers, [{ id: a.id, p: { n: 'A' } }]);
  b.ws.send(JSON.stringify({ t: 'p', p: { n: 'B', x: 5 } })); b.ws.send('junk'); b.ws.send('null'); await sleep(150);
  assert.equal(a.log.at(-1).p.x, 5); assert.equal(x.log.length, 1, 'rooms are isolated');
  for (let i = 0; i < 200; i++) b.ws.send(JSON.stringify({ t: 'p', p: { i } })); await sleep(200);
  assert.ok(a.log.length < 60, 'rate limited');
  b.ws.close(); await sleep(150); assert.equal(a.log.at(-1).t, 'bye');
  const more = []; for (let i = 0; i < 7; i++) more.push(await client('abcd'));
  assert.equal((await client('abcd')).code, 4002, 'ninth player refused');
  assert.equal((await client('!!')).code, 4001);
  console.log('server tests passed');
} finally { srv.kill(); }
process.exit(0);
