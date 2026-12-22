// Hair care & styling routine: what to do each weekday, products, rules, and the coloring schedule.
import { dayKey, parseYmd } from './time';

export const HAIR_PRODUCTS = [
  { id: 'pre', name: 'EverPure Bond Repair Treatment', brand: "L'Oréal", role: 'Pre-shampoo', amount: '1.5–2 tsp', when: '1–2× a week' },
  { id: 'shampoo', name: 'Absolut Repair Shampoo', brand: "L'Oréal Professionnel", role: 'Shampoo', amount: '5 ml', when: '3× a week' },
  { id: 'conditioner', name: 'Absolut Repair Conditioner', brand: "L'Oréal Professionnel", role: 'Conditioner', amount: '1.5–2 tsp', when: 'Every wash or rinse' },
  { id: 'comb', name: 'Wide-tooth comb', role: 'Detangler', when: 'In the shower, with conditioner only' },
  { id: 'oil', name: 'Absolut Repair Hair Oil', brand: "L'Oréal Professionnel", role: 'Oil / heat shield', amount: '1 pump damp · ½ pump dry tips' },
  { id: 'spray', name: 'Tecni.art All-in-1 Performer Spray', brand: "L'Oréal", role: 'Heat & refresh spray', amount: '2–4 mists' },
  { id: 'tools', name: 'Philips dryer + Beardo small round brush', role: 'Styling tools', when: 'Narrow nozzle, finish on Cool Shot' },
];

export const HAIR_RULES = [
  { id: 'temp', title: 'Water', text: 'Cool or lukewarm only, never hot. It protects your dark brown color.' },
  { id: 'place', title: 'Placement', text: 'Pre-shampoo, conditioner, spray and oil go on mid-lengths and ends only. Skip the roots.' },
  { id: 'dry', title: 'Drying', text: 'Pat dry with a soft t-shirt or microfiber towel. Never rub.' },
  { id: 'blow', title: 'Blow-dry direction', text: 'Nozzle always points strictly downward, root to tip. Finish with a 20 s Cool Shot.' },
  { id: 'spray', title: 'Spray', text: 'After Tecni.art on dry hair, wait 60 s until completely dry to the touch before any heat.' },
];

// `timer`: seconds offered as one-tap timers. `optional` steps don't count toward "done".
const S = {
  damp: { id: 'damp', title: 'Damp your hair', detail: 'Cool or lukewarm water' },
  pre: { id: 'pre', title: 'Pre-shampoo on lengths', detail: 'EverPure Bond Repair · 1.5–2 tsp · leave 5–10 min', timer: [300, 600], timerDone: 'Rinse it out now' },
  preRinse: { id: 'pre-rinse', title: 'Rinse' },
  shampoo: { id: 'shampoo', title: 'Shampoo your scalp', detail: 'Absolut Repair Shampoo · 5 ml' },
  cond: { id: 'cond', title: 'Conditioner + wide-tooth comb', detail: 'Lengths only · 1.5–2 tsp' },
  coolRinse: { id: 'cool-rinse', title: 'Cool rinse' },
  pat: { id: 'pat', title: 'Pat dry', detail: 'Soft t-shirt or microfiber towel, never rub' },
  oilDamp: { id: 'oil', title: 'Oil on damp ends', detail: 'Absolut Repair Hair Oil · 1 pump' },
  blow: { id: 'blow', title: 'Blow-dry straight with the round brush', detail: 'Nozzle down, root to tip', guide: true },
  cool: { id: 'cool', title: 'Cool Shot', detail: '20 s to lock it in', timer: [20], timerDone: 'Cool Shot done' },
  oilTips: { id: 'oil-tips', title: 'Oil on tips', detail: '½ pump', optional: true },
  keepDry: { id: 'keep-dry', title: 'Keep hair dry in the shower' },
  mist: { id: 'mist', title: 'Mist Tecni.art on dry lengths', detail: '2–3 sprays' },
  wait: { id: 'wait', title: 'Wait until dry to the touch', detail: '60 s before any heat', timer: [60], timerDone: "If it's dry to the touch, start drying" },
  touchUp: { id: 'touch-up', title: 'Quick blow-dry touch-up', detail: 'Round brush, nozzle down', guide: true },
  waterRinse: { id: 'water-rinse', title: 'Cool water rinse', detail: 'No shampoo today' },
  airOrBlow: { id: 'air-or-blow', title: 'Air dry or blow-dry', detail: 'Your choice', guide: true },
  noHeat: { id: 'no-heat', title: 'No heat styling', detail: 'Leave the dryer off today' },
  sweatRinse: { id: 'sweat-rinse', title: 'Cool water rinse', detail: 'Only if sweaty', optional: true },
  oilDry: { id: 'oil-dry', title: 'Oil on dry tips', detail: '½ pump, only if needed', optional: true },
};

export const HAIR_TYPES = {
  deep: { name: 'Deep wash', short: 'Deep', tone: 'f', steps: [S.damp, S.pre, S.preRinse, S.shampoo, S.cond, S.coolRinse, S.pat, S.oilDamp, S.blow, S.cool, S.oilTips] },
  refresh: { name: 'No-wash refresh', short: 'Refresh', tone: 'lift', steps: [S.keepDry, S.mist, S.wait, S.touchUp, S.cool] },
  rinse: { name: 'Water rinse', short: 'Rinse', tone: 'water', steps: [S.waterRinse, S.cond, S.pat, S.oilDamp, S.airOrBlow] },
  wash: { name: 'Regular wash', short: 'Wash', tone: 'water', steps: [S.shampoo, S.cond, S.coolRinse, S.pat, S.oilDamp, S.blow, S.cool] },
  rest: { name: 'Rest day', short: 'Rest', tone: 'kcal', steps: [S.noHeat, S.sweatRinse, S.oilDry] },
};

// Index = Date.getDay() (0 = Sunday)
const WEEK = ['rest', 'deep', 'refresh', 'rinse', 'wash', 'refresh', 'deep'];
export const hairType = (key) => WEEK[parseYmd(key).getDay()];

// ---------- Coloring (every 2 months) ----------
export const COLOR_WAIT_MS = 48 * 3600e3;

/** Date of the next coloring: 2 months on, kept inside the month (31 Dec -> 28 Feb). */
export function nextColoring(at) {
  const d = new Date(at);
  const n = new Date(d.getFullYear(), d.getMonth() + 2, 1);
  n.setDate(Math.min(d.getDate(), new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()));
  return n;
}

/**
 * Steps for a day, with coloring applied: no pre-shampoo on the day you color, no shampoo for 48 h after.
 * A skipped step gets `skip` (the reason). `now` matters on the day the 48 h run out.
 */
export function hairSteps(key, { coloredAt, startHour = 4, now = Date.now() } = {}) {
  const steps = HAIR_TYPES[hairType(key)].steps;
  if (!coloredAt) return steps;
  const dyeDay = dayKey(new Date(coloredAt), startHour) === key;
  const okAt = coloredAt + COLOR_WAIT_MS;
  const start = parseYmd(key);
  start.setHours(startHour, 0, 0, 0);
  const held = key >= dayKey(new Date(coloredAt), startHour) && okAt > Math.max(start.getTime(), now);
  return steps.map((s) => {
    if (dyeDay && (s.id === 'pre' || s.id === 'pre-rinse')) return { ...s, skip: 'Not on coloring day' };
    if (held && s.id === 'shampoo') return { ...s, skip: 'hold', okAt };
    return s;
  });
}

/** Steps that count, how many are ticked, and whether the day is complete. */
export function hairProgress(steps, ticks = {}) {
  const need = steps.filter((s) => !s.optional && !s.skip);
  const done = need.filter((s) => ticks[s.id]).length;
  return { done, total: need.length, complete: need.length > 0 && done === need.length };
}
