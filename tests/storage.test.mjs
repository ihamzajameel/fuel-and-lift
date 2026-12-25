// Loading saved data: a failed plan upgrade or unreadable data must never cost the log. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_VERSION, makeDefaultState } from '../src/lib/defaults.js';
import { SYNC_BASE_KEY, mergeState, stampChanges, summarize } from '../src/lib/merge.js';
import { STORAGE_KEY, clearSafetyCopy, loadInfo, loadState, safetyCopy, saveState } from '../src/lib/storage.js';

const box = new Map();
let limit = Infinity;
globalThis.localStorage = {
  getItem: (k) => box.get(k) ?? null,
  setItem: (k, v) => {
    const others = [...box].reduce((n, [key, x]) => n + (key === k ? 0 : x.length), 0);
    if (others + String(v).length > limit) throw new Error('QuotaExceededError');
    box.set(k, String(v));
  },
  removeItem: (k) => box.delete(k),
};
const fresh = () => {
  box.clear();
  limit = Infinity;
  delete loadInfo.restoredAt;
  delete loadInfo.stuckAt;
};
const food = (id) => ({ id, name: 'Roti', kcal: 120, at: 1 });
const mine = (plan = PLAN_VERSION, days = { '2026-12-24': { foods: [food('a')], water: [] } }) => {
  const s = makeDefaultState();
  return { ...s, days, sessions: [{ id: 's1', date: '2026-12-24', exercises: [] }], meta: { ...s.meta, plan, splitApplied: true } };
};
const put = (s) => box.set(STORAGE_KEY, typeof s === 'string' ? s : JSON.stringify(s));
console.warn = () => {};

test('a first start is empty and leaves no safety copy', () => {
  fresh();
  assert.deepEqual(loadState().days, {});
  assert.equal(safetyCopy(), null);
});

test('a failed upgrade step keeps all data, undoes its half-done change, and is retried next time', () => {
  fresh();
  put(mine(9));
  const bad = [
    [10, (d) => (d.meta.plan = 10)],
    [
      11,
      (d) => {
        d.days = {};
        throw new Error('boom');
      },
    ],
    [12, () => assert.fail('must not run after a failed step')],
  ];
  const s = loadState(bad);
  assert.equal(s.days['2026-12-24'].foods.length, 1);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.meta.plan, 10);
  assert.equal(loadInfo.stuckAt, 11);
  assert.equal(safetyCopy().days, 1); // copied before the upgrade
  saveState(s);
  assert.equal(loadState([[11, (d) => (d.meta.plan = 11)]]).meta.plan, 11);
});

test('every real upgrade step still runs, from the oldest plan to the newest', () => {
  fresh();
  put(mine(1));
  const s = loadState();
  assert.equal(s.meta.plan, PLAN_VERSION);
  assert.equal(s.meta.planNotice, true);
  assert.equal(s.days['2026-12-24'].foods.length, 1);
  assert.equal(loadInfo.stuckAt, undefined);
});

test('unreadable data: the safety copy is used, and the unreadable text is set aside', () => {
  for (const broken of ['{"days":{"2026', 'null', '{}']) {
    fresh();
    put(mine());
    loadState();
    put(broken);
    const s = loadState();
    assert.equal(s.days['2026-12-24'].foods.length, 1, broken);
    assert.ok(loadInfo.restoredAt > 0);
    assert.equal(box.get('fuel-lift:unreadable'), broken);
  }
});

test('after a restore, newer entries on the server come back instead of being deleted', () => {
  fresh();
  put(mine());
  loadState();
  const server = stampChanges(mine(PLAN_VERSION, { '2026-12-24': { foods: [food('a')], water: [] }, '2026-12-25': { foods: [food('b')], water: [] } }), null, 5);
  box.set(SYNC_BASE_KEY, JSON.stringify({ rev: 7, sum: summarize(server) }));
  put('oops');
  const s = loadState();
  const base = JSON.parse(box.get(SYNC_BASE_KEY));
  assert.equal(base.rev, -1); // fetch the server copy again
  const merged = mergeState(stampChanges(s, base.sum, 9), server);
  assert.deepEqual(Object.keys(merged.days).sort(), ['2026-12-24', '2026-12-25']);
  assert.deepEqual(merged.sync.tomb, {});
});

test('the copy is refreshed once a day, never with empty data, and erased on request', () => {
  fresh();
  put(mine());
  loadState();
  put(mine(PLAN_VERSION, { '2026-12-24': {}, '2026-12-25': {} }));
  loadState();
  assert.equal(safetyCopy().days, 1); // same day: kept
  box.set('fuel-lift:safetyAt', String(Date.now() - 21 * 3600e3));
  loadState();
  assert.equal(safetyCopy().days, 2);
  box.set('fuel-lift:safetyAt', '1');
  put(makeDefaultState());
  loadState();
  assert.equal(safetyCopy().days, 2);
  clearSafetyCopy();
  assert.equal(safetyCopy(), null);
});

test('when storage is full, saving today wins over keeping the copy', () => {
  fresh();
  const s = mine();
  put(s);
  loadState();
  limit = JSON.stringify(s).length + 200;
  s.days['2026-12-25'] = { foods: [food('c')], water: [] };
  assert.equal(saveState(s), true);
  assert.equal(Object.keys(JSON.parse(box.get(STORAGE_KEY)).days).length, 2);
});
