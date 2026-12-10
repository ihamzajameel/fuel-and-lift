// "Log my usual day": your routine as a pre-ticked checklist. One press logs everything ticked.
import { useMemo, useState } from 'react';
import { Check, PenLine } from 'lucide-react';
import { useStore } from '../lib/store';
import { useApp } from '../lib/app-context';
import { Button, Sheet, cx, fmtNum } from './ui';
import { reminderIcon } from './chrome';
import { dayTimeline, isOccurrenceDone, mealEaten, mealLabel, presetLogged, reminderChoices } from '../lib/reminders';
import { fmt12, uid } from '../lib/time';
import * as ops from '../lib/ops';

/** Turn today's reminder schedule into loggable items. */
function buildPlan(state, dateKey, now) {
  const start = state.settings.dayStartHour;
  const day = state.days[dateKey] || {};
  const presetById = (id) => state.presets.find((p) => p.id === id);
  const groups = [];
  for (const o of dayTimeline(state.reminders, dateKey, start)) {
    const rem = state.reminders.find((r) => r.id === o.id);
    const a = rem.actions || {};
    if (rem.kind === 'interval' || a.openTab) continue;
    const done = isOccurrenceDone(rem, o, state);
    const items = [];
    for (const pid of a.presetIds || []) {
      const p = presetById(pid);
      if (p) items.push({ key: `${o.okey}|p|${pid}`, kind: 'preset', preset: p, label: p.name, sub: `${p.kcal} kcal · ${p.p} g P`, kcal: p.kcal, logged: presetLogged(day, pid, state.presets, rem.id) });
    }
    if (a.waterMl) items.push({ key: `${o.okey}|w`, kind: 'water', ml: Number(a.waterMl), label: `${a.waterMl} ml water`, sub: 'Water', kcal: 0, logged: !!day.done?.[o.okey] });
    for (const sid of a.supplementIds || []) {
      const s = state.supplements.find((x) => x.id === sid);
      if (!s) continue;
      const out = s.stock != null && s.stock !== '' && Number(s.stock) <= 0;
      items.push({ key: `${o.okey}|s|${sid}`, kind: 'supp', supp: s, label: s.name, sub: out ? 'Out of stock' : s.dose, kcal: 0, logged: !!day.supps?.[sid], out });
    }
    const choices = reminderChoices(rem, state.presets);
    if (!items.length && !choices.length) continue;
    const eaten = choices.length ? mealEaten(day, rem, state.presets) : null;
    groups.push({ occ: o, rem, done, past: o.at <= now, items, choices, chosenLogged: eaten ? eaten.name : null });
  }
  return groups;
}

export default function UsualDaySheet({ open, onClose, dateKey }) {
  const { state, mutate, now, today } = useStore();
  const { toast, openMeal } = useApp();
  const key = dateKey || today;
  const groups = useMemo(() => (open ? buildPlan(state, key, now) : []), [open, state, key, now]);

  // Selection: past, not-yet-logged items are ticked by default. Viewing a past day ticks everything.
  const isPastDay = key < today;
  const [sel, setSel] = useState(null);
  // Meal picked per reminder (lunch, dinner): okey -> preset id, or null for "none". Missing = the default.
  const [picks, setPicks] = useState({});
  const defaults = useMemo(() => {
    const m = {};
    for (const g of groups) for (const it of g.items) m[it.key] = !it.logged && !it.out && (g.past || isPastDay);
    return m;
  }, [groups, isPastDay]);
  const selected = sel || defaults;
  const pickFor = (g) => (g.chosenLogged ? null : g.occ.okey in picks ? picks[g.occ.okey] : g.past || isPastDay ? g.choices[0].id : null);
  const meals = groups.filter((g) => g.choices.length).flatMap((g) => {
    const p = g.choices.find((c) => c.id === pickFor(g));
    return p ? [{ g, p, id: `ud-${g.occ.okey}|meal` }] : [];
  });

  const close = () => {
    setSel(null);
    setPicks({});
    onClose();
  };
  const toggle = (k) => setSel({ ...selected, [k]: !selected[k] });
  const allKeys = groups.flatMap((g) => g.items.filter((i) => !i.logged).map((i) => i.key));
  const allOn = allKeys.length > 0 && allKeys.every((k) => selected[k]);
  const setAll = (v) => setSel(Object.fromEntries(allKeys.map((k) => [k, v])));

  const chosen = groups.flatMap((g) => g.items.filter((i) => selected[i.key] && !i.logged).map((i) => ({ ...i, g })));
  const count = chosen.length + meals.length;
  const kcal = chosen.reduce((a, i) => a + i.kcal, 0) + meals.reduce((a, m) => a + m.p.kcal, 0);

  const logAll = () => {
    if (!count) return close();
    const created = [];
    const t0 = Date.now();
    const atFor = (g) => (g.occ.at <= t0 ? g.occ.at : t0);
    mutate((d) => {
      for (const i of chosen) {
        const id = `ud-${i.key}`;
        if (i.kind === 'preset') ops.logPreset(d, key, i.preset, id, atFor(i.g));
        else if (i.kind === 'water') ops.addWater(d, key, i.ml, id, atFor(i.g));
        else if (i.kind === 'supp') ops.setSupp(d, key, i.supp.id, true);
      }
      for (const m of meals) ops.logPreset(d, key, m.p, m.id, atFor(m.g));
      // Mark a reminder done when everything in it is now logged.
      for (const g of groups) {
        const all = g.items.every((i) => i.logged || selected[i.key]);
        const mealOk = !g.choices.length || g.chosenLogged || meals.some((m) => m.g === g);
        if (all && mealOk) ops.markDone(d, key, g.occ.okey);
      }
    });
    for (const i of chosen) if (i.kind !== 'supp') created.push({ kind: i.kind, id: `ud-${i.key}` });
    for (const m of meals) created.push({ kind: 'preset', id: m.id });
    toast(`Logged ${count} item${count > 1 ? 's' : ''} · ${fmtNum(kcal)} kcal`, {
      label: 'Undo',
      run: () =>
        mutate((d) => {
          for (const c of created) c.kind === 'water' ? ops.removeWater(d, key, c.id) : ops.removeFood(d, key, c.id);
          for (const i of chosen) if (i.kind === 'supp') ops.setSupp(d, key, i.supp.id, false);
          for (const g of groups) if (!g.done) ops.markDone(d, key, g.occ.okey, false);
        }),
    });
    close();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Log my usual day"
      footer={
        <Button variant="primary" size="lg" className="w-full" onClick={logAll} disabled={!count}>
          {count ? `Log ${count} item${count > 1 ? 's' : ''} · ${fmtNum(kcal)} kcal` : 'Nothing selected'}
        </Button>
      }
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">Ticked = log it. Untick anything you skipped.</p>
        {allKeys.length > 0 && (
          <button type="button" onClick={() => setAll(!allOn)} className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-accent">
            {allOn ? 'Clear all' : 'Select all'}
          </button>
        )}
      </div>
      <ol className="space-y-3">
        {groups.map((g) => {
          const Icon = reminderIcon(g.rem.icon);
          return (
            <li key={g.occ.okey} className={cx('rounded-xl border border-line bg-surface-2 p-3', !g.past && !isPastDay && 'opacity-80')}>
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
                <Icon size={14} /> {fmt12(g.occ.time)} · {g.rem.title}
                {!g.past && !isPastDay && <span className="ml-auto font-medium normal-case">upcoming</span>}
              </p>
              <div className="space-y-1.5">
                {g.items.map((i) => (
                  <button
                    key={i.key}
                    type="button"
                    disabled={i.logged}
                    onClick={() => toggle(i.key)}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left disabled:opacity-60"
                    aria-pressed={!!selected[i.key]}
                  >
                    <span
                      className={cx(
                        'grid h-6 w-6 shrink-0 place-items-center rounded-md border-2',
                        i.logged ? 'border-good bg-good/20 text-good' : selected[i.key] ? 'border-accent bg-accent text-on-accent' : 'border-line'
                      )}
                    >
                      {(i.logged || selected[i.key]) && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{i.label}</span>
                      <span className="block truncate text-xs text-muted">{i.logged ? 'Already logged' : i.sub}</span>
                    </span>
                  </button>
                ))}
                {g.choices.length > 0 && (
                  <div className="pt-1">
                    <p className="mb-1.5 text-xs text-muted">{g.chosenLogged ? `Had ${g.chosenLogged}` : 'What did you eat?'}</p>
                    {!g.chosenLogged && (
                      <div className="flex flex-wrap gap-1.5">
                        {g.choices.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPicks({ ...picks, [g.occ.okey]: pickFor(g) === p.id ? null : p.id })}
                            className={cx('h-9 rounded-full border px-3 text-sm font-medium', pickFor(g) === p.id ? 'border-accent bg-accent/15 text-fg' : 'border-line text-muted')}
                          >
                            {mealLabel(p.name)}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setPicks({ ...picks, [g.occ.okey]: null });
                            openMeal({ rem: g.rem, okey: g.occ.okey, dayKey: key });
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-accent/60 px-3 text-sm font-medium text-accent"
                        >
                          <PenLine size={14} /> Something else
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {groups.length === 0 && <p className="py-6 text-center text-sm text-muted">No reminders with meals or water are enabled.</p>}
    </Sheet>
  );
}
