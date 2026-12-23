// Guided hair routine: one step per screen with big buttons (wet hands, dryer in one hand), built-in timers,
// the blow-dry drawings on the steps that need them, and the screen kept awake.
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Lightbulb, Timer, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { useApp } from '../lib/app-context';
import { useTicker, useWakeLock } from '../lib/hooks';
import { Button, IconButton, cx } from './ui';
import { StepAir, StepBrush, StepCool } from './BlowDryGuide';
import HairHow from './HairHow';
import { hairDay } from '../lib/hair';
import { addDays, fmtDuration } from '../lib/time';
import * as ops from '../lib/ops';

/** The day's steps as screens. Blow-drying takes two (brush, then air), so each gets its drawing. */
function screensFor(steps) {
  return steps
    .filter((s) => !s.skip)
    .flatMap((s) => {
      if (s.id === 'blow' || s.id === 'touch-up')
        return [
          { step: s, key: `${s.id}-1`, title: 'Brush under the mid-lengths', detail: 'Hair rests on top of the brush', tip: s.tip, Art: StepBrush },
          { step: s, key: `${s.id}-2`, title: 'Blow-dry, root to tip', detail: 'Nozzle 45° down while the brush pulls the ends straight', Art: StepAir, ticks: true },
        ];
      return [{ step: s, key: s.id, title: s.title, detail: s.detail, tip: s.tip, Art: s.id === 'cool' ? StepCool : null, ticks: true }];
    });
}

export default function HairGuided({ onClose }) {
  const { state, mutate, today } = useStore();
  const { timer, startRest, stopRest } = useApp();
  useWakeLock(state.settings.keepAwake);
  const day = hairDay(state, today);
  // The list is fixed when you start, so ticking or a 48 h hold running out can't shift the screens under you.
  const [screens] = useState(() => screensFor(day.steps));
  // Pick up where you left off.
  const [at, setAt] = useState(() => {
    const i = screens.findIndex((s) => !day.ticks[s.step.id]);
    return i < 0 ? screens.length : i;
  });
  const cur = screens[at];

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const start = (s, sec) => startRest(sec, s.step.title, sec, s.step.timerDone);
  const move = (to, forward) => {
    if (timer && cur && timer.label === cur.step.title) stopRest();
    const next = screens[to];
    if (forward && next?.step.auto) start(next, next.step.timer[0]);
    setAt(to);
  };
  const done = () => {
    if (cur.ticks && !state.days[today]?.hair?.[cur.step.id]) mutate((d) => ops.toggleHairStep(d, today, cur.step.id));
    move(at + 1, true);
  };

  // Skip the whole step, also when it takes two screens.
  const skip = () => {
    const i = screens.findIndex((s, n) => n > at && s.step.id !== cur.step.id);
    move(i < 0 ? screens.length : i, true);
  };

  const tomorrow = hairDay(state, addDays(today, 1)).type.name;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={`${day.type.name}, step by step`}>
      <div className="pt-safe mx-auto w-full max-w-lg shrink-0">
        <div className="flex items-center gap-2 px-4 py-2">
          <p className="tnum min-w-0 flex-1 truncate text-sm font-medium text-muted">
            {day.type.name}
            {cur && ` · ${at + 1} of ${screens.length}`}
          </p>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2" />
        </div>
        <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(at / Math.max(1, screens.length)) * 100}%` }} />
        </div>
      </div>

      {cur ? (
        <>
          <div key={cur.key} className="anim-fade mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col overflow-y-auto px-5 py-4">
            {/* my-auto centers short steps but keeps the top reachable when a step is taller than the screen */}
            <div className="my-auto flex flex-col gap-5">
              {cur.Art && (
                <div className="mx-auto w-full" style={{ maxWidth: 'min(24rem, 44dvh)' }}>
                  <cur.Art />
                </div>
              )}
              <div>
                <h2 className="text-3xl leading-tight font-bold tracking-tight text-balance">{cur.title}</h2>
                {cur.detail && <p className="mt-2 text-xl leading-snug text-muted">{cur.detail}</p>}
                {cur.step.optional && <p className="mt-1 text-base text-faint">Optional</p>}
              </div>
              {cur.step.timer && <StepTimer screen={cur} timer={timer} onStart={(sec) => start(cur, sec)} />}
              {cur.step.how && <HairHow items={cur.step.how} large />}
              {cur.tip && (
                <p className="flex gap-2.5 rounded-xl bg-surface p-3.5 text-base leading-snug">
                  <Lightbulb size={20} className="mt-0.5 shrink-0 text-carbs" aria-hidden />
                  {cur.tip}
                </p>
              )}
            </div>
          </div>
          <div className="mx-auto w-full max-w-lg shrink-0 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <div className="flex gap-2">
              <Button aria-label="Back" className="!h-16 w-16 !rounded-2xl !px-0" disabled={at === 0} onClick={() => move(at - 1)}>
                <ArrowLeft size={24} aria-hidden />
              </Button>
              <Button className="!h-16 !rounded-2xl !px-5 !text-base" onClick={skip}>
                Skip
              </Button>
              <Button variant="primary" className="!h-16 flex-1 !rounded-2xl !text-lg" onClick={done}>
                {cur.ticks ? 'Done' : 'Next'} <ArrowRight size={22} aria-hidden />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <div className="anim-fade mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-accent text-on-accent">
            <Check size={42} strokeWidth={3} aria-hidden />
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">{day.finished ? 'Hair done' : 'End of the steps'}</h2>
          <p className="text-lg text-muted">
            {!day.finished && `${day.done} of ${day.total} ticked. `}Tomorrow: {tomorrow.toLowerCase()}
          </p>
          <Button variant="primary" className="mt-4 !h-16 w-full !rounded-2xl !text-lg" onClick={onClose}>
            Close
          </Button>
          <Button variant="ghost" onClick={() => move(screens.length - 1)}>
            Back to the last step
          </Button>
        </div>
      )}
    </div>
  );
}

function StepTimer({ screen, timer, onStart }) {
  const now = useTicker(250);
  const mine = timer && timer.label === screen.step.title ? timer : null;
  const left = mine ? Math.max(0, (mine.endAt - now) / 1000) : null;
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (left === 0) setOver(true);
    else if (left > 0) setOver(false);
  }, [left]);
  const label = (sec) => (sec > 60 ? `${sec / 60} min` : `${sec} s`);

  if (left > 0)
    return (
      <div className="rounded-2xl border border-line bg-surface p-4">
        <p className="tnum text-center text-6xl font-bold" role="timer">
          {fmtDuration(Math.ceil(left))}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-3">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.min(100, (1 - left / mine.total) * 100)}%` }} />
        </div>
      </div>
    );
  return (
    <div>
      {over && (
        <p className="mb-3 flex items-center gap-2 text-lg font-semibold text-accent" role="status">
          <Check size={22} strokeWidth={3} aria-hidden /> {screen.step.timerDone}
        </p>
      )}
      <div className="flex gap-2">
        {screen.step.timer.map((sec) => (
          <Button key={sec} icon={Timer} className={cx('!h-14 flex-1 !rounded-2xl !text-lg', !over && '!border-accent/50 !text-accent')} onClick={() => onStart(sec)}>
            {over ? 'Again' : 'Start'} {label(sec)}
          </Button>
        ))}
      </div>
    </div>
  );
}
