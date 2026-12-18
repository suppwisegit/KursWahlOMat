import { Fragment } from 'react';
import { SUBJECTS, subjectName } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';
import type { PlanResult, ExtraCourse, Semester, PlanCourse } from '../domain/types';
import { semesterCourses } from '../domain/plan';

interface Props {
  plan: PlanResult;
  onAddSuggestion: (ex: ExtraCourse) => void;
}

const KIND_LABEL: Record<string, string> = {
  LK: 'LK',
  PF3: '3. PF',
  PF4: '4. PF',
  PK_REF: '5. PK Ref.',
  PK_BEZ: '5. PK Bez.',
  PFLICHT: 'Pflicht',
  ZUSATZ: 'Zusatz',
  EK: 'EK',
};

const SEMESTERS: Semester[] = ['Q1', 'Q2', 'Q3', 'Q4'];

const SEM_LABEL: Record<Semester, string> = {
  Q1: '11.1',
  Q2: '11.2',
  Q3: '12.1',
  Q4: '12.2',
};

function afGroup(id: string): string {
  if (id in SUBJECTS) {
    const af = SUBJECTS[id as SubjectId].af;
    return af ? `AF ${af}` : 'Weitere Fächer';
  }
  return 'Weitere Fächer';
}

const GROUP_ORDER = ['AF I', 'AF II', 'AF III', 'Weitere Fächer'];

/** Akzentfarben je Aufgabenfeld – passend zu SubjectGrid. */
const AF_DOT: Record<string, string> = {
  'AF I': 'bg-violet-500',
  'AF II': 'bg-amber-500',
  'AF III': 'bg-emerald-500',
  'Weitere Fächer': 'bg-slate-400',
};

function dotClass(course: PlanCourse): string {
  return AF_DOT[afGroup(course.id)] ?? 'bg-slate-400';
}

/* ---- kleine Icons (SVG, keine Emojis) ---- */

function CheckIcon({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden className={className}>
      <path d="M2.5 6.2 4.8 8.4 9.5 3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden className="h-3.5 w-3.5">
      <path d="M10 3.5 17 16H3L10 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 8.2v3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10" cy="13.8" r="0.9" fill="currentColor" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden className="h-4 w-4 shrink-0">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PrinterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className="h-5 w-5 shrink-0">
      <path
        d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"
        stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
      />
      <path d="M6 14h12v7H6z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

/** Fortschrittsring: gefüllt bis zum Erreichen der Mindest-132 Stunden. */
function HoursRing({ totalHours, hoursOk }: { totalHours: number; hoursOk: boolean }) {
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const pct = Math.min(totalHours / 132, 1);
  const stroke = totalHours > 138 ? '#f43f5e' : hoursOk ? '#10b981' : '#3b82f6';

  return (
    <div className="relative h-[92px] w-[92px] shrink-0 sm:h-[104px] sm:w-[104px]" role="img" aria-label={`${totalHours} Stunden von mindestens 132`}>
      <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#e2e8f0" strokeWidth="9" />
        <circle
          cx="48" cy="48" r={r} fill="none"
          stroke={stroke} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[26px] font-black leading-none tabular-nums text-slate-900 sm:text-3xl">{totalHours}</span>
        <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Std.</span>
      </div>
    </div>
  );
}

function StatusChip({ ok, okLabel, badLabel }: { ok: boolean; okLabel: string; badLabel: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
      }`}
    >
      {ok && <CheckIcon className="h-2.5 w-2.5" />}
      {ok ? okLabel : badLabel}
    </span>
  );
}

export default function PlanView({ plan, onAddSuggestion }: Props) {
  const groups = GROUP_ORDER.map((g) => ({
    g,
    courses: plan.courses.filter((c) => afGroup(c.id) === g),
  })).filter((x) => x.courses.length);

  const allGood = plan.hoursOk && plan.coursesOk && !plan.openRequirements.length && !plan.violations.length;
  const hoursMissing = Math.max(0, 132 - plan.totalHours);
  const hoursOver = Math.max(0, plan.totalHours - 138);
  const coursesMissing = Math.max(0, 32 - plan.totalCourses);
  const barPct = Math.min((plan.totalHours / 138) * 100, 100);
  const barColor = plan.totalHours > 138 ? 'bg-rose-500' : plan.hoursOk ? 'bg-emerald-500' : 'bg-blue-600';

  return (
    <div className="min-w-0 max-w-full space-y-5 sm:space-y-6">
      {/* ---------- Zusammenfassung ---------- */}
      <section
        aria-label="Zusammenfassung"
        className={`min-w-0 rounded-3xl border bg-white p-4 shadow-sm sm:p-5 ${
          allGood ? 'border-emerald-200' : 'border-slate-200'
        }`}
      >
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <HoursRing totalHours={plan.totalHours} hoursOk={plan.hoursOk} />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h3 className="text-base font-black text-slate-900 sm:text-lg">Dein Stundenplan</h3>
              {plan.rowId && (
                <span className="max-w-full break-words rounded-full bg-blue-700 px-3 py-1 text-xs font-black text-white sm:text-sm">
                  Emmy-Zeile {plan.rowId}
                </span>
              )}
            </div>
            <div className="space-y-1.5 text-sm leading-snug">
              <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-slate-800">
                  <span className="tabular-nums">{plan.totalCourses}</span> Kurse
                  <span className="font-semibold text-slate-400"> · mind. 32</span>
                </span>
                <StatusChip ok={plan.coursesOk} okLabel="Erfüllt" badLabel={`fehlen ${coursesMissing}`} />
              </p>
              <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-slate-800">
                  <span className="tabular-nums">{plan.totalHours}</span> Std.
                  <span className="font-semibold text-slate-400"> · Ziel 132–138</span>
                </span>
                <StatusChip
                  ok={plan.hoursOk}
                  okLabel="Im Zielbereich"
                  badLabel={hoursOver > 0 ? `${hoursOver} zu viel` : `fehlen ${hoursMissing}`}
                />
              </p>
            </div>
          </div>
        </div>

        {/* Balken mit Zielbereich 132–138 */}
        <div className="mt-4">
          <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100">
            <span className="absolute inset-y-0 right-0 bg-emerald-200" style={{ left: `${(132 / 138) * 100}%` }} aria-hidden />
            <span
              className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ${barColor}`}
              style={{ width: `${barPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between text-[11px] font-semibold tabular-nums text-slate-400">
            <span>0</span>
            <span className="text-slate-500">Zielbereich 132–138 Std.</span>
            <span>138</span>
          </div>
        </div>

        {/* Hinweise / alles erfüllt */}
        {plan.violations.length > 0 ? (
          <ul className="mt-4 min-w-0 space-y-2 rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-100 sm:p-4">
            {plan.violations.map((v, i) => (
              <li key={i} className="flex min-w-0 items-start gap-2.5 text-sm leading-snug text-slate-800">
                <span aria-hidden className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                  <WarningIcon />
                </span>
                <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                  {v.message}
                  {v.detail ? <span className="text-slate-500"> {v.detail}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : allGood ? (
          <p className="mt-4 flex min-w-0 items-center gap-2.5 rounded-2xl bg-emerald-50 p-3.5 text-sm font-semibold leading-snug text-emerald-800 ring-1 ring-emerald-100 sm:p-4">
            <span aria-hidden className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
              <CheckIcon className="h-3 w-3" />
            </span>
            <span className="min-w-0 flex-1 break-words">Alles erfüllt – dein Plan ist vollständig.</span>
          </p>
        ) : null}
      </section>

      {/* ---------- Kursübersicht ---------- */}
      <section aria-label="Kursübersicht" className="min-w-0">
        <h3 className="mb-2.5 px-1 text-sm font-black tracking-tight text-slate-900 sm:text-base">Alle Kurse im Überblick</h3>
        <div className="min-w-0 max-w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-0 table-auto text-[13px] sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th scope="col" className="min-w-0 px-3 py-3 font-bold sm:px-4">Fach</th>
                <th scope="col" className="hidden px-2 py-3 font-bold sm:table-cell">Art</th>
                {SEMESTERS.map((s) => (
                  <th key={s} scope="col" className="w-9 px-0.5 py-3 text-center font-bold sm:w-11 sm:px-2">{s}</th>
                ))}
                <th scope="col" className="w-11 px-3 py-3 text-right font-bold sm:w-14 sm:px-4">Std.</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(({ g, courses }) => (
                <Fragment key={g}>
                  <tr className="bg-slate-50/80">
                    <td colSpan={7} className="px-3 py-2 sm:px-4">
                      <span className="flex min-w-0 items-center gap-2">
                        <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${AF_DOT[g] ?? 'bg-slate-400'}`} />
                        <span className="min-w-0 flex-1 break-words text-[11px] font-black uppercase tracking-wider text-slate-500">{g}</span>
                        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-400">
                          {courses.length} {courses.length === 1 ? 'Kurs' : 'Kurse'}
                        </span>
                      </span>
                    </td>
                  </tr>
                  {courses.map((c, idx) => (
                    <tr key={g + c.id} className={`border-t border-slate-100 ${idx % 2 === 1 ? 'bg-slate-50/50' : ''}`} title={c.reason}>
                      <td className="min-w-0 px-3 py-2.5 align-middle font-semibold leading-snug text-slate-800 sm:px-4">
                        <span className="block min-w-0 [overflow-wrap:anywhere]">{c.name}</span>
                        <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200/70 sm:hidden">
                          {KIND_LABEL[c.kind]}
                        </span>
                      </td>
                      <td className="hidden px-2 py-2.5 align-middle sm:table-cell">
                        <span className="inline-flex whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70">
                          {KIND_LABEL[c.kind]}
                        </span>
                      </td>
                      {SEMESTERS.map((s) => (
                        <td key={s} className="px-0.5 py-2.5 text-center align-middle sm:px-2">
                          {c.semesters.includes(s) ? (
                            <span
                              aria-label={`in ${s}`}
                              role="img"
                              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm sm:h-6 sm:w-6"
                            >
                              <CheckIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            </span>
                          ) : (
                            <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-slate-200" />
                          )}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-3 py-2.5 text-right align-middle font-bold tabular-nums text-slate-800 sm:px-4">
                        {c.hoursPerWeek * c.semesters.length}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
              {plan.courses.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-sm text-slate-400">
                    Noch keine Kurse gewählt.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- Semesterkarten ---------- */}
      <section aria-label="Plan nach Halbjahr" className="min-w-0">
        <h3 className="mb-2.5 px-1 text-sm font-black tracking-tight text-slate-900 sm:text-base">Nach Halbjahr</h3>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SEMESTERS.map((s) => {
            const cs = semesterCourses(plan, s);
            return (
              <div key={s} className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="min-w-0 break-words leading-tight">
                    <span className="block text-base font-black text-slate-900">{s}</span>
                    <span className="block text-[11px] font-semibold text-slate-400">{SEM_LABEL[s]}</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold tabular-nums text-blue-700 ring-1 ring-blue-100">
                    {cs.length} {cs.length === 1 ? 'Kurs' : 'Kurse'}
                  </span>
                </div>
                <ul className="min-w-0 space-y-1.5">
                  {cs.map((c) => (
                    <li key={s + c.id} className="flex min-w-0 items-start gap-2 text-[13px] leading-snug text-slate-700">
                      <span aria-hidden className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dotClass(c)}`} />
                      <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{c.name}</span>
                    </li>
                  ))}
                  {!cs.length && <li className="text-[13px] text-slate-300">Keine Kurse</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- Vorschläge ---------- */}
      {plan.suggestions.length > 0 && (
        <section
          aria-label="Vorschläge zum Hinzufügen"
          className="min-w-0 rounded-3xl border border-blue-200 bg-blue-50 p-4 shadow-sm sm:p-5"
        >
          <h4 className="min-w-0 break-words text-sm font-black leading-snug text-blue-950 sm:text-base">
            {plan.deficitHours > 0
              ? <>Noch <span className="tabular-nums">{plan.deficitHours}</span> Std. bis zu den Mindest-132 Stunden</>
              : 'Vorschläge für deinen Plan'}
          </h4>
          <p className="mb-3.5 mt-1 text-xs leading-relaxed text-blue-800 sm:text-sm">
            Diese Kurse würden dich auf die Zielmarke bringen. Tippe auf einen Kurs, um ihn hinzuzufügen.
          </p>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
            {plan.suggestions.map((s, i) => {
              const hours = s.semesters * (s.subject === 'sp' ? 2 : 3);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onAddSuggestion(s)}
                  className="flex min-h-[48px] min-w-0 items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm ring-1 ring-blue-100 transition hover:ring-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 active:scale-[0.98]"
                >
                  <span aria-hidden className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white">
                    <PlusIcon />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block break-words text-sm font-bold text-slate-900 [overflow-wrap:anywhere]">
                      {subjectName(s.subject)}
                    </span>
                    <span className="block text-xs tabular-nums text-slate-500">
                      {s.semesters} Halbjahre · +{hours} Std.
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------- Drucken ---------- */}
      <button
        type="button"
        onClick={() => window.print()}
        className="no-print flex min-h-[52px] w-full max-w-full items-center justify-center gap-2.5 break-words rounded-2xl bg-slate-900 px-5 py-3.5 text-base font-bold leading-snug text-white shadow-md transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 [overflow-wrap:anywhere] active:scale-[0.98]"
      >
        <PrinterIcon />
        Plan drucken / als PDF speichern
      </button>
    </div>
  );
}
