import { useState } from 'react';
import { Check, Moon, ScrollText, ShoppingBag, ShoppingCart, Sun } from 'lucide-react';
import { useStore } from '../lib/store';
import { useApp } from '../lib/app-context';
import { Button, Card, Chip, ScreenHeader, cx } from '../components/ui';
import { CareSwitch, Fold, Step } from '../components/care';
import { SKIN_PRODUCTS, SKIN_RULES, hasSunscreen, nextRetinol, retinolDays, skinPart } from '../lib/skin';
import { WEEKDAYS, addDays, parseYmd } from '../lib/time';
import * as ops from '../lib/ops';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const nameOf = (key) => DAY_NAMES[parseYmd(key).getDay()];
const MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

export default function Skin() {
  const { state, mutate, today } = useStore();
  const { toast } = useApp();
  const [picked, setPicked] = useState(null); // a day of this week; null = today
  const key = picked || today;
  const isToday = key === today;
  const pick = (k) => setPicked(k === today ? null : k);
  const monday = addDays(today, -((parseYmd(today).getDay() + 6) % 7));
  const spf = hasSunscreen(state, today);
  const setSpf = (on) => {
    const before = state.settings.sunscreen || null;
    mutate((d) => ops.setSunscreen(d, on ? today : null));
    toast(on ? 'Sunscreen added to your mornings' : 'Sunscreen taken out until you buy more', { label: 'Undo', run: () => mutate((d) => ops.setSunscreen(d, before)) });
  };
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  return (
    <>
      <ScreenHeader title="Skin" subtitle="Morning & night routine" />
      <div className="space-y-4 px-4 py-4">
        <CareSwitch value="skin" />

        <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="This week">
          {week.map((k) => {
            const am = skinPart(state, k, 'am').finished;
            const pm = skinPart(state, k, 'pm');
            const on = k === key;
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`${nameOf(k)}${pm.retinol ? ', retinol night' : ''}: morning ${am ? 'done' : 'not done'}, night ${pm.finished ? 'done' : 'not done'}`}
                onClick={() => pick(k)}
                className={cx('press flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border', on ? 'border-accent bg-accent/15' : 'border-line/70 bg-surface')}
              >
                <span className={cx('text-xs font-semibold', k === today ? 'text-accent' : 'text-fg')}>{WEEKDAYS[parseYmd(k).getDay()]}</span>
                <span className="text-[10px] text-muted">{pm.retinol ? 'Retinol' : '–'}</span>
                <span className="flex h-3 items-center gap-1" aria-hidden>
                  <Sun size={11} className={am ? 'text-accent' : 'text-faint'} strokeWidth={am ? 3 : 2} />
                  <Moon size={11} className={pm.finished ? 'text-accent' : 'text-faint'} strokeWidth={pm.finished ? 3 : 2} />
                </span>
              </button>
            );
          })}
        </div>

        {!spf && (
          <div className="rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-3">
            <p className="flex items-start gap-2.5 text-sm leading-snug">
              <ShoppingCart size={18} className="mt-px shrink-0 text-warn" aria-hidden />
              <span>
                <span className="font-semibold">Sunscreen still to buy.</span> Until then, wear a cap and walk in the shade.
              </span>
            </p>
            <Button size="sm" icon={Check} className="mt-2.5 ml-7" onClick={() => setSpf(true)}>
              I have it, add it to mornings
            </Button>
          </div>
        )}

        <Part part="am" title={isToday ? 'This morning' : `${nameOf(key)} morning`} icon={Sun} iconClass="text-carbs" dayKey={key} />
        <Part part="pm" title={isToday ? 'Tonight' : `${nameOf(key)} night`} icon={Moon} iconClass="text-water" dayKey={key} />
        {!isToday && (
          <Button size="sm" onClick={() => pick(today)}>
            Back to today
          </Button>
        )}

        <Card title="Key rules" icon={ScrollText} iconClass="text-warn">
          <ul className="space-y-3">
            {SKIN_RULES.map((r) => (
              <li key={r.id}>
                <p className="text-[15px] font-semibold">{r.title}</p>
                <p className="text-sm leading-snug text-muted">{r.text}</p>
              </li>
            ))}
          </ul>
        </Card>

        <RetinolNights />

        <Fold title="Products" icon={ShoppingBag} iconClass="text-fat">
          <ul className="divide-y divide-line/50">
            {SKIN_PRODUCTS.map((p) => (
              <li key={p.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-xs text-muted">
                  {p.role} · {p.brand}
                </p>
                <p className="text-[15px] leading-snug font-semibold">{p.name}</p>
                <p className="mt-0.5 text-sm text-muted">{[p.size, p.when].filter(Boolean).join(' · ')}</p>
                {p.id === 'spf' &&
                  (spf ? (
                    <Button size="sm" className="mt-2" onClick={() => setSpf(false)}>
                      I’ve run out
                    </Button>
                  ) : (
                    <p className="mt-0.5 text-sm font-medium text-warn">Still to buy</p>
                  ))}
              </li>
            ))}
          </ul>
        </Fold>
      </div>
    </>
  );
}

function Part({ part, title, icon, iconClass, dayKey: key }) {
  const { state, mutate, today } = useStore();
  const { startRest, toast } = useApp();
  const p = skinPart(state, key, part);
  const canTick = key <= today; // forgot to tick last night? you still can
  const next = part === 'pm' && !p.retinol ? nextRetinol(state, key) : null;
  const tickAll = () => {
    const before = { ...p.ticks };
    const all = { ...before };
    for (const s of p.steps) all[s.id] ||= Date.now();
    mutate((d) => ops.setSkinTicks(d, key, part, all));
    toast(`${part === 'am' ? 'Morning' : 'Night'} skin marked done`, { label: 'Undo', run: () => mutate((d) => ops.setSkinTicks(d, key, part, before)) });
  };
  return (
    <Card
      title={title}
      icon={icon}
      iconClass={iconClass}
      right={canTick && <span className={cx('tnum text-sm font-medium', p.finished ? 'text-accent' : 'text-muted')}>{p.finished ? 'Done' : `${p.done} of ${p.total}`}</span>}
    >
      {part === 'pm' && (
        <p className="mb-1 text-sm text-muted">
          {p.retinol ? 'Retinol night.' : 'No retinol, so no need to wait for dry skin.'}
          {next && ` Next retinol: ${nameOf(next)} night.`}
        </p>
      )}
      {p.marked && !p.complete && (
        <div className="mb-1 flex items-center justify-between gap-2 rounded-xl bg-accent/10 py-1.5 pr-1.5 pl-3">
          <p className="text-sm">Marked done from the reminder</p>
          <Button size="sm" variant="ghost" onClick={() => mutate((d) => ops.clearSkinDone(d, key, part))}>
            Not done
          </Button>
        </div>
      )}
      <ol className="divide-y divide-line/50">
        {p.steps.map((s, i) => (
          <Step
            key={s.id}
            step={s}
            n={i + 1}
            done={!!p.ticks[s.id]}
            canTick={canTick}
            timers={key === today}
            onTick={() => mutate((d) => ops.toggleSkinStep(d, key, part, s.id))}
            onTimer={(sec) => startRest(sec, s.title, sec, s.timerDone)}
          />
        ))}
      </ol>
      {canTick && !p.finished && (
        <Button size="sm" icon={Check} className="mt-3" onClick={tickAll}>
          Mark all done
        </Button>
      )}
    </Card>
  );
}

/** Which nights are retinol nights: 3 a week to start with. Every night only makes sense with sunscreen in the morning. */
function RetinolNights() {
  const { state, mutate, today } = useStore();
  const { toast } = useApp();
  const days = retinolDays(state, today);
  const spf = hasSunscreen(state, today);
  const save = (next, message) => {
    const before = state.settings.retinol;
    mutate((d) => ops.setRetinolDays(d, today, next));
    toast(message, {
      label: 'Undo',
      run: () =>
        mutate((d) => {
          if (before) d.settings.retinol = before;
          else delete d.settings.retinol;
        }),
    });
  };
  const toggle = (dow) => {
    const on = !days.includes(dow);
    save(on ? [...days, dow] : days.filter((x) => x !== dow), `${DAY_NAMES[dow]}: ${on ? 'retinol night' : 'no retinol'}`);
  };
  return (
    <Card title="Retinol nights" icon={Moon} iconClass="text-water" right={<span className="tnum text-sm font-medium text-muted">{days.length} a week</span>}>
      <div className="grid grid-cols-7 gap-1.5">
        {MON_FIRST.map((dow) => (
          <Chip key={dow} active={days.includes(dow)} aria-pressed={days.includes(dow)} aria-label={DAY_NAMES[dow]} onClick={() => toggle(dow)} className="!px-0">
            {WEEKDAYS[dow]}
          </Chip>
        ))}
      </div>
      <p className="mt-3 text-sm leading-snug text-muted">
        {spf
          ? 'If your skin is already used to retinol, you can use it every night. New to it? Keep 3 nights for 4 weeks, then add one night every 2 weeks. If it stings or peels, go back to fewer nights.'
          : 'Keep it to 3 nights until you have sunscreen, because retinol makes your skin more sensitive to the sun.'}
      </p>
      {spf && days.length < 7 && (
        <Button size="sm" icon={Moon} className="mt-3" onClick={() => save([...MON_FIRST], 'Retinol every night')}>
          Use it every night
        </Button>
      )}
    </Card>
  );
}
