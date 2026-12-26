import { applyPlanV10, applyPlanV11, applyPlanV12, applyPlanV13, applyPlanV2, applyPlanV3, applyPlanV4, applyPlanV5, applyPlanV6, applyPlanV7, applyPlanV8, applyPlanV9, ensureWeeklySplit, makeDefaultState, PLAN_VERSION } from './defaults.js';
import { SYNC_BASE_KEY, carryOver, summarize } from './merge.js';
import { dayKey } from './time.js';

export const STORAGE_KEY = 'fuel-lift:v1';
// The safety copy: your data as it last loaded fine, refreshed about once a day and before every plan upgrade.
const SAFETY_KEY = 'fuel-lift:safety';
const SAFETY_AT = 'fuel-lift:safetyAt';
const UNREADABLE_KEY = 'fuel-lift:unreadable'; // data that couldn't be read, set aside instead of overwritten
const SAFETY_EVERY = 20 * 3600e3;

const todayOf = (d) => dayKey(new Date(), d.settings.dayStartHour);
/** Plan upgrades, oldest first: [version, change]. */
const STEPS = [
  [
    2,
    (d) => {
      applyPlanV2(d, todayOf(d));
      d.meta.planNotice = true;
    },
  ],
  [3, applyPlanV3],
  [4, applyPlanV4],
  [5, applyPlanV5],
  [6, applyPlanV6],
  [7, applyPlanV7],
  [8, applyPlanV8],
  [9, (d) => applyPlanV9(d, todayOf(d))],
  [10, applyPlanV10],
  [11, (d) => applyPlanV11(d, todayOf(d))],
  [12, (d) => applyPlanV12(d, todayOf(d))],
  [13, applyPlanV13],
];

/** What happened while loading, for one message when the app opens: { restoredAt } or { stuckAt }. */
export const loadInfo = {};

export function migrate(raw, steps = STEPS) {
  const d = makeDefaultState();
  const s = raw && typeof raw === 'object' ? raw : {};
  const plan = Number(s.meta?.plan) || 1;
  let out = {
    ...d,
    ...s,
    profile: { ...d.profile, ...(s.profile || {}) },
    targets: { ...d.targets, ...(s.targets || {}) },
    settings: { ...d.settings, ...(s.settings || {}) },
    meta: { ...d.meta, ...(s.meta || {}) },
    program: s.program && Array.isArray(s.program.days) ? s.program : d.program,
    supplements: Array.isArray(s.supplements) ? s.supplements : d.supplements,
    presets: Array.isArray(s.presets) ? s.presets : d.presets,
    reminders: Array.isArray(s.reminders) ? s.reminders : d.reminders,
    sessions: Array.isArray(s.sessions) ? s.sessions : [],
    body: Array.isArray(s.body) ? s.body : [],
    days: s.days && typeof s.days === 'object' ? s.days : {},
    version: d.version,
  };
  out.meta.plan = plan;
  if (plan >= 2) ensureWeeklySplit(out);
  // Each step works on its own copy. If one fails, your data stays as it was and that step is tried again next time.
  for (const [version, change] of steps) {
    if (out.meta.plan >= version) continue;
    const next = structuredClone(out);
    try {
      change(next);
    } catch (e) {
      console.warn(`Plan upgrade ${version} failed`, e);
      loadInfo.stuckAt = version;
      break;
    }
    out = next;
  }
  return out;
}

const parseState = (raw) => {
  const s = JSON.parse(raw);
  if (!s || typeof s !== 'object' || !s.days) throw new Error('Not Fuel & Lift data');
  return s;
};
const hasData = (s) => Object.keys(s.days || {}).length > 0 || s.sessions?.length > 0;

/** Loading may have upgraded the data: tell sync that those changes aren't edits. */
function keepSyncBase(saved, state) {
  try {
    const base = JSON.parse(localStorage.getItem(SYNC_BASE_KEY));
    if (base?.sum) localStorage.setItem(SYNC_BASE_KEY, JSON.stringify({ ...base, sum: carryOver(base.sum, saved, state) }));
  } catch {
    /* storage full or blocked: sync still works, it just treats the upgrade as an edit */
  }
}

/** Refresh the safety copy with data that just loaded fine. Empty data never replaces it. */
function keepSafetyCopy(raw, saved) {
  try {
    const age = Date.now() - (Number(localStorage.getItem(SAFETY_AT)) || 0);
    const upgrading = (Number(saved.meta?.plan) || 1) < PLAN_VERSION;
    if (!hasData(saved) || (age >= 0 && age < SAFETY_EVERY && !upgrading)) return;
    localStorage.setItem(SAFETY_KEY, raw);
    localStorage.setItem(SAFETY_AT, String(Date.now()));
  } catch (e) {
    console.warn('Could not keep a safety copy', e);
  }
}

/** The safety copy: { at, days, sessions, raw }. Null if there is none. */
export function safetyCopy() {
  try {
    const raw = localStorage.getItem(SAFETY_KEY);
    if (!raw) return null;
    const s = parseState(raw);
    return { at: Number(localStorage.getItem(SAFETY_AT)) || 0, days: Object.keys(s.days).length, sessions: s.sessions?.length || 0, raw };
  } catch {
    return null;
  }
}

/** For "Erase all data": nothing should be left behind. */
export function clearSafetyCopy() {
  for (const k of [SAFETY_KEY, SAFETY_AT, UNREADABLE_KEY]) localStorage.removeItem(k);
}

export function loadState(steps) {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefaultState();
    const saved = parseState(raw);
    const state = migrate(saved, steps);
    keepSafetyCopy(raw, saved);
    keepSyncBase(saved, state);
    return state;
  } catch (e) {
    console.warn('Could not read saved data', e);
  }
  try {
    if (raw) localStorage.setItem(UNREADABLE_KEY, raw);
  } catch {
    /* storage full or blocked */
  }
  const copy = safetyCopy();
  if (copy) {
    try {
      const state = migrate(JSON.parse(copy.raw), steps);
      // Tell sync this is what it last saw, so anything newer on the server is added back, not deleted.
      localStorage.setItem(SYNC_BASE_KEY, JSON.stringify({ rev: -1, sum: summarize(state) }));
      loadInfo.restoredAt = copy.at;
      return state;
    } catch (e) {
      console.warn('Could not read the safety copy', e);
    }
  }
  return makeDefaultState();
}

export function saveState(state) {
  const text = JSON.stringify(state);
  try {
    try {
      localStorage.setItem(STORAGE_KEY, text);
    } catch {
      clearSafetyCopy(); // out of space: today's data matters more than the copy
      localStorage.setItem(STORAGE_KEY, text);
    }
    return true;
  } catch (e) {
    console.warn('Could not save', e);
    return false;
  }
}

export function makeBackup(state) {
  return {
    app: 'fuel-lift',
    format: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

/** Accepts a wrapped backup or a raw state object. Throws a readable error. */
export function parseBackup(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const data = obj && obj.app === 'fuel-lift' ? obj.data : obj;
  if (!data || typeof data !== 'object' || !('days' in data) || !('program' in data)) {
    throw new Error('This does not look like a Fuel & Lift backup.');
  }
  return migrate(data);
}
