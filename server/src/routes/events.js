import { Router } from 'express';
import { eventBus } from '../lib/eventBus.js';

const MAX_CLIENTS = 50;
let clients = 0;

/**
 * Server-Sent Events stream for live dashboards. Authenticated via the same
 * httpOnly cookie as the REST API. Sends a heartbeat every 15 s.
 *
 * The connection outlives the request that authenticated it, so the user is re-checked before
 * every event and heartbeat: disabling a user, changing their role or password (token version
 * bump) ends the stream, just as it rejects their next REST call.
 */
export function eventRoutes({ users } = {}) {
  const r = Router();
  r.get('/', (req, res) => {
    if (clients >= MAX_CLIENTS) return res.status(503).json({ error: { code: 'BUSY', message: 'Too many live connections' } });
    clients += 1;
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write(`retry: 3000\n\n`);
    res.write(`event: hello\ndata: ${JSON.stringify({ user: req.user.email, at: new Date().toISOString() })}\n\n`);

    let closed = false;
    let heartbeat = null;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      clients -= 1;
      clearInterval(heartbeat);
      eventBus.off('event', onEvent);
    };
    const sessionValid = () => {
      if (!users) return true;
      const u = users.getRaw(req.user.id);
      return Boolean(u && u.active && (u.tokenVersion || 0) === req.tokenVersion);
    };
    const send = (chunk) => {
      if (closed) return false;
      if (!sessionValid()) {
        cleanup();
        res.end();
        return false;
      }
      res.write(chunk);
      return true;
    };
    function onEvent(evt) {
      // Viewers do not need audit entries; keep the stream lean.
      if (evt.type === 'audit' && req.user.role !== 'admin') return;
      send(`event: ${evt.type}\ndata: ${JSON.stringify(evt.payload)}\n\n`);
    }
    eventBus.on('event', onEvent);
    heartbeat = setInterval(() => send(`: ping ${Date.now()}\n\n`), 15000);

    req.on('close', cleanup);
  });
  return r;
}
