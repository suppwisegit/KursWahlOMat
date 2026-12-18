import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

/** Kleine, getypte UI-Bausteine (Slate + Blue, rounded-2xl/3xl, weiche Schatten). */

function cx(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white';

/* ---------------------------------- Card ---------------------------------- */

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Innenabstand anwenden (Standard: true). */
  padded?: boolean;
}

export function Card({ className, padded = true, children, ...rest }: CardProps) {
  return (
    <div
      className={cx(
        'min-w-0 rounded-3xl border border-slate-200 bg-white shadow-sm shadow-slate-200/60',
        padded && 'p-4 sm:p-6',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

/* ------------------------------ SectionTitle ------------------------------ */

export interface SectionTitleProps {
  title?: ReactNode;
  hint?: ReactNode;
  /** Ohne eigene `hint` wird `children` als Hinweistext unter der Überschrift gezeigt. */
  children?: ReactNode;
  level?: 2 | 3;
  className?: string;
  titleClassName?: string;
}

export function SectionTitle({ title, hint, children, level = 2, className, titleClassName }: SectionTitleProps) {
  const Heading = level === 3 ? 'h3' : 'h2';
  const heading = title ?? children;
  const hintText = hint ?? (title !== undefined ? children : undefined);
  if (!heading && !hintText) return null;
  return (
    <div className={cx('mb-4 min-w-0', className)}>
      {heading ? (
        <Heading className={cx('text-xl font-black tracking-tight text-slate-900 sm:text-2xl', titleClassName)}>
          {heading}
        </Heading>
      ) : null}
      {hintText ? <p className="mt-1 text-sm leading-relaxed text-slate-600">{hintText}</p> : null}
    </div>
  );
}

/* --------------------------------- Buttons --------------------------------- */

export type PrimaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;
export type SecondaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function PrimaryButton({ type = 'button', className, children, ...rest }: PrimaryButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-all duration-150 hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:text-base',
        focusRing,
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ type = 'button', className, children, ...rest }: SecondaryButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-sm transition-all duration-150 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none',
        focusRing,
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* -------------------------------- ChipToggle -------------------------------- */

export interface ChipToggleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Aktiv = ausgewählt (gefüllt, primär). */
  active?: boolean;
  /** Alias zu `active`, falls der Aufrufer so benennt. */
  selected?: boolean;
  /** Häkchen/Plus-Symbol anzeigen (Standard: true). */
  showIcon?: boolean;
  children: ReactNode;
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ChipToggle({ type = 'button', active, selected, showIcon = true, className, children, disabled, ...rest }: ChipToggleProps) {
  const isActive = active ?? selected ?? false;
  return (
    <button
      type={type}
      disabled={disabled}
      aria-pressed={isActive}
      className={cx(
        'inline-flex min-h-[48px] max-w-full items-center justify-center gap-1.5 break-words rounded-full border px-4 py-2 text-center text-sm font-bold leading-tight transition-all duration-150 [overflow-wrap:anywhere] enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50',
        isActive
          ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20 hover:bg-blue-700'
          : 'border-slate-200 bg-white text-slate-700 shadow-sm hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700',
        focusRing,
        className,
      )}
      {...rest}
    >
      {showIcon ? (
        isActive ? <CheckIcon className="h-4 w-4 shrink-0" /> : <PlusIcon className="h-4 w-4 shrink-0" />
      ) : null}
      <span className="min-w-0">{children}</span>
    </button>
  );
}

/* -------------------------------- ProgressBar -------------------------------- */

export interface ProgressBarProps {
  /**
   * Fortschritt in Prozent (0–100). Mit `max` wird `value / max * 100` gerechnet.
   */
  value: number;
  max?: number;
  label?: ReactNode;
  /** Prozentzahl neben dem Label anzeigen (Standard: true, sobald ein Label gesetzt ist). */
  showLabel?: boolean;
  className?: string;
  barClassName?: string;
}

export function ProgressBar({ value, max, label, showLabel, className, barClassName }: ProgressBarProps) {
  const raw = max !== undefined && max > 0 ? (value / max) * 100 : value;
  const percent = Math.min(100, Math.max(0, Number.isFinite(raw) ? raw : 0));
  const rounded = Math.round(percent);
  const showText = showLabel ?? label !== undefined;
  return (
    <div className={cx('min-w-0', className)}>
      {showText ? (
        <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <span className="min-w-0 truncate">{label}</span>
          <span className="shrink-0 tabular-nums">{rounded}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        aria-label={typeof label === 'string' ? label : undefined}
        className={cx('h-2 overflow-hidden rounded-full bg-slate-200', barClassName)}
      >
        <div
          className="h-full rounded-full bg-blue-600 transition-[width] duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
