// Hair care & styling routine: what to do each weekday, products, rules, and the coloring schedule.
import { WEEKDAYS, addDays, dayKey, daysBetween, fmtShortDate, fmtTime, parseYmd, ymd } from './time.js';

export const HAIR_PRODUCTS = [
  { id: 'pre', name: 'EverPure Bond Repair Treatment', brand: "L'Oréal", role: 'Pre-shampoo', amount: '1.5–2 tsp', when: '1–2× a week' },
  { id: 'shampoo', name: 'Absolut Repair Shampoo', brand: "L'Oréal Professionnel", role: 'Shampoo', amount: '5 ml', when: '3× a week' },
  { id: 'conditioner', name: 'Absolut Repair Conditioner', brand: "L'Oréal Professionnel", role: 'Conditioner', amount: '1.5–2 tsp', when: 'Every wash or rinse' },
  { id: 'comb', name: 'Wide-tooth comb', role: 'Detangler', when: 'On dry hair before a wash, then in the shower with conditioner' },
  { id: 'oil', name: 'Absolut Repair Hair Oil', brand: "L'Oréal Professionnel", role: 'Oil / heat shield', amount: '1 pump damp · ½ pump dry tips' },
  { id: 'spray', name: 'Tecni.art All-in-1 Performer Spray', brand: "L'Oréal", role: 'Heat & refresh spray', amount: '2–4 mists' },
  { id: 'tools', name: 'Philips dryer + Beardo small round brush', role: 'Styling tools', when: 'Narrow nozzle, finish on Cool Shot' },
];

export const HAIR_RULES = [
  { id: 'temp', title: 'Water', text: 'Cool or lukewarm only, never hot. It protects your dark brown color.' },
  { id: 'place', title: 'Placement', text: 'Pre-shampoo, conditioner, spray and oil go on mid-lengths and ends only. Skip the roots.' },
  { id: 'dry', title: 'Drying', text: 'Pat dry with a soft t-shirt or microfiber towel. Never rub.' },
  { id: 'direction', title: 'Blow-dry direction', text: 'Nozzle always points strictly downward, root to tip. Finish with a 20 s Cool Shot.' },
  { id: 'spray', title: 'Spray', text: 'After Tecni.art on dry hair, wait 60 s until completely dry to the touch before any heat.' },
];

// `timer`: seconds offered as one-tap timers. `optional` steps don't count toward "done".
// `short`: how a main step reads in the one-line version (in-app reminder). `tip`: shown in guided mode.
// `auto`: its timer starts by itself in guided mode. `how`: a short numbered how-to, behind "See how" in the list.
// `from`: the first day a step added later applies, so days already finished stay finished.
const S = {
  detangle: {
    id: 'detangle',
    from: '2026-12-26',
    short: 'Loosen tangles',
    title: 'Loosen tangles before wetting',
    detail: 'Dry hair · fingers, then wide-tooth comb',
    how: [
      'Do it while your hair is still dry, before the shower.',
      'Loosen any knots with your fingers first.',
      'Comb gently with the wide-tooth comb, from the tips up.',
      'Stop at a knot and work it loose. Don’t pull through it.',
    ],
    tip: 'Full-length hairs with a tiny white dot at one end are normal shedding. Short, snapped pieces are breakage.',
  },
  damp: { id: 'damp', title: 'Damp your hair', detail: 'Cool or lukewarm water' },
  pre: {
    id: 'pre',
    short: 'Pre-shampoo',
    title: 'Pre-shampoo on lengths',
    detail: 'EverPure Bond Repair · 1.5–2 tsp · leave 5–10 min',
    timer: [300, 600],
    timerDone: 'Rinse it out now',
    how: [
      'Squeeze out extra water first. Hair should be damp, not dripping.',
      'Spread it on your palms and smooth it down the lengths, in one direction.',
      'Don’t rub, scrunch or comb it in.',
      'Leave it alone while the timer runs. 5 minutes is enough if your hair is breaking.',
      'Let the water run down through your hair to rinse it.',
    ],
    tip: 'Mid-lengths and ends only, not the roots.',
  },
  preRinse: { id: 'pre-rinse', title: 'Rinse' },
  shampoo: { id: 'shampoo', short: 'Shampoo', title: 'Shampoo your scalp', detail: 'Absolut Repair Shampoo · 5 ml', tip: 'Cool or lukewarm water, never hot.' },
  cond: {
    id: 'cond',
    short: 'Conditioner + comb',
    title: 'Conditioner + wide-tooth comb',
    detail: 'Lengths only · 1.5–2 tsp',
    how: [
      'Smooth it on and wait 1–2 minutes, so your hair gets slippery.',
      'Separate knots with your fingers first.',
      'Comb from the tips up. Hold the hair above a knot so it doesn’t pull.',
    ],
    tip: 'Once your hair is wet, comb only while the conditioner is in.',
  },
  coolRinse: { id: 'cool-rinse', title: 'Cool rinse', tip: 'Never hot. It protects your dark brown color.' },
  pat: { id: 'pat', title: 'Pat dry', detail: 'Soft t-shirt or microfiber towel, never rub' },
  oilDamp: { id: 'oil', short: '1 pump oil', title: 'Oil on damp ends', detail: 'Absolut Repair Hair Oil · 1 pump', tip: 'Mid-lengths and ends only, not the roots.' },
  blow: { id: 'blow', short: 'Blow-dry', title: 'Blow-dry straight with the round brush', detail: 'Nozzle down, root to tip', guide: true, tip: 'Dry it to about 80% first, then use the brush. Keep the dryer about 15 cm away and moving.' },
  cool: { id: 'cool', short: 'Cool Shot', title: 'Cool Shot', detail: '20 s to lock it in', timer: [20], timerDone: 'Cool Shot done', tip: 'Keep the brush in the tips, twisted slightly in.' },
  oilTips: { id: 'oil-tips', title: 'Oil on tips', detail: '½ pump', optional: true },
  keepDry: { id: 'keep-dry', short: 'Keep hair dry', title: 'Keep hair dry in the shower' },
  mist: {
    id: 'mist',
    short: '2–3 mists',
    title: 'Mist Tecni.art on dry lengths',
    detail: '2–3 sprays · 15–20 cm away',
    how: [
      'Start with fully dry hair. Loosen tangles with your fingers.',
      'Hold the bottle 15–20 cm away, about a hand’s length.',
      'Mist while moving your hand: fringe, top, then sides or back if needed. Middle to tips, not the roots.',
      'Cover your eyes for the fringe. If any gets in, rinse with water.',
      'Run your fingers through to spread it. Don’t rinse it out.',
    ],
    tip: 'Hair flat or greasy after? Use one mist less next time.',
  },
  wait: { id: 'wait', short: 'Wait 60 s', title: 'Wait until dry to the touch', detail: '60 s before any heat', timer: [60], auto: true, timerDone: "If it's dry to the touch, start drying" },
  touchUp: { id: 'touch-up', short: 'Blow-dry touch-up', title: 'Quick blow-dry touch-up', detail: 'Round brush, nozzle down', guide: true, tip: 'Keep the dryer about 15 cm away and moving.' },
  waterRinse: { id: 'water-rinse', short: 'Cool rinse', title: 'Cool water rinse', detail: 'No shampoo today' },
  airOrBlow: { id: 'air-or-blow', short: 'Air dry or blow-dry', title: 'Air dry or blow-dry', detail: 'Your choice', guide: true, tip: 'If you blow-dry: nozzle down, root to tip, then Cool Shot.' },
  noHeat: { id: 'no-heat', short: 'No heat today', title: 'No heat styling', detail: 'Leave the dryer off today' },
  sweatRinse: { id: 'sweat-rinse', short: 'Rinse if sweaty', title: 'Cool water rinse', detail: 'Only if sweaty', optional: true },
  dryKeep: { id: 'dry-keep', short: 'Keep hair completely dry', title: 'Keep hair completely dry', detail: 'No washing, steam or heavy sweating. Cover it in the shower.' },
  dryLoose: { id: 'dry-loose', short: 'Leave it loose', title: 'Leave it loose', detail: 'No clips, ties, hats or styling products' },
  dryFix: { id: 'dry-fix', title: 'If it gets wet', detail: 'Dry it straight away', optional: true },
  oilDry: { id: 'oil-dry', short: '½ pump oil on tips if needed', title: 'Oil on dry tips', detail: '½ pump, only if needed', optional: true },
};

// ---------- Dream Coat (settings.dreamCoat = the first day it applies) ----------
export const DREAM_DAY = 3; // Wednesday: once a week, and one use lasts 3-4 washes
export const DREAM_COAT = { id: 'dream', name: 'Dream Coat Supernatural Spray', brand: 'Color Wow', role: 'Smoothing spray', amount: 'Until evenly wet', when: 'Once a week, Wednesday, instead of the oil' };
export const DREAM_HOW = [
  'Shampoo, condition and pat dry as usual. Your hair should be damp, not dripping.',
  'Skip the oil, Tecni.art and any other product that day.',
  'Part your hair into fringe, top and sides. Spray each part on top and underneath until it’s evenly wet. Cover your eyes for the fringe.',
  'Smooth it through with your fingers. Don’t rinse it out.',
  'Blow-dry straight away until fully dry, with the round brush and a gentle pull, on low or medium heat.',
];
const DREAM = {
  id: 'dream',
  short: 'Dream Coat',
  title: 'Dream Coat on damp hair',
  detail: 'Spray until evenly wet · no oil or Tecni.art today',
  how: DREAM_HOW.slice(2, 4),
  tip: 'The dryer’s heat makes it work, so don’t air dry today.',
};
/** The day to order it (settings.dreamCoatBuy), unless it's already here. */
export const dreamCoatNote = (state, key) => (state.settings.dreamCoatBuy === key && !state.settings.dreamCoat ? 'Time to order Dream Coat. When it arrives, tap “I have it” under Care → Hair' : '');
/** Dream Coat takes the place of the oil, and nothing goes on top of it. */
const withDreamCoat = (steps) =>
  steps
    .filter((s) => s.id !== 'oil-tips')
    .map((s) => (s.id === 'oil' ? DREAM : s.id === 'blow' ? { ...s, detail: 'Low or medium heat, gentle pull, until fully dry' } : s));

export const HAIR_TYPES = {
  deep: { name: 'Deep wash', short: 'Deep', tone: 'f', steps: [S.detangle, S.damp, S.pre, S.preRinse, S.shampoo, S.cond, S.coolRinse, S.pat, S.oilDamp, S.blow, S.cool, S.oilTips] },
  refresh: { name: 'No-wash refresh', short: 'Refresh', tone: 'lift', steps: [S.keepDry, S.mist, S.wait, S.touchUp, S.cool] },
  rinse: { name: 'Water rinse', short: 'Rinse', tone: 'water', steps: [S.waterRinse, S.cond, S.pat, S.oilDamp, S.airOrBlow] },
  wash: { name: 'Regular wash', short: 'Wash', tone: 'water', steps: [S.detangle, S.shampoo, S.cond, S.coolRinse, S.pat, S.oilDamp, S.blow, S.cool] },
  rest: { name: 'Rest day', short: 'Rest', tone: 'kcal', steps: [S.noHeat, S.sweatRinse, S.oilDry] },
  // Only right after a keratin treatment, so it can't be picked under "Change".
  dry: { name: 'Keep it dry', short: 'Dry', tone: 'c', auto: true, steps: [S.dryKeep, S.dryLoose, S.dryFix] },
};

// The usual week, by the date it started, so days already done keep the routine they had.
// Index = Date.getDay() (0 = Sunday)
const WEEKS = [
  { from: '', week: ['rest', 'deep', 'refresh', 'rinse', 'wash', 'refresh', 'deep'] },
  // Friday is a washing day; shampoo stays 3 times a week, evenly spaced (Mon, Wed, Fri).
  { from: '2026-12-24', week: ['rest', 'deep', 'refresh', 'wash', 'refresh', 'deep', 'rinse'] },
];
const latest = (list, key) => list.findLast((x) => x.from <= key);

/**
 * The usual routine for that weekday: your own choice for it ("Every Friday"), else the usual week.
 * `usual` is settings.hairUsual: { [weekday]: [{ from, type }] }, oldest first.
 * A single day can also be swapped: `days[key].hairType` (see hairDay).
 */
export function hairType(key, usual) {
  const dow = parseYmd(key).getDay();
  const own = latest(usual?.[dow] || [], key)?.type;
  return HAIR_TYPES[own] ? own : latest(WEEKS, key).week[dow];
}

// ---------- Coloring (every 2 months) ----------
export const COLOR_WAIT_MS = 48 * 3600e3;

/** Date of the next coloring: 2 months on, kept inside the month (31 Dec -> 28 Feb). */
export function nextColoring(at) {
  const d = new Date(at);
  const n = new Date(d.getFullYear(), d.getMonth() + 2, 1);
  n.setDate(Math.min(d.getDate(), new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()));
  return n;
}

// ---------- Keratin (settings.keratin = { date, done }) ----------
export const KERATIN_GAP = 28; // days between coloring and keratin, whichever comes first
export const KERATIN_DRY = 3; // days after the treatment day with no water on the hair
export const KERATIN_SULFATE_FREE = 90; // days to use a sulfate-free shampoo, so the result lasts
const maxKey = (a, b) => (a > b ? a : b);

/** The first day a keratin planned for `date` may happen: 4 weeks after the coloring before it (done, or due by then). */
export function earliestKeratin(state, key, date) {
  const at = state.settings.hairColoredAt;
  if (!at) return key;
  const first = addDays(ymd(new Date(at)), KERATIN_GAP);
  const due = ymd(nextColoring(at));
  // Color goes first. More than 2 weeks overdue means that coloring was skipped, so stop waiting for it.
  const waiting = due <= date && daysBetween(key, due) >= -14;
  return waiting ? maxKey(first, addDays(maxKey(due, key), KERATIN_GAP)) : first;
}

/** The keratin plan or the last treatment, seen from `key`. Null if there is none. */
export function keratinInfo(state, key) {
  const k = state.settings.keratin;
  if (!k?.date) return null;
  if (!k.done) {
    const date = maxKey(k.date, earliestKeratin(state, key, k.date));
    return { done: false, date, left: daysBetween(key, date) };
  }
  const since = daysBetween(k.date, key);
  return {
    done: true,
    date: k.date,
    since,
    dry: since >= 0 && since <= KERATIN_DRY,
    washFrom: addDays(k.date, KERATIN_DRY + 1),
    sulfateFree: since >= 0 && since <= KERATIN_SULFATE_FREE,
    until: addDays(k.date, KERATIN_SULFATE_FREE),
  };
}

const AFTER_KERATIN = {
  shampoo: { short: 'Sulfate-free shampoo', detail: 'Sulfate-free shampoo · 5 ml, not Absolut Repair', tip: 'Sulfates wash the keratin out faster. Cool or lukewarm water, never hot.' },
  pre: { tip: 'After keratin, check that the salon or brand allows it. Mid-lengths and ends only.' },
};

/**
 * Steps for a day, with coloring applied: no pre-shampoo on the day you color, no shampoo for 48 h after.
 * A skipped step gets `skip` (the reason). `now` matters on the day the 48 h run out.
 * `sulfateFree`: the weeks after a keratin treatment, when the shampoo changes.
 */
export function hairSteps(key, { type = hairType(key), coloredAt, sulfateFree, startHour = 4, now = Date.now() } = {}) {
  const usual = HAIR_TYPES[type].steps.filter((s) => !s.from || s.from <= key);
  const steps = sulfateFree ? usual.map((s) => (AFTER_KERATIN[s.id] ? { ...s, ...AFTER_KERATIN[s.id] } : s)) : usual;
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

/** Why a step is skipped, in words. */
export const skipReason = (s) => (s.skip === 'hold' ? `No shampoo until ${WEEKDAYS[new Date(s.okAt).getDay()]} ${fmtTime(s.okAt)}, 48 h after coloring` : s.skip);

/**
 * When the next coloring is due, seen from `key`: { date, left } (days, negative = overdue). Null if never set.
 * A keratin done since the last coloring pushes it to 4 weeks after the treatment (`moved`).
 */
export function coloringDue(state, key) {
  const at = state.settings.hairColoredAt;
  if (!at) return null;
  const usual = ymd(nextColoring(at));
  const k = state.settings.keratin;
  const date = k?.done && k.date >= ymd(new Date(at)) ? maxKey(usual, addDays(k.date, KERATIN_GAP)) : usual;
  return { date, left: daysBetween(key, date), ...(date !== usual && { moved: true }) };
}

/** Everything about one day's hair: its routine (swapped or usual), steps, ticks and whether it's finished. */
export function hairDay(state, key, now = Date.now()) {
  const day = state.days[key];
  const usual = hairType(key, state.settings.hairUsual);
  const keratin = keratinInfo(state, key);
  const id = keratin?.dry ? 'dry' : HAIR_TYPES[day?.hairType] ? day.hairType : usual;
  const ticks = day?.hair || {};
  const base = hairSteps(key, { type: id, coloredAt: state.settings.hairColoredAt, sulfateFree: keratin?.sulfateFree, startHour: state.settings.dayStartHour, now });
  // Only on freshly shampooed hair, and not while a keratin already does the job. Ticks keep a past day as it was done.
  const from = state.settings.dreamCoat;
  const dreamDay = from && key >= from && parseYmd(key).getDay() === DREAM_DAY && !ticks.oil && !keratin?.sulfateFree && base.some((s) => s.id === 'shampoo' && !s.skip);
  const steps = ticks.dream || dreamDay ? withDreamCoat(base) : base;
  const prog = hairProgress(steps, ticks);
  const marked = hairMarkedDone(day);
  return { id, usual, type: HAIR_TYPES[id], steps, ticks, ...prog, marked, finished: prog.complete || marked };
}

// ---------- Daily reminder ----------
const withDay = (key) => `${WEEKDAYS[parseYmd(key).getDay()]} ${fmtShortDate(key)}`;

/** Where the keratin is planned. */
export const SALON = {
  name: 'Jason Makki',
  place: 'Al Hanaa Center, Al Mankhool Road, Al Jafiliya, Dubai',
  hours: 'Tue–Sun, 10 AM–11 PM · by appointment · closed Monday',
  url: 'https://www.jasonmakki.com/keratin-hair-treatment-for-men-in-dubai',
  map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Jason Makki Salon, Al Hanaa Center, Al Mankhool Road, Dubai')}`,
  tel: 'tel:+971505985900',
};

const numbered = (list) => list.map((t, i) => `${i + 1}. ${t}`).join('\n');

/** What to ask a salon before booking a keratin. `text` is the same message for copying or sending. */
export function salonMessage(state, key) {
  const at = state.settings.hairColoredAt;
  const next = coloringDue(state, key);
  const k = keratinInfo(state, key);
  const color = next && k && next.left >= 0 && next.date <= k.date ? ` I’ll color it again around ${fmtShortDate(next.date)}.` : at ? ` I last colored it on ${fmtShortDate(ymd(new Date(at)))}.` : '';
  const intro = `Hi, I want a men’s keratin smoothing${k && !k.done ? ` around ${fmtShortDate(k.date)}` : ''}. My hair is wavy, colored dark brown, and has been breaking.${color}`;
  const questions = [
    'Which product do you use? Please send a photo of the full ingredient list.',
    'Does it contain formaldehyde, formalin, methylene glycol, glyoxylic acid, or anything starting with “glyoxyloyl”?',
    'Can you check my hair and test a small hidden section first?',
    'What is the total price for 3–4 inches on top and short sides?',
  ];
  return { intro, questions, text: `${intro}\n\n${numbered(questions)}` };
}

/** What to show the barber on the day of a keratin with the barber's own product. */
export function barberNote(state, key) {
  const at = state.settings.hairColoredAt;
  const next = coloringDue(state, key);
  const k = keratinInfo(state, key);
  // Until the coloring that comes before the keratin is done, name that one.
  const color = next && k && next.left >= 0 && next.date <= k.date ? `around ${fmtShortDate(next.date)}` : at ? `on ${fmtShortDate(ymd(new Date(at)))}` : '';
  const product = 'Please use only the product whose ingredients you showed me.';
  const avoid = 'It must not contain formaldehyde, formalin, methylene glycol, glyoxylic acid, DMDM hydantoin, or anything starting with “glyoxyloyl”. “Formaldehyde-free” on the label is not enough.';
  const hair = `My hair is colored${color ? ` (last ${color})` : ''} and breaks easily, so please be gentle.`;
  const steps = [
    'Test one small hidden section first. If it snaps or feels gummy, stop.',
    'Follow the product’s own instructions for timing and rinsing.',
    'Keep it about 1 cm off the scalp.',
    'Flat iron thin sections, 180°C maximum, with as few passes as possible.',
    'Keep the room well ventilated.',
  ];
  const end = 'Please tell me how long to keep my hair dry afterwards.';
  return { product, avoid, hair, steps, end, text: [product, avoid, hair, numbered(steps), end].join('\n\n') };
}

/** One line about keratin on the days it matters: 2 weeks and 3 days before, then its aftercare. */
export function keratinNote(state, key) {
  const k = keratinInfo(state, key);
  if (!k) return '';
  if (k.done) {
    if (k.dry) return `After keratin: no water on your hair until ${withDay(k.washFrom)}, then sulfate-free shampoo`;
    return k.since === KERATIN_SULFATE_FREE + 1 ? 'Keratin: the sulfate-free weeks are over. You can go back to Absolut Repair shampoo' : '';
  }
  const only = 'Only if your hair has stopped breaking';
  if (k.left === 14) return `Keratin in 2 weeks, ${withDay(k.date)}. ${only}. Have the salon check your hair and show you the product’s ingredients. The message to send is under Care → Hair`;
  if (k.left > 3 || k.left < -14) return '';
  if (k.left === 1) return `Keratin is planned for tomorrow, ${withDay(k.date)}. ${only}. Order your sulfate-free shampoo today: the first wash is ${withDay(addDays(k.date, KERATIN_DRY + 1))}`;
  return k.left > 0 ? `Keratin planned for ${withDay(k.date)}. ${only}` : k.left === 0 ? `Keratin is planned for today. ${only}. The note to show there is under Care → Hair` : `Keratin was planned for ${withDay(k.date)}`;
}

/**
 * The hair reminder's text for a day. `body` is one line for the app; `list` is the full numbered
 * steps for Telegram. Skipped steps (coloring) are left out and explained at the end.
 */
export function hairReminder(state, key, now) {
  const { type, steps: all } = hairDay(state, key, now);
  const steps = all.filter((s) => !s.skip);
  const held = all.find((s) => s.skip === 'hold');
  const note = held ? skipReason(held) : all.some((s) => s.skip) ? 'Coloring day: skip the pre-shampoo' : '';
  // From 3 days before the coloring is due until 2 weeks after (then it stops nagging).
  const due = coloringDue(state, key);
  const color = !due || due.left > 3 || due.left < -14 ? '' : due.left > 0 ? `Coloring due around ${fmtShortDate(due.date)}` : due.left === 0 ? 'Coloring is due today' : `Coloring was due ${fmtShortDate(due.date)}`;
  const keratin = keratinNote(state, key);
  const shop = dreamCoatNote(state, key);
  return {
    title: `Hair: ${type.name[0].toLowerCase()}${type.name.slice(1)}`,
    body: [steps.map((s) => s.short).filter(Boolean).join(' → '), note, color, keratin, shop].filter(Boolean).join('. '),
    list: [...steps.map((s, i) => `${i + 1}. ${s.title}${s.detail ? `: ${s.detail}` : ''}${s.optional ? ' (optional)' : ''}`), ...(note ? [`⚠️ ${note}`] : []), ...(color ? [`🎨 ${color}`] : []), ...(keratin ? [`💇 ${keratin}`] : []), ...(shop ? [`🛒 ${shop}`] : [])].join('\n'),
  };
}

// One reminder in the app, but one per weekday on the bot (its text is fixed there). Each needs its own
// id so a snoozed one comes back with the right day's steps: "hair@day@time" <-> "hair-2@day@time".
export const hairBotKey = (okey) => String(okey).replace(/^(hair|skin-[ap]m)@(\d{4}-\d\d-\d\d)/, (_, id, k) => `${id}-${parseYmd(k).getDay()}@${k}`);
export const hairAppKey = (okey) => String(okey).replace(/^(hair|skin-[ap]m)-\d@/, '$1@');

/** Marked done from the reminder (Telegram, banner or Today), without ticking each step. */
export const hairMarkedDone = (day) => Object.keys(day?.done || {}).some((k) => k.startsWith('hair@'));
