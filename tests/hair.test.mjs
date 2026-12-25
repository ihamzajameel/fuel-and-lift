// Hair routine: weekday plan, swapping a day, coloring rules and the reminder text. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { coloringDue, hairDay, hairReminder, nextColoring } from '../src/lib/hair.js';
import * as ops from '../src/lib/ops.js';
import { ymd } from '../src/lib/time.js';

const TUE = '2026-12-22';
const at = (d, h = 11) => new Date(2026, 11, d, h).getTime();
const st = (days = {}, settings = {}) => ({ days, settings: { dayStartHour: 4, ...settings } });
const ids = (d) => d.steps.filter((s) => !s.skip).map((s) => s.id);

test('usual week: shampoo 3 times, pre-shampoo twice, one rest day', () => {
  const week = [28, 29, 30, 31, 32, 33, 34].map((d) => hairDay(st(), ymd(new Date(2026, 11, d)), at(d)));
  assert.deepEqual(week.map((d) => d.id), ['deep', 'refresh', 'wash', 'refresh', 'deep', 'rinse', 'rest']);
  assert.equal(week.filter((d) => ids(d).includes('shampoo')).length, 3);
  assert.equal(week.filter((d) => ids(d).includes('pre')).length, 2);
});

test('the new week starts on 24 Dec 2026; days before it keep the old routine', () => {
  const id = (d) => hairDay(st(), `2026-12-${d}`, at(d)).id;
  assert.deepEqual([16, 17, 18, 19, 22, 23].map(id), ['rinse', 'wash', 'refresh', 'deep', 'refresh', 'rinse']);
  assert.deepEqual([24, 25, 26, 27].map(id), ['refresh', 'deep', 'rinse', 'rest']);
});

test('wash days start with loosening tangles, from 26 Dec 2026 so earlier days stay finished', () => {
  const first = (d, days) => hairDay(st(days), ymd(new Date(2026, 11, d)), at(d)).steps[0].id;
  assert.equal(first(25), 'damp');
  assert.equal(first(28), 'detangle');
  assert.equal(first(30), 'detangle');
  assert.equal(first(26), 'water-rinse');
  assert.equal(first(29), 'keep-dry');
  assert.equal(first(26, { '2026-12-26': { hairType: 'wash' } }), 'detangle');
  const r = hairReminder(st(), '2026-12-28', at(28));
  assert.match(r.list, /^1\. Loosen tangles before wetting: Dry hair · fingers, then wide-tooth comb\n2\. Damp your hair/);
  assert.match(r.body, /^Loosen tangles → Pre-shampoo/);
  const all = ['damp', 'pre', 'pre-rinse', 'shampoo', 'cond', 'cool-rinse', 'pat', 'oil', 'blow', 'cool'];
  const ticks = Object.fromEntries(all.map((k) => [k, 1]));
  assert.equal(hairDay(st({ '2026-12-25': { hair: ticks } }), '2026-12-25').finished, true);
  assert.equal(hairDay(st({ '2026-12-28': { hair: ticks } }), '2026-12-28').finished, false);
});

test('"Every Friday" changes that weekday from then on, not earlier or other days', () => {
  const s = st({ '2027-01-01': { hairType: 'rest' } });
  const id = (k) => hairDay(s, k).id;
  ops.setHairUsual(s, '2027-01-01', 'wash');
  assert.deepEqual(['2026-12-25', '2027-01-01', '2027-01-08', '2027-01-07'].map(id), ['deep', 'wash', 'wash', 'refresh']);
  assert.equal(hairReminder(s, '2027-01-08', new Date(2027, 0, 8, 11).getTime()).title, 'Hair: regular wash');
  ops.setHairUsual(s, '2027-01-01', 'rinse'); // same day again: replaces, no pile-up
  ops.setHairUsual(s, '2027-01-15', 'deep');
  assert.deepEqual(['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22'].map(id), ['rinse', 'rinse', 'deep', 'deep']);
  assert.equal(s.settings.hairUsual[5].length, 2);
});

test('swapping a day changes its steps and reminder, and only that day', () => {
  const s = st({ [TUE]: { hairType: 'wash' } });
  const d = hairDay(s, TUE, at(22));
  assert.equal(d.id, 'wash');
  assert.equal(d.usual, 'refresh');
  assert.ok(ids(d).includes('shampoo'));
  assert.equal(hairReminder(s, TUE, at(22)).title, 'Hair: regular wash');
  assert.equal(hairReminder(s, '2026-12-29', at(29)).title, 'Hair: no-wash refresh');
  assert.equal(hairDay(st({ [TUE]: { hairType: 'nonsense' } }), TUE).id, 'refresh');
});

test('a day is finished by ticking the required steps or by Done in the reminder', () => {
  const tick = Object.fromEntries(['keep-dry', 'mist', 'wait', 'touch-up', 'cool'].map((k) => [k, 1]));
  assert.equal(hairDay(st({ [TUE]: { hair: tick } }), TUE).finished, true);
  assert.equal(hairDay(st({ [TUE]: { hair: { mist: 1 } } }), TUE).finished, false);
  const done = hairDay(st({ [TUE]: { done: { [`hair@${TUE}@11:00`]: 1 } } }), TUE);
  assert.deepEqual([done.finished, done.marked, done.complete], [true, true, false]);
});

test('coloring holds shampoo for 48 h, also on a swapped day', () => {
  const s = st({ '2026-12-23': { hairType: 'wash' } }, { hairColoredAt: at(22, 21) });
  assert.equal(hairDay(s, '2026-12-23', at(23)).steps.find((x) => x.id === 'shampoo').skip, 'hold');
  assert.match(hairReminder(s, '2026-12-23', at(23)).list, /⚠️ No shampoo until Thu 9:00 PM/);
});

test('coloring due note: from 3 days before until 2 weeks after', () => {
  const s = st({}, { hairColoredAt: new Date(2026, 9, 25, 12).getTime() }); // 25 Oct -> due 25 Dec
  assert.equal(coloringDue(st(), TUE), null);
  assert.deepEqual(coloringDue(s, TUE), { date: '2026-12-25', left: 3 });
  assert.doesNotMatch(hairReminder(s, '2026-12-21', at(21)).list, /🎨/);
  assert.match(hairReminder(s, TUE, at(22)).list, /🎨 Coloring due around/);
  assert.match(hairReminder(s, '2026-12-25', at(25)).list, /🎨 Coloring is due today/);
  assert.match(hairReminder(s, '2027-01-08', at(39)).list, /🎨 Coloring was due/);
  assert.doesNotMatch(hairReminder(s, '2027-01-09', at(40)).list, /🎨/);
  assert.equal(ymd(nextColoring(new Date(2026, 11, 31))), '2027-02-28');
});
