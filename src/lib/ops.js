// Pure mutations on a draft (deep-copied) state. Use via mutate((d) => ops.x(d, ...)).
import { parseYmd, uid } from './time.js';

export const ensureDay = (d, key) => {
  if (!d.days[key]) d.days[key] = { foods: [], water: [], supps: {}, done: {}, steps: null };
  const day = d.days[key];
  day.foods ||= [];
  day.water ||= [];
  day.supps ||= {};
  day.done ||= {};
  day.missed ||= {};
  return day;
};

export function logFood(d, key, item, at = Date.now()) {
  const day = ensureDay(d, key);
  const entry = {
    id: item.id || uid(),
    name: item.name,
    qty: item.qty ?? 1,
    unit: item.unit || 'serving',
    kcal: Number(item.kcal) || 0,
    p: Number(item.p) || 0,
    c: Number(item.c) || 0,
    f: Number(item.f) || 0,
    presetId: item.presetId || null,
    at: item.at || at,
  };
  // Your own dish logged as a reminder's meal ("Something else" at lunch/dinner): the reminder id.
  if (item.meal) entry.meal = item.meal;
  const i = day.foods.findIndex((f) => f.id === entry.id);
  if (i >= 0) day.foods[i] = entry;
  else day.foods.push(entry);
  return entry;
}

export function logPreset(d, key, preset, entryId, at) {
  const entry = logFood(d, key, { ...preset, id: entryId, presetId: preset.id, at });
  if (preset.supplementId) setSupp(d, key, preset.supplementId, true);
  return entry;
}

export function removeFood(d, key, id) {
  const day = ensureDay(d, key);
  day.foods = day.foods.filter((f) => f.id !== id);
}

export function addWater(d, key, ml, id = uid(), at = Date.now()) {
  ensureDay(d, key).water.push({ id, ml: Number(ml), at });
}

export function removeWater(d, key, id) {
  const day = ensureDay(d, key);
  day.water = day.water.filter((w) => w.id !== id);
}

/** Tick/untick a step of the day's hair routine. */
export function toggleHairStep(d, key, stepId) {
  const day = ensureDay(d, key);
  day.hair ||= {};
  if (day.hair[stepId]) delete day.hair[stepId];
  else day.hair[stepId] = Date.now();
}

/** Replace the day's hair ticks: { stepId: time }. */
export function setHairTicks(d, key, ticks) {
  ensureDay(d, key).hair = { ...ticks };
}

/** Tick/untick a step of the morning ('am') or night ('pm') skin routine. */
export function toggleSkinStep(d, key, part, stepId) {
  const day = ensureDay(d, key);
  const ticks = { ...day.skin?.[part] };
  if (ticks[stepId]) delete ticks[stepId];
  else ticks[stepId] = Date.now();
  day.skin = { ...day.skin, [part]: ticks };
}

/** Replace the ticks of one part: { stepId: time }. */
export function setSkinTicks(d, key, part, ticks) {
  const day = ensureDay(d, key);
  day.skin = { ...day.skin, [part]: { ...ticks } };
}

/** Take back a "Done" given from a skin reminder. */
export function clearSkinDone(d, key, part) {
  const day = ensureDay(d, key);
  for (const k of Object.keys(day.done)) if (k.startsWith(`skin-${part}@`)) delete day.done[k];
}

/** Got a skin product (`setting`: 'sunscreen' or 'bodyLotion'; from that day on it's a morning step), or ran out of it (null). */
export function setSkinProduct(d, setting, key) {
  if (key) d.settings[setting] = key;
  else delete d.settings[setting];
}

/** Use retinol on these weekdays from that day on. Earlier days keep what they had. */
export function setRetinolDays(d, key, days) {
  const before = (d.settings.retinol || []).filter((x) => x.from < key);
  d.settings.retinol = [...before, { from: key, days: [...days].sort((a, b) => a - b) }];
}

/** Do another routine that day (null = back to the usual one). */
export function setHairType(d, key, type) {
  const day = ensureDay(d, key);
  if (type) day.hairType = type;
  else delete day.hairType;
}

/** Make a routine the usual one for that weekday, from that day on. Earlier weeks keep what they had. */
export function setHairUsual(d, key, type) {
  const dow = parseYmd(key).getDay();
  const before = (d.settings.hairUsual?.[dow] || []).filter((x) => x.from < key);
  d.settings.hairUsual = { ...d.settings.hairUsual, [dow]: [...before, { from: key, type }] };
  setHairType(d, key, null);
}

/** Take back a "Done" given from the hair reminder. */
export function clearHairDone(d, key) {
  const day = ensureDay(d, key);
  for (const k of Object.keys(day.done)) if (k.startsWith('hair@')) delete day.done[k];
}

/** Tick/untick a supplement. If you track stock, each tick uses one dose and an untick gives it back. */
export function setSupp(d, key, suppId, val) {
  const day = ensureDay(d, key);
  const was = !!day.supps[suppId];
  day.supps[suppId] = !!val;
  const s = (d.supplements || []).find((x) => x.id === suppId);
  if (s && s.stock != null && s.stock !== '' && was !== !!val) {
    const per = Number(s.perDose) || 1;
    s.stock = Math.max(0, Math.round((Number(s.stock) + (val ? -per : per)) * 100) / 100);
  }
}

export const outOfStock = (d, suppId) => {
  const s = (d.supplements || []).find((x) => x.id === suppId);
  return !!s && s.stock !== null && s.stock !== undefined && s.stock !== '' && Number(s.stock) <= 0;
};

export function markDone(d, key, okey, val = true) {
  const day = ensureDay(d, key);
  if (val) {
    day.done[okey] = true;
    delete day.missed[okey];
  } else delete day.done[okey];
}

/** Explicitly record that a routine item was skipped (stops its reminder, counts in consistency). */
export function markMissed(d, key, okey, val = true) {
  const day = ensureDay(d, key);
  if (val) {
    day.missed[okey] = true;
    delete day.done[okey];
  } else delete day.missed[okey];
}

/** Run a reminder's linked quick actions (log preset, add water, tick supplements). */
/** Log everything a reminder covers. `choiceId` = the meal picked from its choices (lunch, dinner). */
export function runReminderActions(d, key, reminder, okey, at, choiceId) {
  const a = reminder.actions || {};
  const picked = choiceId && (a.choosePresetIds || []).includes(choiceId) ? [choiceId] : [];
  for (const pid of [...(a.presetIds || []), ...picked]) {
    const p = d.presets.find((x) => x.id === pid);
    if (p) logPreset(d, key, p, undefined, at);
  }
  if (a.waterMl) addWater(d, key, a.waterMl, uid(), at);
  for (const sid of a.supplementIds || []) if (!outOfStock(d, sid)) setSupp(d, key, sid, true);
  if (a.sleepUsual) logUsualSleep(d, key, at);
  if (okey) markDone(d, key, okey);
}

/** Prefix the meal's other options use ("Lunch: "), so a saved dish reads like them. */
export const mealPrefix = (d, reminder) => {
  for (const id of reminder.actions?.choosePresetIds || []) {
    const m = d.presets.find((p) => p.id === id)?.name.match(/^(breakfast|lunch|dinner):\s*/i);
    if (m) return m[0];
  }
  return '';
};

/**
 * "Something else" for a lunch/dinner: log your own dish as that meal, then everything else the
 * reminder covers (water, supplements) and mark it done. `keep` also adds the dish to the meal's options.
 */
export function logCustomMeal(d, key, reminder, okey, item, keep = false) {
  let food = { ...item, meal: reminder.id, presetId: null };
  if (keep) {
    const preset = { id: uid(), name: `${mealPrefix(d, reminder)}${item.name}`, detail: '', qty: item.qty, unit: item.unit, kcal: item.kcal, p: item.p, c: item.c, f: item.f };
    d.presets.push(preset);
    const r = d.reminders.find((x) => x.id === reminder.id);
    if (r) r.actions = { ...r.actions, choosePresetIds: [...(r.actions?.choosePresetIds || []), preset.id] };
    food = { ...food, name: preset.name, presetId: preset.id };
  }
  const entry = logFood(d, key, food);
  runReminderActions(d, key, reminder, okey, entry.at);
  return entry;
}

export function snooze(d, reminderId, okey, minutes = 10) {
  d.meta.snoozes = (d.meta.snoozes || []).filter((z) => z.at > Date.now() - 3600e3);
  d.meta.snoozes.push({ id: reminderId, okey, at: Date.now() + minutes * 60e3 });
}

export const BODY_FIELDS = ['weight', 'waist', 'chest', 'arm'];

/** Upsert a body entry. Lengths are stored in cm; blank fields keep what's already there. */
export function upsertBody(d, entry) {
  const i = d.body.findIndex((b) => b.date === entry.date);
  const clean = { date: entry.date };
  for (const f of BODY_FIELDS) {
    const v = entry[f];
    if (v !== '' && v != null && !Number.isNaN(Number(v))) clean[f] = Number(v);
  }
  if (i >= 0) d.body[i] = { ...d.body[i], ...clean };
  else d.body.push(clean);
  d.body.sort((a, b) => (a.date < b.date ? -1 : 1));
  const latest = [...d.body].reverse().find((b) => b.weight);
  if (latest) d.profile.weightKg = latest.weight;
}

export function removeBody(d, date) {
  d.body = d.body.filter((b) => b.date !== date);
}

/** Last night's sleep at your usual times (bed → wake from your profile). */
/** `at` = when it was logged, so a later manual change always beats a late-arriving "as usual". */
export function logUsualSleep(d, key, at = Date.now()) {
  const bed = d.profile.bedTime || '02:00';
  const wake = d.profile.wakeTime || '10:10';
  const toM = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hours = Math.round((((toM(wake) - toM(bed) + 1440) % 1440) / 60) * 100) / 100;
  setSleep(d, key, { ...(ensureDay(d, key).sleep || {}), bed, wake, hours, at: at || Date.now() });
}

export function setSleep(d, key, sleep) {
  ensureDay(d, key).sleep = sleep && sleep.hours != null ? sleep : null;
}

export function setSteps(d, key, steps) {
  ensureDay(d, key).steps = steps === '' || steps == null ? null : Math.max(0, Math.round(Number(steps)));
}

/** Coach-suggested calorie change: protein stays fixed, carbs absorb the difference. */
export function applyKcalDelta(d, delta) {
  d.targets.kcal = Math.max(1200, Math.round(d.targets.kcal + delta));
  d.targets.c = Math.max(50, Math.round(d.targets.c + delta / 4));
}
