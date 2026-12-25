import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, ChevronDown, Droplets, Globe, Lightbulb, MapPin, MessageCircle, Palette, Phone, Play, Scissors, ScrollText, ShoppingBag, ShoppingCart, Sparkles, SprayCan, Timer, Wind } from 'lucide-react';
import { useStore } from '../lib/store';
import { useApp } from '../lib/app-context';
import { Button, Card, Chip, ScreenHeader, Segmented, TONES, cx } from '../components/ui';
import BarberNote from '../components/BarberNote';
import BlowDryGuide from '../components/BlowDryGuide';
import HairGuided from '../components/HairGuided';
import HairHow from '../components/HairHow';
import { DREAM_COAT, DREAM_HOW, HAIR_PRODUCTS, HAIR_RULES, HAIR_TYPES, SALON, coloringDue, dreamCoatNote, earliestKeratin, hairDay, keratinInfo, keratinNote, skipReason } from '../lib/hair';
import { WEEKDAYS, addDays, fmtShortDate, parseYmd, ymd } from '../lib/time';
import * as ops from '../lib/ops';

const fmtTimer = (sec) => (sec > 60 ? `${sec / 60} min` : `${sec} s`);
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Hair() {
  const { state, mutate, today, now } = useStore();
  const { startRest, toast } = useApp();
  const [picked, setPicked] = useState(null); // a day of this week; null = today
  const [guided, setGuided] = useState(() => new URLSearchParams(location.search).get('go') === 'hair-start');
  const [swapping, setSwapping] = useState(false);
  const [every, setEvery] = useState(false); // change this weekday for good, not just the one day
  const [guideOpen, setGuideOpen] = useState(false);
  const guide = useRef(null);
  const closeGuided = useCallback(() => setGuided(false), []);
  const key = picked || today;
  const isToday = key === today;
  const canTick = key <= today; // forgot to tick yesterday? you still can
  const day = hairDay(state, key, now);
  const dayName = DAY_NAMES[parseYmd(key).getDay()];
  const monday = addDays(today, -((parseYmd(today).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const due = coloringDue(state, today);
  const todayHair = hairDay(state, today, now);
  const products = state.settings.dreamCoat ? [...HAIR_PRODUCTS.slice(0, -1), DREAM_COAT, ...HAIR_PRODUCTS.slice(-1)] : HAIR_PRODUCTS;

  // Opened from the Telegram link: a reload shouldn't start the steps again.
  useEffect(() => {
    if (new URLSearchParams(location.search).get('go') === 'hair-start') history.replaceState(null, '', `${location.pathname}?go=hair`);
  }, []);

  const pick = (k) => {
    setPicked(k === today ? null : k);
    setSwapping(false);
  };
  const toggleSwap = () => {
    setEvery(false);
    setSwapping((v) => !v);
  };
  const swap = (id) => {
    setSwapping(false);
    if (id === day.id && (!every || id === day.usual)) return;
    const before = state.days[key]?.hairType || null;
    const usualBefore = state.settings.hairUsual;
    mutate((d) => (every ? ops.setHairUsual(d, key, id) : ops.setHairType(d, key, id === day.usual ? null : id)));
    toast(`${every ? `Every ${dayName}` : isToday ? 'Today' : dayName} is now: ${HAIR_TYPES[id].name.toLowerCase()}`, {
      label: 'Undo',
      run: () =>
        mutate((d) => {
          if (usualBefore) d.settings.hairUsual = usualBefore;
          else delete d.settings.hairUsual;
          ops.setHairType(d, key, before);
        }),
    });
  };
  const tickAll = () => {
    const before = { ...day.ticks };
    const all = { ...before };
    for (const s of day.steps) if (!s.skip && !s.optional) all[s.id] ||= Date.now();
    mutate((d) => ops.setHairTicks(d, key, all));
    toast('Hair marked done', { label: 'Undo', run: () => mutate((d) => ops.setHairTicks(d, key, before)) });
  };
  const showGuide = () => {
    setGuideOpen(true);
    requestAnimationFrame(() => guide.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <>
      <ScreenHeader title="Hair" subtitle="Care & styling routine" />
      <div className="space-y-4 px-4 py-4">
        <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="This week">
          {week.map((k) => {
            const { type: t, finished } = hairDay(state, k, now);
            const on = k === key;
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`${DAY_NAMES[parseYmd(k).getDay()]}: ${t.name}${finished ? ', done' : ''}`}
                onClick={() => pick(k)}
                className={cx(
                  'press flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border',
                  on ? 'border-accent bg-accent/15' : 'border-line/70 bg-surface'
                )}
              >
                <span className={cx('text-xs font-semibold', k === today ? 'text-accent' : 'text-fg')}>{WEEKDAYS[parseYmd(k).getDay()]}</span>
                <span className="text-[10px] text-muted">{t.short}</span>
                {finished ? <Check size={12} strokeWidth={3} className="text-accent" aria-hidden /> : <span className={cx('my-[3px] h-1.5 w-1.5 rounded-full', TONES[t.tone].dot)} aria-hidden />}
              </button>
            );
          })}
        </div>

        {due && due.left <= 3 && (
          <p className="flex items-center gap-2.5 rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-3 text-sm font-medium">
            <Palette size={18} className="shrink-0 text-warn" aria-hidden />
            {due.left > 0 ? `Coloring due around ${fmtShortDate(due.date)}` : due.left === 0 ? 'Coloring is due today' : `Coloring was due ${fmtShortDate(due.date)}`}
          </p>
        )}

        {keratinNote(state, today) && (
          <p className="flex items-center gap-2.5 rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-3 text-sm font-medium">
            <Sparkles size={18} className="shrink-0 text-warn" aria-hidden />
            {keratinNote(state, today)}
          </p>
        )}

        {dreamCoatNote(state, today) && (
          <p className="flex items-center gap-2.5 rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-3 text-sm font-medium">
            <ShoppingCart size={18} className="shrink-0 text-warn" aria-hidden />
            {dreamCoatNote(state, today)}
          </p>
        )}

        <Card
          title={isToday ? 'Today' : dayName}
          icon={Droplets}
          iconClass="text-water"
          right={canTick && <span className={cx('tnum text-sm font-medium', day.finished ? 'text-accent' : 'text-muted')}>{day.finished ? 'Done' : `${day.done} of ${day.total}`}</span>}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xl font-bold tracking-tight">{day.type.name}</p>
            {key >= today && !day.finished && !day.type.auto && (
              <Button size="sm" variant="ghost" icon={ArrowLeftRight} aria-expanded={swapping} onClick={toggleSwap}>
                Change
              </Button>
            )}
          </div>
          {day.id !== day.usual && !day.type.auto && !swapping && <p className="mb-2 text-sm text-muted">Changed for this day only. Usually: {HAIR_TYPES[day.usual].name.toLowerCase()}.</p>}
          {swapping && (
            <div className="mb-3 rounded-xl bg-surface-2 p-3">
              <Segmented
                size="sm"
                className="mb-3 !bg-surface"
                value={every}
                onChange={setEvery}
                options={[
                  { value: false, label: isToday ? 'Today only' : `This ${WEEKDAYS[parseYmd(key).getDay()]} only` },
                  { value: true, label: `Every ${WEEKDAYS[parseYmd(key).getDay()]}` },
                ]}
              />
              <div className="flex flex-wrap gap-2">
                {Object.entries(HAIR_TYPES).filter(([, t]) => !t.auto).map(([id, t]) => (
                  <Chip key={id} active={id === day.id} aria-pressed={id === day.id} onClick={() => swap(id)}>
                    {t.name}
                    {id === day.usual && <span className="ml-1 text-xs font-normal text-muted">usual</span>}
                  </Chip>
                ))}
              </div>
            </div>
          )}
          {isToday && !day.finished && day.total > 1 && (
            <Button variant="primary" icon={Play} className="mb-2 !h-13 w-full !text-base" onClick={() => setGuided(true)}>
              {day.done ? 'Continue step by step' : 'Start step by step'}
            </Button>
          )}
          {day.marked && !day.complete && (
            <div className="mb-1 flex items-center justify-between gap-2 rounded-xl bg-accent/10 py-1.5 pr-1.5 pl-3">
              <p className="text-sm">Marked done from the reminder</p>
              <Button size="sm" variant="ghost" onClick={() => mutate((d) => ops.clearHairDone(d, key))}>
                Not done
              </Button>
            </div>
          )}
          <ol className="divide-y divide-line/50">
            {day.steps.map((s, i) => (
              <Step
                key={s.id}
                step={s}
                n={i + 1}
                done={!!day.ticks[s.id]}
                canTick={canTick}
                timers={isToday}
                onTick={() => mutate((d) => ops.toggleHairStep(d, key, s.id))}
                onTimer={(sec) => startRest(sec, s.title, sec, s.timerDone)}
                onGuide={showGuide}
              />
            ))}
          </ol>
          {(!isToday || (canTick && !day.finished && day.total > 1)) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {canTick && !day.finished && (
                <Button size="sm" icon={Check} onClick={tickAll}>
                  Mark all done
                </Button>
              )}
              {!isToday && (
                <Button size="sm" onClick={() => pick(today)}>
                  Back to today
                </Button>
              )}
            </div>
          )}
        </Card>

        <div ref={guide} className="scroll-mt-[calc(env(safe-area-inset-top)+68px)]">
          <Fold title="Blow-dry it straight" icon={Wind} iconClass="text-lift" open={guideOpen} onToggle={setGuideOpen}>
            <BlowDryGuide today={todayHair.steps.some((s) => s.id === 'dream') ? null : { deep: 'wash', wash: 'wash', rinse: 'wash', refresh: 'refresh' }[todayHair.id]} />
          </Fold>
        </div>

        <DreamCoat />

        <Coloring />
        <Keratin />

        <Fold title="Golden rules" icon={ScrollText} iconClass="text-carbs">
          <ul className="space-y-3">
            {HAIR_RULES.map((r) => (
              <li key={r.id}>
                <p className="text-[15px] font-semibold">{r.title}</p>
                <p className="text-sm leading-snug text-muted">{r.text}</p>
              </li>
            ))}
          </ul>
        </Fold>

        <Fold title="Products & amounts" icon={ShoppingBag} iconClass="text-fat">
          <ul className="divide-y divide-line/50">
            {products.map((p) => (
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
        </Fold>
      </div>
      {guided && <HairGuided onClose={closeGuided} />}
    </>
  );
}

/** A card that opens on tap: reference you look up now and then. */
function Fold({ title, icon: Icon, iconClass, open: openProp, onToggle, children }) {
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  return (
    <section className="rounded-2xl border border-line/70 bg-surface">
      <h2>
        <button type="button" aria-expanded={open} onClick={() => (onToggle || setOwn)(!open)} className="flex min-h-13 w-full items-center gap-2 px-4 text-[13px] font-semibold tracking-wider text-muted uppercase">
          <Icon size={16} className={iconClass} aria-hidden />
          <span className="flex-1 text-left">{title}</span>
          <ChevronDown size={18} className={cx('transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}

function Step({ step: s, n, done, canTick, timers, onTick, onTimer, onGuide }) {
  const [howOpen, setHowOpen] = useState(false);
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
      {!done && !s.skip && ((timers && s.timer) || s.guide || s.how) && (
        <div className="flex flex-wrap gap-2 pb-2 pl-10">
          {timers &&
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
          {s.how && (
            <Button size="sm" icon={Lightbulb} aria-expanded={howOpen} onClick={() => setHowOpen((v) => !v)}>
              {howOpen ? 'Hide' : 'See how'}
            </Button>
          )}
          {s.how && howOpen && (
            <div className="w-full">
              <HairHow items={s.how} />
              {s.tip && <p className="mt-2 text-sm leading-snug text-muted">{s.tip}</p>}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** Dream Coat: when and how to use it, and a switch that puts it into the Wednesday steps once it's bought. */
function DreamCoat() {
  const { state, mutate, today } = useStore();
  const { toast } = useApp();
  const from = state.settings.dreamCoat;
  const buy = state.settings.dreamCoatBuy;
  const paused = from && keratinInfo(state, today)?.sulfateFree;
  const save = (v) =>
    mutate((d) => {
      if (v) d.settings.dreamCoat = v;
      else delete d.settings.dreamCoat;
    });
  const set = (v, text) => {
    save(v);
    toast(text, { label: 'Undo', run: () => save(from) });
  };
  return (
    <Fold title="Dream Coat" icon={SprayCan} iconClass="text-water">
      <p className="text-[15px] font-semibold">Once a week, on Wednesday</p>
      <p className="mt-1 text-sm leading-snug text-muted">Use it on freshly washed, damp hair, in place of the oil. It keeps hair smoother for about 3–4 washes, so you don’t need it every time.</p>
      <p className="mt-3 mb-1.5 text-sm font-medium">How to use it</p>
      <HairHow items={DREAM_HOW} />
      <p className="mt-3 text-sm leading-snug text-muted">The dryer’s heat makes it work, so don’t air dry that day. It isn’t keratin, and it washes out.</p>
      {paused && <p className="mt-3 text-sm leading-snug text-warn">Paused while your keratin lasts. Ask the salon before you use it.</p>}
      {from && !paused && (
        <p className="mt-3 flex items-center gap-2 text-sm font-medium">
          <Check size={16} strokeWidth={3} className="text-accent" aria-hidden /> In your Wednesday steps
        </p>
      )}
      {from ? (
        <Button size="sm" className="mt-3" onClick={() => set(null, 'Dream Coat taken out. Wednesday uses oil again.')}>
          Take it out
        </Button>
      ) : (
        <>
          {buy >= today && <p className="mt-3 text-sm font-medium">Reminder to order it: {withDay(buy)}</p>}
          <Button className="mt-3 w-full" icon={SprayCan} onClick={() => set(today, 'Dream Coat added to your Wednesdays')}>
            I have it, add it to Wednesdays
          </Button>
        </>
      )}
    </Fold>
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
  const { date: next, left, moved } = coloringDue(state, today) || {};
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
      {moved && <p className="mt-1 text-sm leading-snug text-muted">Moved to 4 weeks after your keratin.</p>}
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

const withDay = (k) => `${WEEKDAYS[parseYmd(k).getDay()]} ${fmtShortDate(k)}`;
const KERATIN_CHECKS = [
  'You’ve seen almost no short, broken pieces for a month.',
  'The ingredients have no formaldehyde, formalin, methylene glycol or glyoxylic acid, and nothing starting with “glyoxyloyl”.',
  'Your sulfate-free shampoo is ordered. You need it 4 days after the keratin.',
  'A test on a small hidden section went well.',
];

function SalonLink({ href, icon: Icon, label }) {
  const web = href.startsWith('https:');
  return (
    <a
      href={href}
      {...(web && { target: '_blank', rel: 'noopener noreferrer' })}
      aria-label={`${label}: ${SALON.name}`}
      className="press flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-sm font-medium"
    >
      <Icon size={16} aria-hidden /> {label}
    </a>
  );
}

/** Keratin: planned at least 4 weeks after coloring; once done, 3 dry days, then sulfate-free shampoo for 90 days. */
function Keratin() {
  const { state, mutate, today } = useStore();
  const { toast } = useApp();
  const before = state.settings.keratin;
  const k = keratinInfo(state, today);
  const save = (v) =>
    mutate((d) => {
      if (v) d.settings.keratin = v;
      else delete d.settings.keratin;
    });
  const set = (v, text) => {
    save(v);
    toast(text, { label: 'Undo', run: () => save(before) });
  };
  const pick = (v) => {
    if (v <= today) return set({ date: v, done: true }, `Keratin saved for ${withDay(v)}`);
    const ok = earliestKeratin(state, today, v);
    set({ date: v < ok ? ok : v }, v < ok ? `Moved to ${withDay(ok)}, 4 weeks after coloring` : `Keratin planned for ${withDay(v)}`);
  };
  const over = k?.done && !k.sulfateFree;
  const [note, setNote] = useState(null); // 'ask' or 'day'
  const closeNote = useCallback(() => setNote(null), []);
  return (
    <Card title="Keratin" icon={Sparkles} iconClass="text-carbs">
      {!k || over ? (
        <>
          <p className="text-[15px] font-semibold">{over ? `Last done ${fmtShortDate(k.date)}` : 'Not planned'}</p>
          <p className="mt-1 text-sm leading-snug text-muted">Color first, then leave at least 4 weeks before a keratin. Pick a date and it’s checked for you.</p>
        </>
      ) : k.done ? (
        <>
          <p className="text-[15px]">
            <span className="font-semibold">{k.dry ? `Keep it dry until ${withDay(k.washFrom)}` : `Sulfate-free shampoo until ${fmtShortDate(k.until)}`}</span>
            <span className="text-muted"> · done {fmtShortDate(k.date)}</span>
          </p>
          <p className="mt-1 text-sm leading-snug text-muted">
            {k.dry && `Then sulfate-free shampoo until about ${fmtShortDate(k.until)}. `}
            Going back to Absolut Repair shampoo sooner is safe, but the keratin fades faster. If the salon or brand gave you other times, follow theirs.
          </p>
        </>
      ) : (
        <>
          <p className="text-[15px]">
            <span className="font-semibold">{k.left > 0 ? `Planned for ${withDay(k.date)}` : k.left === 0 ? 'Planned for today' : `Was planned for ${withDay(k.date)}`}</span>
            {k.left > 0 && <span className="text-muted">{` · in ${k.left} ${k.left === 1 ? 'day' : 'days'}`}</span>}
          </p>
          <p className="mt-1 text-sm leading-snug text-muted">Always at least 4 weeks after coloring. If you color later, this moves too.</p>
          <p className="mt-3 mb-1.5 text-sm font-medium">Go ahead only if:</p>
          <HairHow items={KERATIN_CHECKS} />
          <p className="mt-3 text-sm leading-snug text-muted">
            <span className="font-medium text-fg">Before you book:</span> send the salon this message, and check the ingredients they send back against number 2.
          </p>
          <Button className="mt-2.5 w-full" icon={MessageCircle} onClick={() => setNote('ask')}>
            Message for the salon
          </Button>
          <Button className="mt-2 w-full" icon={Scissors} onClick={() => setNote('day')}>
            Note for keratin day
          </Button>
          <BarberNote state={state} today={today} kind={note} onClose={closeNote} />
          <div className="mt-3 rounded-xl bg-surface-2 p-3">
            <p className="text-xs text-muted">Your salon</p>
            <p className="text-[15px] font-semibold">{SALON.name}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted">{SALON.place}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted">{SALON.hours}</p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <SalonLink href={SALON.url} icon={Globe} label="Website" />
              <SalonLink href={SALON.map} icon={MapPin} label="Map" />
              <SalonLink href={SALON.tel} icon={Phone} label="Call" />
            </div>
          </div>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {k && !k.done && (
          <Button size="sm" icon={Sparkles} onClick={() => set({ date: today, done: true }, 'Keratin saved. Keep your hair dry for 3 days.')}>
            I did it today
          </Button>
        )}
        {(!k?.done || over) && (
          <label className="relative inline-flex h-9 items-center rounded-lg border border-line bg-surface-2 px-3 text-sm font-medium">
            {k && !over ? 'Change date' : 'Pick a date'}
            <input
              type="date"
              aria-label="Date of your keratin"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => e.target.value && pick(e.target.value)}
            />
          </label>
        )}
        {k && !over && (
          <Button size="sm" variant="ghost" onClick={() => set(k.done ? { date: k.date } : null, k.done ? 'Marked as not done' : 'Keratin plan removed')}>
            {k.done ? 'Not done' : 'Remove'}
          </Button>
        )}
      </div>
    </Card>
  );
}
