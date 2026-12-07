import { describe, it, expect } from 'vitest';
import { JsonStore } from '../src/lib/store.js';
import { SettingsService } from '../src/settings/settingsService.js';
import { testConfig } from './helpers.js';

const load = (saved) => {
  const store = new JsonStore(null);
  store.setDoc('settings', saved);
  return new SettingsService(store, testConfig()).get();
};

describe('SettingsService on start-up', () => {
  it('keeps the saved agent mode when another section is no longer valid', () => {
    const s = load({ agentMode: 'observe', thresholds: { cpuPercent: 5 } });
    expect(s.agentMode).toBe('observe');
    expect(s.thresholds.cpuPercent).toBe(80); // out of range -> that section falls back to defaults
  });

  it('drops unknown action ids instead of re-enabling every action', () => {
    const s = load({ agentMode: 'supervised', allowedActions: ['restart-service', 'format-disk'] });
    expect(s.allowedActions).toEqual(['restart-service']);
    expect(s.agentMode).toBe('supervised');
  });

  it('still loads valid saved settings unchanged', () => {
    const s = load({ agentMode: 'observe', allowedActions: ['clear-cache'] });
    expect(s).toMatchObject({ agentMode: 'observe', allowedActions: ['clear-cache'] });
  });
});
