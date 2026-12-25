import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StoreProvider, useStore } from './lib/store';
import { AppCtx } from './lib/app-context';
import { ReminderBanner, RestTimer, TabBar, Toast } from './components/chrome';
import Today from './screens/Today';
import Food from './screens/Food';
import Train from './screens/Train';
import Hair from './screens/Hair';
import Skin from './screens/Skin';
import Progress from './screens/Progress';
import More from './screens/More';
import FoodSheet from './components/FoodSheet';
import { dueBetween, isOccurrenceDone, isOccurrenceMissed, occurrenceAt, reminderContent } from './lib/reminders';
import { buzz, chime, showSystemNotification, unlockAudio } from './lib/notify';
import * as ops from './lib/ops';
import { dayKey, fmtShortDate, uid, ymd } from './lib/time';
import { loadInfo } from './lib/storage';
import { ensureWeeklySplit } from './lib/defaults';
import { useBotSync, useCloudSync } from './lib/sync';
import { hairAppKey } from './lib/hair';

const LAST_CHECK = 'fuel-lift:lastCheck';
const FIRED = 'fuel-lift:fired';
const TIMER = 'fuel-lift:timer';
const GRACE_MS = 45 * 60 * 1000; // reminders missed while the app was closed still show if < 45 min old

const readJSON = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
};

function initialTab() {
  const q = new URLSearchParams(location.search);
  const go = q.get('go');
  if (['today', 'food', 'train', 'hair', 'skin', 'progress', 'more'].includes(go)) return go;
  if (go === 'hair-start') return 'hair'; // Telegram link: opens guided mode (see Hair)
  return sessionStorage.getItem('fuel-lift:tab') || 'today';
}

function Shell() {
  const { state, mutate, latest, today, apply } = useStore();
  const [tab, setTab] = useState(initialTab);
  const [moreView, setMoreView] = useState('main');
  const [toastMsg, setToastMsg] = useState(null);
  const [banners, setBanners] = useState([]);
  // "Something else" for a lunch/dinner: { rem, okey, dayKey, initial?, estimate?, open }
  const [mealSheet, setMealSheet] = useState(null);
  const openMeal = useCallback((m) => setMealSheet({ ...m, open: true }), []);
  const [timer, setTimer] = useState(() => {
    const t = readJSON(TIMER, null);
    return t && t.endAt > Date.now() - 5000 ? t : null;
  });

  // ---------- theme ----------
  const theme = state.settings.theme;
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const t = theme === 'system' ? (mq.matches ? 'light' : 'dark') : theme;
      document.documentElement.setAttribute('data-theme', t);
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f3f5f8' : '#0b0f14');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  // Plan v2: switch to the weekday split once no workout is in progress.
  const splitPending = !state.meta.splitApplied && state.meta.plan >= 2;
  useEffect(() => {
    if (splitPending && !state.activeSession) mutate((d) => void ensureWeeklySplit(d));
  }, [splitPending, state.activeSession, mutate]);

  // iOS/Safari only allow audio after a user gesture.
  useEffect(() => {
    const h = () => unlockAudio();
    window.addEventListener('pointerdown', h, { once: true });
    return () => window.removeEventListener('pointerdown', h);
  }, []);

  const go = useCallback((t, sub) => {
    setTab(t);
    if (t === 'more') setMoreView(sub || 'main');
    sessionStorage.setItem('fuel-lift:tab', t);
    window.scrollTo({ top: 0 });
  }, []);

  const toast = useCallback((text, action, ms) => setToastMsg({ id: uid(), text, action, ms }), []);
  const clearToast = useCallback(() => setToastMsg(null), []);
  // Say so if the data had to be rescued while the app was opening.
  useEffect(() => {
    if (loadInfo.restoredAt) toast(`Your data was restored from the safety copy of ${fmtShortDate(ymd(new Date(loadInfo.restoredAt)))}`, null, 12000);
    else if (loadInfo.stuckAt) toast('Part of an update didn’t finish. Your data is safe, and the app will try again.', null, 10000);
  }, [toast]);

  // `done`: what to show when it ends; set for timers that aren't a rest between sets (hair routine).
  const startRest = useCallback((sec, label, total, done) => {
    const t = { endAt: Date.now() + sec * 1000, total: Math.max(sec, total || sec), label: label || '', ...(done ? { done } : {}) };
    setTimer(t);
    localStorage.setItem(TIMER, JSON.stringify(t));
  }, []);
  const stopRest = useCallback(() => {
    setTimer(null);
    localStorage.removeItem(TIMER);
  }, []);

  // ---------- reminder engine ----------
  const fire = useCallback(
    (occs, { forceSystem = false } = {}) => {
      const s = latest.current;
      // Telegram handles reminders when connected; the app stays quiet to avoid double pings.
      const viaTelegram = (s.meta.tg?.paired && s.meta.tg?.reminders !== false) || (s.meta.tg?.paired && s.meta.push?.enabled);
      const items = [];
      for (const o of occs) {
        if (viaTelegram && !o.test) continue;
        const rem = s.reminders.find((r) => r.id === o.id);
        if (!rem) continue;
        const occ = { ...o, okey: o.baseKey || o.okey };
        if (!o.test && (isOccurrenceDone(rem, occ, s) || isOccurrenceMissed(occ, s))) continue; // already handled: stay quiet
        const c = reminderContent(rem, s, undefined, o.dayKey);
        items.push({ ...o, title: c.title, body: c.body, ask: c.ask, missed: Date.now() - o.at > 3 * 60e3 });
      }
      if (!items.length) return;
      setBanners((b) => [...b.filter((x) => !items.some((i) => i.okey === x.okey)), ...items].slice(-6));
      const foreground = document.visibilityState === 'visible' && document.hasFocus();
      if (foreground) {
        if (s.settings.sound) chime();
        if (s.settings.vibrate) buzz();
      }
      if (!foreground || forceSystem) {
        for (const i of items) showSystemNotification(i.title, i.body, { key: i.okey, url: `./?r=${encodeURIComponent(i.okey)}` });
      }
    },
    [latest]
  );

  useEffect(() => {
    const check = () => {
      const s = latest.current;
      const now = Date.now();
      let last = Number(localStorage.getItem(LAST_CHECK)) || now;
      if (now - last > 12 * 3600e3) last = now - 12 * 3600e3;
      const fired = new Set(readJSON(FIRED, []));
      const due = dueBetween(s.reminders, last, now, s.settings.dayStartHour);
      const snoozed = (s.meta.snoozes || [])
        .filter((z) => z.at > last && z.at <= now)
        .map((z) => ({ id: z.id, okey: `${z.okey}#${z.at}`, baseKey: z.okey, dayKey: z.okey.split('@')[1], at: z.at }));
      const fresh = [...due, ...snoozed].filter((o) => !fired.has(o.okey) && now - o.at <= GRACE_MS);
      fresh.forEach((o) => fired.add(o.okey));
      localStorage.setItem(FIRED, JSON.stringify([...fired].slice(-300)));
      localStorage.setItem(LAST_CHECK, String(now));
      if (fresh.length) fire(fresh);
    };
    check();
    const id = setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [fire, latest]);

  // Show the banner (with its Log button) for a reminder occurrence, e.g. after tapping a phone notification.
  const openBanner = useCallback(
    (key) => {
      const okey = hairAppKey(key || '');
      const [id, day, time] = okey.split('@');
      const s = latest.current;
      const rem = s.reminders.find((r) => r.id === id);
      if (!rem || !day || !time) return;
      const occ = { id, okey, dayKey: day, time, at: occurrenceAt(day, time, s.settings.dayStartHour) };
      if (isOccurrenceDone(rem, occ, s) || isOccurrenceMissed(occ, s)) return;
      const c = reminderContent(rem, s, undefined, day);
      setBanners((b) => [...b.filter((x) => x.okey !== okey), { ...occ, title: c.title, body: c.body, ask: c.ask, missed: Date.now() - occ.at > 3 * 60e3 }]);
    },
    [latest]
  );
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const r = q.get('r');
    if (r) {
      openBanner(r);
      q.delete('r');
      history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}`);
    }
  }, [openBanner]);

  // Tapping a system notification focuses the app; make sure its banner is on top.
  useEffect(() => {
    const onMsg = (e) => {
      if (e.data?.type !== 'notification-click' || !e.data.key) return;
      let found = false;
      setBanners((b) => {
        const i = b.findIndex((x) => x.okey === e.data.key);
        if (i < 0) return b;
        found = true;
        return [...b.slice(0, i), ...b.slice(i + 1), b[i]];
      });
      setTimeout(() => !found && openBanner(e.data.key), 0);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, [openBanner]);

  useBotSync({ state, mutate, today, latest, toast });
  useCloudSync({ state, latest, apply });

  const dismissBanner = useCallback((okey) => setBanners((b) => b.filter((x) => x.okey !== okey)), []);

  const actOnBanner = useCallback(
    (b, what, choiceId) => {
      const rem = latest.current.reminders.find((r) => r.id === b.id);
      const key = b.dayKey;
      const base = b.baseKey || b.okey;
      if (what === 'log' && rem) {
        const r = rem.dynamic === 'water' ? { ...rem, actions: { ...rem.actions, waterMl: b.ask || rem.actions.waterMl } } : rem;
        mutate((d) => ops.runReminderActions(d, key, r, base, undefined, choiceId));
        toast('Logged. Nice work.');
      } else if (what === 'done') {
        mutate((d) => ops.markDone(d, key, base));
      } else if (what === 'snooze') {
        mutate((d) => ops.snooze(d, b.id, base, 10));
        toast('Snoozed for 10 minutes');
      } else if (what === 'train') {
        mutate((d) => ops.markDone(d, key, base));
        go('train');
      } else if (what === 'hair' || what === 'skin') {
        go(what); // tick the steps there; opening it isn't doing it
      } else if (what === 'custom' && rem) {
        openMeal({ rem, okey: base, dayKey: key });
      } else if (what === 'today') {
        go('today');
        setTimeout(() => document.getElementById('steps-input')?.focus(), 400);
      }
      dismissBanner(b.okey);
    },
    [mutate, toast, go, dismissBanner, latest, openMeal]
  );

  const testReminder = useCallback(
    (remId) => {
      const s = latest.current;
      const rem = s.reminders.find((r) => r.id === remId) || s.reminders[0];
      const key = dayKey(new Date(), s.settings.dayStartHour);
      fire([{ id: rem.id, okey: `${rem.id}@${key}@test-${Date.now()}`, dayKey: key, at: Date.now(), test: true }], { forceSystem: true });
    },
    [fire, latest]
  );

  const app = useMemo(
    () => ({ tab, go, moreView, setMoreView, toast, toastMsg, clearToast, timer, startRest, stopRest, banners, dismissBanner, actOnBanner, testReminder, openMeal }),
    [tab, go, moreView, toast, toastMsg, clearToast, timer, startRest, stopRest, banners, dismissBanner, actOnBanner, testReminder, openMeal]
  );

  const Screen = { today: Today, food: Food, train: Train, hair: Hair, skin: Skin, progress: Progress, more: More }[tab] || Today;

  return (
    <AppCtx.Provider value={app}>
      <div className={timer ? 'pb-[calc(env(safe-area-inset-bottom)+200px)]' : 'pb-[calc(env(safe-area-inset-bottom)+84px)]'}>
        <div className="mx-auto min-h-dvh max-w-lg">
          <Screen />
        </div>
      </div>
      <ReminderBanner />
      <FoodSheet
        open={!!mealSheet?.open}
        onClose={() => setMealSheet((m) => m && { ...m, open: false })}
        mode="log"
        dateKey={mealSheet?.dayKey || today}
        meal={mealSheet}
        initial={mealSheet?.initial}
        estimate={mealSheet?.estimate}
      />
      <RestTimer />
      <Toast />
      <TabBar />
    </AppCtx.Provider>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
