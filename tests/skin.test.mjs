// Skin routine: morning/night steps, retinol nights, reminder text and the plan upgrade. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPlanV12, makeDefaultState } from '../src/lib/defaults.js';
import { hairAppKey, hairBotKey } from '../src/lib/hair.js';
import { nextRetinol, skinPart, skinReminder } from '../src/lib/skin.js';
import * as ops from '../src/lib/ops.js';

const FRI = '2026-12-25';
const SAT = '2026-12-26';
const MON = '2026-12-28';
const st = (days = {}, settings = {}) => ({ days, settings });
const ids = (p) => p.steps.map((s) => s.id);

test('retinol on Mon, Wed and Fri nights only; other nights skip it and the drying wait', () => {
  const nights = [28, 29, 30, 31].map((d) => skinPart(st(), `2026-12-${d}`, 'pm').retinol);
  assert.deepEqual(nights, [true, false, true, false]);
  assert.deepEqual(ids(skinPart(st(), MON, 'pm')), ['wash', 'dry', 'retinol', 'lotion']);
  assert.deepEqual(ids(skinPart(st(), SAT, 'pm')), ['wash', 'lotion']);
  assert.equal(nextRetinol(st(), SAT), MON);
});

test('no retinol in the morning; sunscreen comes after the lotion', () => {
  for (const k of [FRI, SAT, MON]) assert.deepEqual(ids(skinPart(st({}, { sunscreen: FRI }), k, 'am')), ['wash', 'lotion', 'spf', 'body']);
});

test('sunscreen is a step only from the day it is bought; a ticked day keeps it', () => {
  const d = st();
  assert.deepEqual(ids(skinPart(d, SAT, 'am')), ['wash', 'lotion', 'body']);
  assert.match(skinReminder(d, SAT, 'am').list, /No sunscreen yet: wear a cap/);
  assert.doesNotMatch(skinReminder(d, SAT, 'am').list, /SPF/);
  ops.setSunscreen(d, SAT);
  assert.equal(skinPart(d, FRI, 'am').total, 3);
  assert.equal(skinPart(d, SAT, 'am').total, 4);
  ops.toggleSkinStep(d, SAT, 'am', 'spf');
  ops.setSunscreen(d, null);
  assert.equal(skinPart(d, SAT, 'am').total, 4);
  assert.equal(skinPart(d, MON, 'am').total, 3);
});

test('changing the nights keeps earlier days as they were', () => {
  const d = st();
  ops.setRetinolDays(d, SAT, [6, 1]);
  assert.equal(skinPart(d, FRI, 'pm').retinol, true);
  assert.equal(skinPart(d, SAT, 'pm').retinol, true);
  assert.equal(skinPart(d, '2026-12-30', 'pm').retinol, false);
  ops.setRetinolDays(d, SAT, []);
  assert.equal(d.settings.retinol.length, 1);
  assert.equal(nextRetinol(d, SAT), null);
  assert.match(skinReminder(d, SAT, 'pm').body, /No retinol tonight$/);
});

test('ticking every step finishes that part only; "Done" from a reminder can be taken back', () => {
  const d = st();
  for (const s of skinPart(d, FRI, 'pm').steps) ops.toggleSkinStep(d, FRI, 'pm', s.id);
  assert.equal(skinPart(d, FRI, 'pm').complete, true);
  assert.equal(skinPart(d, FRI, 'am').finished, false);
  ops.toggleSkinStep(d, FRI, 'pm', 'wash');
  assert.equal(skinPart(d, FRI, 'pm').done, 3);
  ops.markDone(d, FRI, `skin-am@${FRI}@11:30`);
  assert.equal(skinPart(d, FRI, 'am').finished, true);
  ops.clearSkinDone(d, FRI, 'am');
  assert.equal(skinPart(d, FRI, 'am').finished, false);
});

test('reminder text', () => {
  const am = skinReminder(st({}, { sunscreen: FRI }), FRI, 'am');
  assert.equal(am.title, 'Skin: morning');
  assert.match(am.list, /^1\. Wash your face: .*\n2\. CeraVe lotion.*\n3\. Sunscreen on face and forearms/);
  assert.equal(skinReminder(st(), FRI, 'pm').title, 'Skin: retinol night');
  assert.match(skinReminder(st(), SAT, 'pm').list, /No retinol tonight\. Next: Monday night$/);
});

test('reminder keys survive the trip to the bot and back', () => {
  for (const k of [`skin-pm@${FRI}@01:00`, `skin-am@${FRI}@11:30`, `hair@${FRI}@11:00`]) assert.equal(hairAppKey(hairBotKey(k)), k);
  assert.equal(hairBotKey(`skin-pm@${FRI}@01:00`), `skin-pm-5@${FRI}@01:00`);
  assert.equal(hairBotKey(`gym@${FRI}@22:00`), `gym@${FRI}@22:00`);
});

test('plan 12 adds both reminders once, at 11:30 AM (from tomorrow) and 1 AM (from tonight)', () => {
  const d = makeDefaultState();
  d.reminders = d.reminders.filter((r) => !r.id.startsWith('skin-'));
  applyPlanV12(d, FRI);
  applyPlanV12(d, FRI);
  const got = d.reminders.filter((r) => r.id.startsWith('skin-')).map((r) => [r.id, r.time, r.since, r.enabled]);
  assert.deepEqual(got, [['skin-am', '11:30', SAT, true], ['skin-pm', '01:00', FRI, true]]);
  assert.equal(d.meta.plan, 12);
});
