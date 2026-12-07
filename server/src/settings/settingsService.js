import { badRequest } from '../lib/errors.js';
import { eventBus } from '../lib/eventBus.js';
import { ACTION_IDS, defaultSettings, settingsSchema } from './defaults.js';

/** Deep-merge plain objects (arrays are replaced, not merged). */
function merge(base, patch) {
  if (patch === undefined) return base;
  if (Array.isArray(patch) || typeof patch !== 'object' || patch === null) return patch;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) out[k] = merge(base?.[k], v);
  return out;
}

/**
 * Restore saved settings section by section. A section that no longer validates (for example a
 * range tightened in a newer version) falls back to its defaults on its own, so one stale value
 * cannot silently reset the rest, such as switching an observe-only agent back to autonomous.
 * Unknown action ids are dropped rather than re-enabling every action.
 */
function restore(defaults, saved) {
  const out = { ...defaults };
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return out;
  for (const [key, section] of Object.entries(settingsSchema.shape)) {
    let value = merge(defaults[key], saved[key]);
    if (key === 'allowedActions' && Array.isArray(value)) value = value.filter((id) => ACTION_IDS.includes(id));
    const parsed = section.safeParse(value);
    if (parsed.success) out[key] = parsed.data;
  }
  return out;
}

export class SettingsService {
  constructor(store, config) {
    this.store = store;
    this.defaults = defaultSettings(config);
    this.current = settingsSchema.parse(restore(this.defaults, store.getDoc('settings')));
    store.setDoc('settings', this.current);
  }

  get() {
    return this.current;
  }

  update(patch) {
    if (!patch || typeof patch !== 'object') throw badRequest('Settings payload must be an object');
    const next = merge(this.current, patch);
    const parsed = settingsSchema.safeParse(next);
    if (!parsed.success) {
      throw badRequest('Invalid settings', parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
    }
    this.current = parsed.data;
    this.store.setDoc('settings', this.current);
    eventBus.publish('settings', this.current);
    return this.current;
  }

  reset() {
    this.current = structuredClone(this.defaults);
    this.store.setDoc('settings', this.current);
    eventBus.publish('settings', this.current);
    return this.current;
  }
}
