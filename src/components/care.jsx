// Pieces shared by the Hair and Skin pages.
import { useState } from 'react';
import { Check, ChevronDown, Lightbulb, Timer, Wind } from 'lucide-react';
import { useApp } from '../lib/app-context';
import { skipReason } from '../lib/hair';
import { Button, Segmented, cx } from './ui';
import HairHow from './HairHow';

const fmtTimer = (sec) => (sec > 60 ? `${sec / 60} min` : `${sec} s`);

/** Hair and Skin share one tab; this switches between them. */
export function CareSwitch({ value }) {
  const { go } = useApp();
  return (
    <Segmented
      value={value}
      onChange={(v) => v !== value && go(v)}
      options={[
        { value: 'hair', label: 'Hair' },
        { value: 'skin', label: 'Skin' },
      ]}
    />
  );
}

/** A card that opens on tap: reference you look up now and then. */
export function Fold({ title, icon: Icon, iconClass, open: openProp, onToggle, children }) {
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

/** One step of a routine: tick it, start its timer, or open its how-to. */
export function Step({ step: s, n, done, canTick, timers, onTick, onTimer, onGuide }) {
  const [howOpen, setHowOpen] = useState(false);
  const why = s.skip ? skipReason(s) : '';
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
