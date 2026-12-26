// Skin routine: morning and night steps, retinol nights and the reminder text.
import { addDays, parseYmd } from './time.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Nights with retinol until you change them: Mon, Wed, Fri. */
export const RETINOL_START = [1, 3, 5];

export const SKIN_PRODUCTS = [
  { id: 'cleanser', role: 'Cleanser', brand: 'CeraVe', name: 'Foaming Cleanser', size: '236 ml', when: 'Morning and night' },
  { id: 'lotion', role: 'Face moisturizer', brand: 'CeraVe', name: 'Moisturizing Lotion', size: '236 ml', when: 'Morning and night' },
  { id: 'spf', role: 'Sunscreen', brand: 'La Roche-Posay', name: 'Anthelios UVMune 400 Invisible Fluid SPF 50+', size: '50 ml', when: 'Every morning, face and forearms', until: 'Until then, wear a cap and walk in the shade.' },
  { id: 'retinol', role: 'Night treatment', brand: 'CeraVe', name: 'Resurfacing Retinol Serum', size: '30 ml', when: 'Retinol nights only' },
  { id: 'body', role: 'Body lotion', brand: 'Hermès', name: 'Eau de Rhubarbe Écarlate Body Lotion', size: '200 ml', when: 'After your shower, never on the face', until: 'Until then, CeraVe lotion works on your body too.' },
];

export const SKIN_RULES = [
  { id: 'retinol', title: 'Retinol at night only', text: 'Sunlight breaks it down, and it makes skin more sensitive to the sun.' },
  { id: 'body', title: 'No Hermès lotion on the face', text: 'Body and neck only.' },
  { id: 'spf', title: 'Sunscreen every morning', text: 'It helps forehead marks fade and helps keep your arms from tanning.' },
];

const WASH = { id: 'wash', title: 'Wash your face', short: 'Wash', detail: 'CeraVe Foaming Cleanser · lukewarm water · pat dry' };
const AM = [
  WASH,
  { id: 'lotion', title: 'CeraVe lotion on your face', short: 'CeraVe lotion', detail: 'Thin layer · wait 1–2 min until absorbed', timer: [120], timerDone: 'Lotion absorbed' },
  {
    id: 'spf',
    title: 'Sunscreen on face and forearms',
    short: 'Sunscreen',
    detail: 'La Roche-Posay SPF 50+ · about 15 min before you go out',
    how: [
      'For the face, squeeze a line along your index and middle fingers. That’s about 1 teaspoon.',
      'Spread it over the face, ears and any uncovered neck. Keep it out of your eyes.',
      'Use more of the same sunscreen for your forearms and the backs of your hands.',
      'Never mix it with lotion in your hands. On the face it always goes on last.',
    ],
    tip: 'Outside for longer? Put it on again every 2 hours, and after wudu or sweating.',
  },
  {
    id: 'body',
    title: 'Hermès lotion on your body',
    short: 'Hermès body lotion',
    detail: 'Body, chest and neck · after your shower · never on the face',
    how: ['Use it on skin your clothes cover: chest, back, shoulders and legs.', 'Leave out the forearms, so it doesn’t rub off the sunscreen.', 'If your neck will be in the sun, use sunscreen there instead and keep Hermès for the evening.', 'Wearing perfume too? Lotion first, then perfume on top or on your clothes.'],
  },
];
const PM = [
  WASH,
  { id: 'dry', retinol: true, title: 'Let your skin dry fully', short: 'Wait 5–10 min', detail: '5–10 min · 100% dry before retinol', timer: [300, 600], timerDone: 'Skin dry? Retinol next' },
  {
    id: 'retinol',
    retinol: true,
    title: 'Retinol serum on your face',
    short: 'Retinol',
    detail: 'CeraVe Retinol · pea size · not on eyelids or under the eyes',
    how: [
      'One pea-sized drop is enough for the whole face.',
      'Dot it on the forehead, cheeks and chin, then spread it thinly.',
      'Go gently over the forehead marks. More serum won’t fade them faster.',
      'Keep it off your eyelids, under-eyes and lips.',
    ],
    tip: 'Stinging, redness or peeling? Skip a few nights, then go back to fewer nights a week.',
  },
  { id: 'lotion', title: 'CeraVe lotion over your face', short: 'CeraVe lotion', detail: 'Locks in moisture and prevents dryness' },
];

/** The weekdays you use retinol on, as they were on that day. */
export function retinolDays(state, key) {
  const list = (state.settings.retinol || []).filter((x) => x.from <= key);
  return list.length ? list[list.length - 1].days : RETINOL_START;
}
export const isRetinolNight = (state, key) => retinolDays(state, key).includes(parseYmd(key).getDay());

/** Products that become a morning step once they're bought: step id -> the setting that holds the day you got it. */
export const TO_BUY = { spf: 'sunscreen', body: 'bodyLotion' };

/** Is this step's product in use on that day? Always, unless it's one still to buy. */
export function hasProduct(state, key, id) {
  const from = TO_BUY[id] && state.settings[TO_BUY[id]];
  return !TO_BUY[id] || (!!from && key >= from);
}

/** The next retinol night after `key`, or null if there are none. */
export function nextRetinol(state, key) {
  for (let i = 1; i <= 7; i++) {
    const k = addDays(key, i);
    if (isRetinolNight(state, k)) return k;
  }
  return null;
}

/** One half of a day: part = 'am' | 'pm'. */
export function skinPart(state, key, part) {
  const day = state.days[key];
  const ticks = day?.skin?.[part] || {};
  // A tick keeps a past night as it was done, whatever the nights are now.
  const retinol = part === 'pm' && (isRetinolNight(state, key) || !!ticks.retinol);
  const steps = part === 'am' ? AM.filter((s) => hasProduct(state, key, s.id) || ticks[s.id]) : PM.filter((s) => !s.retinol || retinol);
  const done = steps.filter((s) => ticks[s.id]).length;
  const complete = done === steps.length;
  const marked = Object.keys(day?.done || {}).some((k) => k.startsWith(`skin-${part}@`));
  return { steps, ticks, retinol, done, total: steps.length, complete, marked, finished: complete || marked };
}

export const skinPartOf = (rem) => (rem.id === 'skin-pm' ? 'pm' : 'am');

export function skinReminder(state, key, part) {
  const { steps, retinol } = skinPart(state, key, part);
  const next = part === 'pm' && !retinol ? nextRetinol(state, key) : null;
  const note = part === 'am' ? (hasProduct(state, key, 'spf') ? 'Sunscreen every morning, even for a short walk' : 'No sunscreen yet: wear a cap and walk in the shade') : retinol ? 'Retinol at night only, never in the day' : `No retinol tonight${next ? `. Next: ${DAY_NAMES[parseYmd(next).getDay()]} night` : ''}`;
  return {
    title: part === 'am' ? 'Skin: morning' : retinol ? 'Skin: retinol night' : 'Skin: night',
    body: `${steps.map((s) => s.short).join(' → ')}. ${note}`,
    list: [...steps.map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`), `${part === 'am' ? '☀️' : retinol ? '⚠️' : '🌙'} ${note}`].join('\n'),
  };
}
