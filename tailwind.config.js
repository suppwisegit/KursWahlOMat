/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        // Brand blue: numeric scale identical to Tailwind `blue` (600 = #2563eb anchor),
        // DEFAULT refined to blue-700 (#1d4ed8) — matches the blue-700 already used
        // for primary actions/badges, so `bg-primary` ≈ `bg-blue-700`, `bg-primary-600` ≈ `bg-blue-600`.
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
          DEFAULT: '#1d4ed8',
          dark: '#1e40af',
          light: '#eff6ff',
        },
        // Ink = slate-900 family for semantic use (`bg-ink`, `text-ink-soft`); slate-* stays as-is.
        ink: {
          DEFAULT: '#0f172a',
          soft: '#334155',
          muted: '#64748b',
        },
        // Aufgabenfeld accents (AF I/II/III). DEFAULTs match the violet/amber/emerald-500
        // dots already used in SubjectGrid/App, so `bg-af1` ≈ `bg-violet-500` etc.
        af1: { DEFAULT: '#8b5cf6', dark: '#7c3aed', light: '#f5f3ff' },
        af2: { DEFAULT: '#f59e0b', dark: '#d97706', light: '#fffbeb' },
        af3: { DEFAULT: '#10b981', dark: '#059669', light: '#ecfdf5' },
        // Semantic status tones (mirrors the emerald/amber families already used inline).
        success: { DEFAULT: '#059669', dark: '#047857', light: '#ecfdf5' },
        warning: { DEFAULT: '#d97706', dark: '#b45309', light: '#fffbeb' },
      },
      boxShadow: {
        soft: '0 1px 2px rgb(15 23 42 / 0.04), 0 1px 3px rgb(15 23 42 / 0.06)',
        card: '0 1px 3px rgb(15 23 42 / 0.06), 0 4px 12px rgb(15 23 42 / 0.06)',
        pop: '0 12px 32px -8px rgb(15 23 42 / 0.18), 0 4px 12px rgb(15 23 42 / 0.10)',
        lift: '0 4px 14px rgb(37 99 235 / 0.25)',
      },
      borderRadius: {
        // DEFAULT kept at Tailwind's 0.25rem so existing bare `rounded` is unchanged;
        // `card`/`sheet` mirror the rounded-2xl/3xl already used for cards & sheets.
        DEFAULT: '0.25rem',
        card: '1rem',
        sheet: '1.5rem',
      },
      maxWidth: {
        app: '80rem',
        content: '48rem',
        reading: '42rem',
      },
      container: {
        center: true,
        padding: { DEFAULT: '1rem', sm: '1.5rem' },
        screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px' },
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        pop: {
          '0%': { transform: 'scale(0.96)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease-out both',
        'slide-up': 'slide-up 0.3s cubic-bezier(0.16, 1, 0.3, 1) both',
        pop: 'pop 0.15s ease-out both',
      },
    },
  },
  plugins: [],
};
