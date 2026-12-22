// Live rooms over a WebSocket. When the page is not served by the game server
// (for example on GitHub Pages) it connects to the server on Render.
(() => {
  const REMOTE = 'wss://sol-festival.onrender.com/ws';
  const own = !/\.github\.io$/.test(location.hostname) && location.protocol !== 'file:';
  const URL_ = own ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws' : REMOTE;
  let offset = 0;
  const err = code => Object.assign(new Error(code), { code });

  function join(code, firstPresence) {
    return new Promise((resolve, reject) => {
      const GIVE_UP = 80000; // a sleeping free server can take about a minute to wake
      let ws, me = null, pres = firstPresence || {}, closed = false, joined = false, downAt = Date.now(), wait = 500;
      let onPeers = null, onLost = null;
      const peers = new Map();
      const list = () => {
        const out = [...peers.values()];
        if (me) out.push({ peer: me, kind: 'viewer', sameTab: true, presence: pres, rev: 0 });
        return out;
      };
      const emit = () => { if (onPeers) onPeers({ peers: list() }); };
      const put = (id, p) => { const o = peers.get(id); peers.set(id, { peer: id, kind: 'viewer', sameTab: false, presence: p || {}, rev: (o ? o.rev : 0) + 1 }); };
      const fail = code => { closed = true; if (joined) { if (onLost) onLost(err(code)); } else reject(err(code)); };
      const room = {
        onPeers(cb, lost) { onPeers = cb; onLost = lost; emit(); },
        async presence(p) { pres = p; if (me && ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(JSON.stringify({ t: 'p', p })); },
        async leave() { closed = true; onPeers = onLost = null; try { ws.close(); } catch (e) {} },
      };
      function open() {
        const sock = ws = new WebSocket(URL_);
        const t0 = { v: 0 };
        const slow = setTimeout(() => sock.close(), 25000);
        sock.onopen = () => { t0.v = Date.now(); sock.send(JSON.stringify({ t: 'join', room: code, p: pres })); };
        sock.onmessage = e => {
          let m; try { m = JSON.parse(e.data); } catch (_) { return; }
          if (m.t === 'welcome') {
            clearTimeout(slow);
            const now = Date.now(); offset = m.now + (now - t0.v) / 2 - now;
            me = m.id; peers.clear(); for (const q of m.peers) put(q.id, q.p);
            wait = 500;
            if (!joined) { joined = true; resolve(room); } else emit();
          } else if (m.t === 'p') { put(m.id, m.p); emit(); }
          else if (m.t === 'bye') { peers.delete(m.id); emit(); }
        };
        sock.onclose = e => {
          clearTimeout(slow);
          if (closed) return;
          if (me) { me = null; downAt = Date.now(); peers.clear(); emit(); }
          if (e.code === 4002) return fail('room_full');
          if (e.code === 4001) return fail('bad_room');
          if (Date.now() - downAt > GIVE_UP) return fail('offline');
          setTimeout(() => { if (!closed) open(); }, wait); wait = Math.min(5000, wait * 1.7);
        };
      }
      open();
    });
  }
  window.SolNet = { join, now: () => Date.now() + offset };
})();
