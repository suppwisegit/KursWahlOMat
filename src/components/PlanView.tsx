import React, { Fragment } from 'react';
import { SUBJECTS, subjectName } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';
import type { PlanResult, ExtraCourse, Semester } from '../domain/types';
import { semesterCourses } from '../domain/plan';

interface Props {
  plan: PlanResult;
  onAddSuggestion: (ex: ExtraCourse) => void;
}

const KIND_LABEL: Record<string, string> = {
  LK: 'LK', PF3: '3. PF', PF4: '4. PF', PK_REF: '5. PK Ref.', PK_BEZ: '5. PK Bez.',
  PFLICHT: 'Pflicht', ZUSATZ: 'Zusatz', EK: 'EK',
};

const AF_STYLE: Record<string, { dot: string; pill: string; label: string }> = {
  'AF I': { dot: 'bg-violet-500', pill: 'bg-violet-100 text-violet-700', label: 'AF I · Sprachlich-literarisch-künstlerisch' },
  'AF II': { dot: 'bg-amber-500', pill: 'bg-amber-100 text-amber-800', label: 'AF II · Gesellschaftswissenschaftlich' },
  'AF III': { dot: 'bg-emerald-500', pill: 'bg-emerald-100 text-emerald-800', label: 'AF III · Mathematisch-naturwissenschaftlich' },
  'Weitere Fächer': { dot: 'bg-rose-500', pill: 'bg-rose-100 text-rose-700', label: 'Weitere Fächer' },
};

function afGroup(id: string): string {
  if (id in SUBJECTS) {
    const af = SUBJECTS[id as SubjectId].af;
    return af ? `AF ${af}` : 'Weitere Fächer';
  }
  return 'Weitere Fächer';
}

const GROUP_ORDER = ['AF I', 'AF II', 'AF III', 'Weitere Fächer'];
const SEMS: Semester[] = ['Q1', 'Q2', 'Q3', 'Q4'];

function ProgressRing({ pct, ok }: { pct: number; ok: boolean }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 84 84" className="h-[84px] w-[84px] -rotate-90" role="img" aria-label={`${Math.round(pct * 100)} Prozent der Mindeststunden erreicht`}>
      <circle cx="42" cy="42" r={r} fill="none" strokeWidth="9" className="stroke-white/25" />
      <circle
        cx="42" cy="42" r={r} fill="none" strokeWidth="9" strokeLinecap="round"
        className={ok ? 'stroke-emerald-300' : 'stroke-white'}
        strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct))}
      />
    </svg>
  );
}

export default function PlanView({ plan, onAddSuggestion }: Props) {
  const groups = GROUP_ORDER.map((g) => ({
    g,
    courses: plan.courses.filter((c) => afGroup(c.id) === g),
  })).filter((x) => x.courses.length);

  const hoursPct = Math.min(1, plan.totalHours / 132);
  const allOk = plan.hoursOk && plan.coursesOk && !plan.openRequirements.length;
  const semLabel: Record<Semester, string> = { Q1: 'Q1 · 11.1', Q2: 'Q2 · 11.2', Q3: 'Q3 · 12.1', Q4: 'Q4 · 12.2' };

  return (
    <div className="min-w-0 space-y-5">
      {/* Summary-Karte */}
      <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0b1b3f] via-blue-800 to-blue-600 p-5 text-white shadow-lift sm:p-6">
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            <ProgressRing pct={hoursPct} ok={plan.hoursOk} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-black leading-none tabular-nums">{plan.totalHours}</span>
              <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/70">Stunden</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-black tracking-tight">Dein Stundenplan steht</span>
              {plan.rowId && <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-blue-800">Emmy-Zeile {plan.rowId}</span>}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-blue-100">
              Ziel: <b>132–138</b> Jahreswochenstunden · aktuell <b>{plan.totalCourses} Kurse</b> (mind. 32)
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${plan.hoursOk ? 'bg-emerald-400/90 text-emerald-950' : 'bg-white/15 text-white'}`}>
                {plan.hoursOk ? '✓ Stunden im Zielbereich' : plan.totalHours > 138 ? 'Zu viele Stunden' : `Noch ${plan.deficitHours} Std. fehlen`}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${plan.coursesOk ? 'bg-emerald-400/90 text-emerald-950' : 'bg-white/15 text-white'}`}>
                {plan.coursesOk ? '✓ Kurszahl erreicht' : `${32 - plan.totalCourses} Kurse fehlen`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {plan.violations.length > 0 ? (
        <ul className="space-y-2 rounded-[1.5rem] border border-amber-200 bg-amber-50 p-4">
          {plan.violations.map((v, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-snug text-amber-950">
              <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[11px] font-black text-white">!</span>
              <span className="min-w-0 flex-1 break-words">{v.message}{v.detail ? ` ${v.detail}` : ''}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2.5 rounded-[1.5rem] border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-900">
          <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><path d="M20 6 9 17l-5-5" /></svg>
          </span>
          Alles erfüllt – deine Wahl ist komplett und gültig.
        </p>
      )}

      {/* Kursliste nach Aufgabenfeldern */}
      <div className="space-y-4">
        {groups.map(({ g, courses }) => (
          <section key={g} className="overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-card">
            <header className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-3.5">
              <span className={`h-3 w-3 rounded-full ${AF_STYLE[g].dot}`} aria-hidden="true" />
              <h3 className="text-sm font-black tracking-tight text-slate-900">{AF_STYLE[g].label}</h3>
              <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-black text-slate-500">{courses.length}</span>
            </header>
            <ul className="divide-y divide-slate-100">
              {courses.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3" title={c.reason}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="break-words text-[15px] font-bold leading-tight text-slate-900 [overflow-wrap:anywhere]">{c.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${AF_STYLE[g].pill}`}>{KIND_LABEL[c.kind]}</span>
                    </div>
                    <div className="mt-1.5 flex gap-1" aria-label={`Belegt in: ${c.semesters.join(', ')}`}>
                      {SEMS.map((s) => (
                        <span key={s} className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${c.semesters.includes(s) ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-300'}`}>{s}</span>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-base font-black tabular-nums text-slate-900">{c.hoursPerWeek * c.semesters.length}</span>
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Std.</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {plan.courses.length === 0 && (
          <p className="rounded-[1.75rem] border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm font-semibold text-slate-400">
            Noch keine Kurse gewählt – fang oben mit den Leistungskursen an.
          </p>
        )}
      </div>

      {/* Semester-Snap-Karten */}
      <div>
        <h3 className="mb-3 text-base font-black tracking-tight text-slate-900">Deine Halbjahre im Überblick</h3>
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 scrollbar-hide lg:grid lg:grid-cols-4 lg:overflow-visible">
          {SEMS.map((s) => {
            const cs = semesterCourses(plan, s);
            return (
              <div key={s} className="min-w-[76%] shrink-0 snap-start rounded-[1.75rem] border border-slate-200/80 bg-white p-4 shadow-card sm:min-w-[44%] lg:min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-base font-black tracking-tight text-slate-900">{semLabel[s]}</span>
                  <span className="shrink-0 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-black text-white">{cs.length}</span>
                </div>
                <ul className="space-y-1.5">
                  {cs.map((c) => (
                    <li key={s + c.id} className="flex min-w-0 items-center gap-2 text-sm leading-tight text-slate-700">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${AF_STYLE[afGroup(c.id)].dot}`} aria-hidden="true" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{c.name}</span>
                    </li>
                  ))}
                  {!cs.length && <li className="text-sm italic text-slate-300">—</li>}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-1 text-[11px] font-semibold text-slate-400 lg:hidden">Wische seitlich, um alle Halbjahre zu sehen.</p>
      </div>

      {plan.suggestions.length > 0 && (
        <div className="rounded-[1.75rem] border border-blue-100 bg-blue-50 p-5">
          <h4 className="text-base font-black tracking-tight text-blue-950">Bis zu den Mindest-132 Stunden fehlen {plan.deficitHours}.</h4>
          <p className="mb-3 mt-1 text-sm leading-relaxed text-blue-800">Diese Kurse bringen dich auf die Zielmarke:</p>
          <div className="flex flex-wrap gap-2">
            {plan.suggestions.map((sc, i) => (
              <button
                key={i} type="button" onClick={() => onAddSuggestion(sc)}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full bg-blue-700 px-4 py-2 text-sm font-bold text-white shadow-md transition-transform active:scale-95"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="h-4 w-4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                {subjectName(sc.subject)} · {sc.semesters} Halbjahre (+{sc.semesters * (sc.subject === 'sp' ? 2 : 3)} Std.)
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button" onClick={() => window.print()}
        className="no-print inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-6 text-base font-black text-white shadow-lift transition-transform active:scale-[0.98] sm:w-auto"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v7H6z" /></svg>
        Offiziellen Übersichtsplan drucken
      </button>
      <p className="no-print text-xs leading-relaxed text-slate-400">
        Erzeugt das amtliche Formular (2 Seiten A4) mit allen Pflichtangaben – zum Ausdrucken, Unterschreiben und Abgeben.
      </p>
    </div>
  );
}
