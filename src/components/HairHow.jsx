import { cx } from './ui';

/** Numbered how-to for one hair step (`how` in lib/hair.js). `large` for step-by-step mode. */
export default function HairHow({ items, large }) {
  return (
    <ol className={cx('rounded-xl', large ? 'space-y-2.5 bg-surface p-4 text-base' : 'space-y-1.5 bg-surface-2 p-3 text-sm')}>
      {items.map((t, i) => (
        <li key={t} className="flex gap-2.5 leading-snug">
          <span className="tnum w-3 shrink-0 font-semibold text-lift">{i + 1}</span>
          <span>{t}</span>
        </li>
      ))}
    </ol>
  );
}
