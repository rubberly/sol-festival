# Sol Festival

Open-world 3D festival racing in the browser, with live multiplayer rooms for up to 8 friends.

**Play with friends:** tap *Play with friends*, make a code, join, then *Invite friends* to share the link. Anyone in the room can start a race. Everyone moves to the same map and gets the green light at the same moment, against the same three rivals.

- `docs/index.html`: the game (three.js r128, bundled)
- `docs/net.js`: room connection, clock sync and reconnects
- `docs/show.js`: the TV broadcast, with the pre-race film and the two commentators
- `docs/people.js`, `docs/people/`: realistic drivers and spectators, adapted from Microsoft Rocketbox (MIT)
- `docs/vo/`: recorded commentary, made with the Kokoro speech model (Apache 2.0) from the script in `tools/lines.mjs`
- `docs/credits.txt`: third-party licences
- `server.js`: serves the game and relays positions over a WebSocket at `/ws`. Rooms are held in memory and nothing is stored.

Run it locally: `npm install`, `npm start`, then open http://localhost:3000. Tests: `npm test`.

Hosted on Render from `render.yaml`. The free plan sleeps when idle, so the first visit can take about a minute.
