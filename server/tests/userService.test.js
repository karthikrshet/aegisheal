import { describe, it, expect, beforeEach } from 'vitest';
import { JsonStore } from '../src/lib/store.js';
import { UserService } from '../src/users/userService.js';

let users;
let admin;

beforeEach(async () => {
  users = new UserService(new JsonStore(null));
  admin = await users.create({ name: 'Admin', email: 'Admin@Test.local', password: 'Admin@12345', role: 'admin' });
});

describe('UserService', () => {
  it('normalises e-mail and never exposes the hash', () => {
    expect(admin.email).toBe('admin@test.local');
    expect(admin).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicates and weak passwords', async () => {
    await expect(users.create({ name: 'X', email: 'admin@test.local', password: 'Abcdef123' })).rejects.toThrow(/already exists/);
    await expect(users.create({ name: 'X', email: 'x@test.local', password: 'weak' })).rejects.toThrow(/at least 8/);
  });

  it('authenticates with correct credentials only', async () => {
    expect((await users.authenticate('ADMIN@test.local', 'Admin@12345')).id).toBe(admin.id);
    await expect(users.authenticate('admin@test.local', 'nope')).rejects.toThrow(/Invalid/);
    await expect(users.authenticate('ghost@test.local', 'nope')).rejects.toThrow(/Invalid/);
  });

  it('locks the account after 5 failed attempts', async () => {
    for (let i = 0; i < 5; i += 1) await expect(users.authenticate('admin@test.local', 'wrong')).rejects.toThrow();
    await expect(users.authenticate('admin@test.local', 'Admin@12345')).rejects.toThrow(/locked/);
  });

  it('locks unknown e-mails the same way, so the lockout does not reveal which accounts exist', async () => {
    const outcome = async (email) => {
      try {
        await users.authenticate(email, 'wrong');
        return 'signed in';
      } catch (err) {
        return `${err.code ?? ''}:${err.message}`;
      }
    };
    for (let i = 0; i < 6; i += 1) {
      expect(await outcome('ghost@test.local')).toBe(await outcome('admin@test.local'));
    }
    expect(await outcome('ghost@test.local')).toMatch(/^LOCKED:.*locked/);
  });

  it('keeps the unknown-e-mail lockout table bounded', async () => {
    users = new UserService(new JsonStore(null), { unknownAttemptsLimit: 10 });
    for (let i = 0; i < 25; i += 1) {
      await expect(users.authenticate(`ghost${i}@test.local`, 'wrong')).rejects.toThrow(/Invalid/);
    }
    expect(users.unknownAttempts.size).toBe(10);
    // The oldest entries are the ones dropped.
    expect(users.unknownAttempts.has('ghost0@test.local')).toBe(false);
    expect(users.unknownAttempts.has('ghost24@test.local')).toBe(true);
  });

  it('protects the last administrator', async () => {
    const op = await users.create({ name: 'Op', email: 'op@test.local', password: 'Operator1', role: 'operator' });
    expect(() => users.update(op.id, admin.id, { role: 'viewer' })).toThrow(/last active administrator/);
    expect(() => users.remove(op.id, admin.id)).toThrow(/last administrator/);
    expect(() => users.remove(admin.id, admin.id)).toThrow(/own account/);
  });

  it('lets the active admin demote or delete a disabled admin', async () => {
    const old = await users.create({ name: 'Old', email: 'old@test.local', password: 'OldAdmin1', role: 'admin' });
    users.update(admin.id, old.id, { active: false });
    expect(users.update(admin.id, old.id, { role: 'viewer' }).role).toBe('viewer');
    users.update(admin.id, old.id, { role: 'admin' });
    expect(users.remove(admin.id, old.id)).toBe(true);
    // The only active admin is still protected.
    const op = await users.create({ name: 'Op2', email: 'op2@test.local', password: 'Operator1', role: 'operator' });
    expect(() => users.update(op.id, admin.id, { active: false })).toThrow(/last active administrator/);
  });

  it('changing password bumps the token version', async () => {
    const before = users.getRaw(admin.id).tokenVersion;
    await users.changePassword(admin.id, 'Admin@12345', 'NewPass123');
    expect(users.getRaw(admin.id).tokenVersion).toBe(before + 1);
    await expect(users.changePassword(admin.id, 'wrong', 'Another123')).rejects.toThrow(/incorrect/);
  });

  it('disabled users cannot sign in', async () => {
    const v = await users.create({ name: 'V', email: 'v@test.local', password: 'Viewer123', role: 'viewer' });
    users.update(admin.id, v.id, { active: false });
    await expect(users.authenticate('v@test.local', 'Viewer123')).rejects.toThrow(/disabled/);
  });
});
