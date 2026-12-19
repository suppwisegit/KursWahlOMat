import React from 'react';

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function PrimaryButton({ type = 'button', className = '', ...props }: BtnProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[56px] items-center justify-center rounded-full bg-blue-700 px-7 text-base font-black tracking-tight text-white shadow-sm transition-all hover:bg-blue-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none ${className}`}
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
