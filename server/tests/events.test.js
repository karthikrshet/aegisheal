import { describe, it, expect, afterEach } from 'vitest';
import express from 'express';
import { JsonStore } from '../src/lib/store.js';
import { UserService } from '../src/users/userService.js';
import { eventBus } from '../src/lib/eventBus.js';
import { eventRoutes } from '../src/routes/events.js';

let server;
afterEach(() => server?.close());

async function connect(users, user) {
  const app = express();
  app.use((req, _res, next) => {
    req.user = users.toPublic(users.getRaw(user.id));
    req.tokenVersion = users.getRaw(user.id).tokenVersion || 0;
    next();
  });
  app.use('/events', eventRoutes({ users }));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const res = await fetch(`http://127.0.0.1:${server.address().port}/events`);
  const reader = res.body.getReader();
  let text = '';
  const readUntil = async (pred) => {
    while (!pred(text)) {
      const { value, done } = await reader.read();
      if (done) return { text, done: true };
      text += new TextDecoder().decode(value);
    }
    return { text, done: false };
  };
  return { readUntil, reader };
}

describe('live events stream', () => {
  it('stops streaming once the user is disabled or their role changes', async () => {
    const users = new UserService(new JsonStore(null));
    const admin = await users.create({ name: 'Admin', email: 'a@test.local', password: 'Admin@12345', role: 'admin' });
    const other = await users.create({ name: 'Other', email: 'o@test.local', password: 'Admin@12345', role: 'admin' });
    const live = await connect(users, other);
    await live.readUntil((t) => t.includes('event: hello'));

    eventBus.publish('incident', { n: 1 });
    expect((await live.readUntil((t) => t.includes('"n":1'))).text).toContain('event: incident');

    users.update(admin.id, other.id, { role: 'viewer' }); // bumps the token version
    eventBus.publish('incident', { n: 2 });
    const end = await live.readUntil(() => false);
    expect(end.done).toBe(true);
    expect(end.text).not.toContain('"n":2');
  });
});
