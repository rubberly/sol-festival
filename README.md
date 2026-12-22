# Sol Festival

Open-world 3D festival racing in the browser, with live multiplayer rooms for up to 8 friends.

**Play with friends:** tap *Play with friends*, make a code, join, then *Invite friends* to share the link. Anyone in the room can start a race. Everyone moves to the same map and gets the green light at the same moment, against the same three rivals.

- `docs/index.html`: the game (three.js r128, bundled)
- `docs/net.js`: room connection, clock sync and reconnects
- `docs/show.js`: the TV broadcast, with the pre-race film (drivers walk out, put on helmets and climb in) and two commentators who use the browser's built-in voices
- `server.js`: serves the game and relays positions over a WebSocket at `/ws`. Rooms are held in memory and nothing is stored.

Run it locally: `npm install`, `npm start`, then open http://localhost:3000. Tests: `npm test`.

Hosted on Render from `render.yaml`. The free plan sleeps when idle, so the first visit can take about a minute.
