import { useRef, useState } from 'react';
import { Check, Droplets, Palette, ScrollText, ShoppingBag, Timer, Wind } from 'lucide-react';
import { useStore } from '../lib/store';
import { useApp } from '../lib/app-context';
import { Button, Card, ScreenHeader, TONES, cx } from '../components/ui';
import BlowDryGuide from '../components/BlowDryGuide';
import { HAIR_PRODUCTS, HAIR_RULES, HAIR_TYPES, hairMarkedDone, hairProgress, hairSteps, hairType, nextColoring, skipReason } from '../lib/hair';
import { WEEKDAYS, addDays, daysBetween, fmtShortDate, parseYmd, ymd } from '../lib/time';
import * as ops from '../lib/ops';

const fmtTimer = (sec) => (sec % 60 ? `${sec} s` : sec === 60 ? '60 s' : `${sec / 60} min`);
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Hair() {
  const { state, mutate, today, now } = useStore();
  const { startRest } = useApp();
  const [picked, setPicked] = useState(null); // a day of this week; null = today
  const guide = useRef(null);
  const key = picked || today;
  const isToday = key === today;
  const opts = { coloredAt: state.settings.hairColoredAt, startHour: state.settings.dayStartHour, now };
  const stepsFor = (k) => hairSteps(k, opts);
  const type = HAIR_TYPES[hairType(key)];
  const steps = stepsFor(key);
  const ticks = state.days[key]?.hair || {};
  const prog = hairProgress(steps, ticks);
  const monday = addDays(today, -((parseYmd(today).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  return (
    <>
      <ScreenHeader title="Hair" subtitle="Care & styling routine" />
      <div className="space-y-4 px-4 py-4">
        <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="This week">
          {week.map((k) => {
            const t = HAIR_TYPES[hairType(k)];
            const on = k === key;
            const done = hairMarkedDone(state.days[k]) || hairProgress(stepsFor(k), state.days[k]?.hair).complete;
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`${DAY_NAMES[parseYmd(k).getDay()]}: ${t.name}${done ? ', done' : ''}`}
                onClick={() => setPicked(k === today ? null : k)}
                className={cx(
                  'press flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border',
                  on ? 'border-accent bg-accent/15' : 'border-line/70 bg-surface'
                )}
              >
                <span className={cx('text-xs font-semibold', k === today ? 'text-accent' : 'text-fg')}>{WEEKDAYS[parseYmd(k).getDay()]}</span>
                <span className="text-[10px] text-muted">{t.short}</span>
                {done ? <Check size={12} strokeWidth={3} className="text-accent" aria-hidden /> : <span className={cx('my-[3px] h-1.5 w-1.5 rounded-full', TONES[t.tone].dot)} aria-hidden />}
              </button>
            );
          })}
        </div>

        <Card
          title={isToday ? 'Today' : DAY_NAMES[parseYmd(key).getDay()]}
          icon={Droplets}
          iconClass="text-water"
          right={isToday && <span className="tnum text-sm font-medium text-muted">{prog.complete || hairMarkedDone(state.days[key]) ? 'Done' : `${prog.done} of ${prog.total}`}</span>}
        >
          <p className="mb-2 text-xl font-bold tracking-tight">{type.name}</p>
          <ol className="divide-y divide-line/50">
            {steps.map((s, i) => (
              <Step
                key={s.id}
                step={s}
                n={i + 1}
                done={!!ticks[s.id]}
                canTick={isToday}
                onTick={() => mutate((d) => ops.toggleHairStep(d, today, s.id))}
                onTimer={(sec) => startRest(sec, s.title, sec, s.timerDone)}
                onGuide={() => guide.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              />
            ))}
          </ol>
          {!isToday && (
            <Button size="sm" className="mt-3" onClick={() => setPicked(null)}>
              Back to today
            </Button>
          )}
        </Card>

        <div ref={guide} className="scroll-mt-[calc(env(safe-area-inset-top)+68px)]">
          <Card title="Blow-dry it straight" icon={Wind} iconClass="text-lift">
            <BlowDryGuide today={{ deep: 'wash', wash: 'wash', rinse: 'wash', refresh: 'refresh' }[hairType(today)]} />
          </Card>
        </div>

        <Card title="Golden rules" icon={ScrollText} iconClass="text-carbs">
          <ul className="space-y-3">
            {HAIR_RULES.map((r) => (
              <li key={r.id}>
                <p className="text-[15px] font-semibold">{r.title}</p>
                <p className="text-sm leading-snug text-muted">{r.text}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Coloring />

        <Card title="Products & amounts" icon={ShoppingBag} iconClass="text-fat">
          <ul className="divide-y divide-line/50">
            {HAIR_PRODUCTS.map((p) => (
              <li key={p.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-xs text-muted">
                  {p.role}
                  {p.brand && ` · ${p.brand}`}
                </p>
                <p className="text-[15px] leading-snug font-semibold">{p.name}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {p.amount && <span className="font-medium text-fg">{p.amount}</span>}
                  {p.amount && p.when && ' · '}
                  {p.when}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

function Step({ step: s, n, done, canTick, onTick, onTimer, onGuide }) {
  const why = skipReason(s);
  const mark = done ? <Check size={16} strokeWidth={3} aria-hidden /> : <span className="tnum text-xs font-semibold">{n}</span>;
  const markCls = cx('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2', done ? 'border-accent bg-accent text-on-accent' : 'border-line text-muted');
  const body = (
    <>
      <span className={markCls}>{mark}</span>
      <span className="min-w-0 flex-1 text-left">
        <span className={cx('block leading-snug font-medium', (done || s.skip) && 'text-muted line-through')}>
          {s.title}
          {s.optional && <span className="ml-1.5 text-xs font-normal text-muted">optional</span>}
        </span>
        {why ? <span className="mt-0.5 block text-sm leading-snug text-warn">{why}</span> : s.detail && <span className="mt-0.5 block text-sm leading-snug text-muted">{s.detail}</span>}
      </span>
    </>
  );
  return (
    <li className="py-1">
      {canTick && !s.skip ? (
        <button type="button" aria-pressed={done} onClick={onTick} className="flex w-full items-start gap-3 rounded-lg py-2">
          {body}
        </button>
      ) : (
        <div className="flex items-start gap-3 py-2">{body}</div>
      )}
      {!done && !s.skip && ((canTick && s.timer) || s.guide) && (
        <div className="flex flex-wrap gap-2 pb-2 pl-10">
          {canTick &&
            s.timer?.map((sec) => (
              <Button key={sec} size="sm" icon={Timer} onClick={() => onTimer(sec)}>
                {fmtTimer(sec)}
              </Button>
            ))}
          {s.guide && (
            <Button size="sm" icon={Wind} onClick={onGuide}>
              See how
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** Coloring day: skips the pre-shampoo, holds shampoo for 48 h and shows when the next one is due. */
function Coloring() {
  const { state, mutate, today } = useStore();
  const { toast } = useApp();
  const at = state.settings.hairColoredAt;
  const save = (v) =>
    mutate((d) => {
      if (v) d.settings.hairColoredAt = v;
      else delete d.settings.hairColoredAt;
    });
  const mark = (v, text) => {
    const before = at;
    save(v);
    toast(text, { label: 'Undo', run: () => save(before) });
  };
  const next = at ? ymd(nextColoring(at)) : null;
  const left = next ? daysBetween(today, next) : null;
  return (
    <Card title="Coloring day" icon={Palette} iconClass="text-protein">
      {at ? (
        <p className="text-[15px]">
          <span className="font-semibold">{left > 0 ? `Next around ${fmtShortDate(next)}` : left === 0 ? 'Due today' : `Due since ${fmtShortDate(next)}`}</span>
          <span className="text-muted">
            {left > 0 && ` · in ${left} ${left === 1 ? 'day' : 'days'}`} · last colored {fmtShortDate(ymd(new Date(at)))}
          </span>
        </p>
      ) : (
        <p className="text-[15px] font-semibold">Every 2 months</p>
      )}
      <p className="mt-1 text-sm leading-snug text-muted">Skip the pre-shampoo that day, then wait 48 hours before using shampoo. Mark it here and the steps above adjust for you.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" icon={Palette} onClick={() => mark(Date.now(), 'Coloring saved. No shampoo for 48 hours.')}>
          I colored it today
        </Button>
        <label className="relative inline-flex h-9 items-center rounded-lg border border-line bg-surface-2 px-3 text-sm font-medium">
          Another day
          <input
            type="date"
            max={today}
            aria-label="Date you last colored your hair"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => {
              if (!e.target.value || e.target.value > today) return;
              const d = parseYmd(e.target.value);
              d.setHours(23, 59, 0, 0); // time unknown: count the 48 h from the end of that day
              mark(Math.min(d.getTime(), Date.now()), `Coloring saved for ${fmtShortDate(e.target.value)}`);
            }}
          />
        </label>
      </div>
    </Card>
  );
}
