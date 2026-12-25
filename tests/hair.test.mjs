// Hair routine: weekday plan, swapping a day, coloring rules and the reminder text. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPlanV10, applyPlanV11 } from '../src/lib/defaults.js';
import { barberNote, coloringDue, earliestKeratin, hairDay, hairReminder, keratinInfo, nextColoring, salonMessage } from '../src/lib/hair.js';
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

const colored = (y, m, d) => new Date(y, m, d, 23, 59).getTime();
const noon = (k) => new Date(`${k}T12:00:00`).getTime();

test('keratin plan: starts 4 weeks after the next coloring, and only when a coloring date is saved', () => {
  const s = applyPlanV10({ settings: { hairColoredAt: colored(2026, 11, 13) }, meta: {} });
  assert.deepEqual(s.settings.keratin, { date: '2027-03-13' });
  assert.equal(applyPlanV10({ settings: {}, meta: {} }).settings.keratin, undefined);
  assert.deepEqual(applyPlanV10({ settings: { hairColoredAt: 1, keratin: { date: '2027-05-01' } }, meta: {} }).settings.keratin, { date: '2027-05-01' });
});

test('keratin moves with the coloring, and never closer than 4 weeks after it', () => {
  const s = (at, date) => st({}, { hairColoredAt: at, keratin: { date } });
  const due = (x, key) => keratinInfo(x, key).date;
  const dec = colored(2026, 11, 13);
  assert.equal(due(s(dec, '2027-03-13'), '2026-12-25'), '2027-03-13');
  assert.equal(due(s(dec, '2027-03-13'), '2027-02-18'), '2027-03-18'); // coloring 5 days late, not done yet
  assert.equal(due(s(colored(2027, 1, 20), '2027-03-13'), '2027-02-21'), '2027-03-20'); // colored a week late
  assert.equal(due(s(colored(2027, 1, 6), '2027-03-13'), '2027-02-21'), '2027-03-13'); // colored early: plan stays
  assert.equal(due(s(dec, '2027-03-13'), '2027-03-01'), '2027-03-13'); // that coloring was skipped
  assert.equal(earliestKeratin(s(dec), '2026-12-25', '2027-01-05'), '2027-01-10'); // before the next coloring
});

test('after keratin: 3 dry days, then sulfate-free shampoo for 90 days, coloring 4 weeks later', () => {
  const s = st({}, { hairColoredAt: colored(2027, 1, 13), keratin: { date: '2027-03-13', done: true } });
  const id = (k) => hairDay(s, k, noon(k)).id;
  assert.deepEqual(['2027-03-12', '2027-03-13', '2027-03-14', '2027-03-16', '2027-03-17'].map(id), ['deep', 'dry', 'dry', 'dry', 'wash']);
  const shampoo = (k) => hairDay(s, k, noon(k)).steps.find((x) => x.id === 'shampoo').detail;
  assert.match(shampoo('2027-03-17'), /^Sulfate-free/);
  assert.match(shampoo('2027-06-11'), /^Sulfate-free/);
  assert.match(shampoo('2027-06-14'), /^Absolut Repair/);
  assert.match(shampoo('2027-03-12'), /^Absolut Repair/);
  const r = hairReminder(s, '2027-03-15', noon('2027-03-15'));
  assert.equal(r.title, 'Hair: keep it dry');
  assert.match(r.list, /💇 After keratin: no water on your hair until Wed 17 Mar, then sulfate-free shampoo/);
  assert.match(hairReminder(s, '2027-06-12', noon('2027-06-12')).list, /💇 Keratin: the sulfate-free weeks are over/);
  assert.equal(coloringDue(s, '2027-03-17').date, '2027-04-13'); // already more than 4 weeks away
  s.settings.keratin.date = '2027-03-25';
  assert.deepEqual(coloringDue(s, '2027-03-26'), { date: '2027-04-22', left: 27, moved: true });
});

test('keratin notes: 2 weeks before, then from 3 days before', () => {
  const s = st({}, { hairColoredAt: colored(2027, 1, 13), keratin: { date: '2027-03-13' } });
  const has = (k) => hairReminder(s, k, noon(k)).list.match(/💇 (.*)/)?.[1] || '';
  assert.match(has('2027-02-27'), /^Keratin in 2 weeks, Sat 13 Mar\. Only if your hair has stopped breaking\. Have the salon check your hair and show you the product’s ingredients/);
  assert.equal(has('2027-03-05'), '');
  assert.match(has('2027-03-10'), /^Keratin planned for Sat 13 Mar/);
  assert.match(has('2027-03-12'), /^Keratin is planned for tomorrow, Sat 13 Mar\. .*Order your sulfate-free shampoo today: the first wash is Wed 17 Mar$/);
  assert.match(has('2027-03-13'), /^Keratin is planned for today/);
  assert.match(has('2027-03-20'), /^Keratin was planned/);
  assert.equal(has('2027-03-28'), '');
});

test('barber note: names the coloring before the keratin, and copies as numbered text', () => {
  const s = st({}, { hairColoredAt: colored(2026, 11, 13), keratin: { date: '2027-03-13' } });
  assert.match(barberNote(s, '2026-12-25').hair, /\(last around 13 Feb\)/);
  s.settings.hairColoredAt = colored(2027, 1, 14);
  s.settings.keratin.date = '2027-03-14';
  const n = barberNote(s, '2027-03-14');
  assert.match(n.hair, /\(last on 14 Feb\)/);
  assert.match(n.text, /^Please use only the product whose ingredients you showed me/);
  assert.match(n.text, /glyoxylic acid/);
  assert.match(n.text, /\n1\. Test one small hidden section[^]*\n4\. Flat iron thin sections, 180°C maximum/);
  assert.match(barberNote(st({}, {}), '2027-03-14').hair, /^My hair is colored and breaks easily/);
});

test('salon message: names the keratin date and the coloring, before and after it is done', () => {
  const s = st({}, { hairColoredAt: colored(2026, 11, 13), keratin: { date: '2027-03-13' } });
  const m = salonMessage(s, '2026-12-25');
  assert.match(m.text, /^Hi, I want a men’s keratin smoothing around 13 Mar\. .* I’ll color it again around 13 Feb\.\n\n1\. Which product do you use\?[^]*\n4\. What is the total price/);
  s.settings.hairColoredAt = colored(2027, 1, 13);
  assert.match(salonMessage(s, '2027-02-27').intro, /I last colored it on 13 Feb\.$/);
  assert.match(salonMessage(st({}, {}), '2027-02-27').intro, /^Hi, I want a men’s keratin smoothing\. .*breaking\.$/);
});

test('Dream Coat: Wednesdays only, in place of the oil, on shampooed hair, and not after a keratin', () => {
  const WED = '2026-12-30';
  const has = (s, k) => ids(hairDay(s, k, noon(k))).includes('dream');
  assert.equal(has(st(), WED), false);
  const s = st({}, { dreamCoat: '2026-12-28' });
  assert.deepEqual(ids(hairDay(s, WED, noon(WED))), ['detangle', 'shampoo', 'cond', 'cool-rinse', 'pat', 'dream', 'blow', 'cool']);
  assert.deepEqual(['2026-12-23', '2026-12-28', '2026-12-29', '2027-01-01', '2027-01-06'].map((k) => has(s, k)), [false, false, false, false, true]);
  assert.match(hairReminder(s, WED, noon(WED)).list, /\n6\. Dream Coat on damp hair: Spray until evenly wet · no oil or Tecni\.art today\n7\. Blow-dry/);
  // Swapped days: a deep wash still gets it (without oil on the tips), a rinse doesn't.
  s.days[WED] = { hairType: 'deep' };
  assert.equal(has(s, WED), true);
  assert.ok(!ids(hairDay(s, WED, noon(WED))).includes('oil-tips'));
  s.days[WED] = { hairType: 'rinse' };
  assert.equal(has(s, WED), false);
  // No shampoo within 48 h of coloring, so no Dream Coat either.
  assert.equal(has(st({}, { dreamCoat: '2026-12-01', hairColoredAt: new Date(2026, 11, 29, 20).getTime() }), WED), false);
  // Days already done stay as they were, whether it was added or taken out later.
  assert.equal(has(st({ [WED]: { hair: { oil: 1 } } }, { dreamCoat: '2026-12-01' }), WED), false);
  assert.equal(has(st({ [WED]: { hair: { dream: 1 } } }), WED), true);
  const k = st({}, { dreamCoat: '2026-12-01', keratin: { date: '2027-03-13', done: true } });
  assert.deepEqual(['2027-03-10', '2027-03-17', '2027-06-16'].map((d) => has(k, d)), [true, false, true]);
});

test('Dream Coat: one reminder to order it, on the 1st of next month, unless it is already here', () => {
  const s = applyPlanV11({ days: {}, settings: { dayStartHour: 4 }, meta: {} }, '2026-12-25');
  assert.equal(s.settings.dreamCoatBuy, '2027-01-01');
  const list = (k) => hairReminder(s, k, noon(k)).list;
  assert.match(list('2027-01-01'), /\n🛒 Time to order Dream Coat/);
  assert.doesNotMatch(list('2026-12-31') + list('2027-01-02'), /🛒/);
  s.settings.dreamCoat = '2026-12-30';
  assert.doesNotMatch(list('2027-01-01'), /🛒/);
  assert.equal(applyPlanV11({ settings: { dreamCoat: '2026-12-30' }, meta: {} }, '2026-12-31').settings.dreamCoatBuy, undefined);
});
