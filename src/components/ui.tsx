import React from 'react';

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function PrimaryButton({ type = 'button', className = '', ...props }: BtnProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[56px] items-center justify-center rounded-full bg-blue-700 px-7 text-base font-black tracking-tight text-white shadow-lift transition-all hover:bg-blue-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none ${className}`}
      {...props}
    />
  );
}

export function SecondaryButton({ type = 'button', className = '', ...props }: BtnProps) {
  return (
    <button
      type={type}
      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border-2 border-slate-200 bg-white px-5 py-2 text-sm font-bold text-slate-800 shadow-sm transition-all hover:border-slate-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:scale-[0.97] ${className}"
      {...props}
    />
  );
}

export function Card({ className = '', padded = true, ...props }: React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }) {
  return (
    <div className={`rounded-[1.75rem] border border-slate-200/80 bg-white shadow-card ${padded ? 'p-5' : ''} ${className}`} {...props} />
  );
}

export function SectionTitle({ level = 2, title, hint }: { level?: 2 | 3; title: string; hint?: string }) {
  const cls = level === 2 ? 'text-xl font-black tracking-tight text-slate-900' : 'text-base font-black tracking-tight text-slate-900';
  const Tag = level === 2 ? 'h2' : 'h3';
  return (
    <div className="mb-3">
      <Tag className={cls}>{title}</Tag>
      {hint && <p className="mt-1 text-sm leading-relaxed text-slate-500">{hint}</p>}
    </div>
  );
}

export function ChipToggle({
  active,
  className = '',
  showIcon = true,
  ...props
}: BtnProps & { active: boolean; showIcon?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:scale-[0.96] ${
        active
          ? 'border-slate-900 bg-slate-900 text-white shadow-md'
          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-900'
      } ${className}`}
      {...props}
    >
      {showIcon && active && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      )}
      {props.children}
    </button>
  );
}

export function ProgressBar({ value, max = 100, label, className = '' }: { value: number; max?: number; label?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={className}>
      {(label || true) && (
        <div className="mb-1 flex justify-between text-xs font-bold text-slate-500">
          <span>{label}</span>
          <span>{Math.round(pct)}%</span>
        </div>
      )}
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
        <div className="h-full rounded-full bg-blue-600 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
