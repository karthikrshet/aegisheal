import { describe, it, expect, vi, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { reportRoutes } from '../src/routes/reports.js';

const NOW = Date.parse('2026-03-10T12:00:00Z');

const appWith = (incidents) => {
  const app = express();
  app.use('/', reportRoutes({ incidents: { all: () => incidents }, learning: { summary: () => [] } }));
  return app;
};

const incident = (detectedAt, type) => ({ detectedAt, type, status: 'resolved', serviceName: 'demo', severity: 'high' });

afterEach(() => vi.restoreAllMocks());

describe('GET /summary', () => {
  it('counts the same incidents in the totals and in the daily trend', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const rows = [
      incident('2026-03-03T13:00:00Z', 'outside'), // within 7 x 24 h of now, but on the 8th calendar day
      incident('2026-03-04T01:00:00Z', 'first-day'),
      incident('2026-03-10T11:00:00Z', 'today'),
    ];
    const { body } = await request(appWith(rows)).get('/summary?days=7');
    expect(body.trend.map((d) => d.date)).toEqual(['2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09', '2026-03-10']);
    expect(body.trend.reduce((n, d) => n + d.incidents, 0)).toBe(body.total);
    expect(body.total).toBe(2);
    expect(body.byType.map((t) => t.name).sort()).toEqual(['first-day', 'today']);
  });

  it('starts the window at the viewer\'s local midnight', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    // IST (+330): the first bucket, 4 Mar, starts at 2026-03-03T18:30Z.
    const rows = [incident('2026-03-03T18:00:00Z', 'before'), incident('2026-03-03T19:00:00Z', 'after')];
    const { body } = await request(appWith(rows)).get('/summary?days=7&tz=330');
    expect(body.trend[0]).toMatchObject({ date: '2026-03-04', incidents: 1 });
    expect(body.total).toBe(1);
    expect(body.byType).toEqual([{ name: 'after', value: 1 }]);
  });
});
