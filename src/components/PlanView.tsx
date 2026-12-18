import { Fragment } from 'react';
import { SUBJECTS, subjectName } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';
import type { PlanResult, ExtraCourse, Semester } from '../domain/types';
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

function afGroup(id: string): string {
  if (id in SUBJECTS) {
    const af = SUBJECTS[id as SubjectId].af;
    return af ? `AF ${af}` : 'Weitere Fächer';
  }
  return 'Weitere Fächer';
}

const GROUP_ORDER = ['AF I', 'AF II', 'AF III', 'Weitere Fächer'];

export default function PlanView({ plan, onAddSuggestion }: Props) {
  const groups = GROUP_ORDER.map((g) => ({
    g,
    courses: plan.courses.filter((c) => afGroup(c.id) === g),
  })).filter((x) => x.courses.length);

  const semLabel: Record<Semester, string> = { Q1: 'Q1 · 11.1', Q2: 'Q2 · 11.2', Q3: 'Q3 · 12.1', Q4: 'Q4 · 12.2' };

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <div className={`min-w-0 rounded-2xl border p-4 ${plan.hoursOk && plan.coursesOk && !plan.openRequirements.length ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-2xl font-black text-slate-900">{plan.totalHours} <span className="text-sm font-bold text-slate-500">Std. (132–138)</span></span>
          <span className="text-lg font-bold text-slate-700">{plan.totalCourses} Kurse <span className="text-sm font-semibold text-slate-500">(mind. 32)</span></span>
          {plan.rowId && <span className="max-w-full break-words rounded-full bg-blue-700 px-3 py-1 text-sm font-black text-white">Emmy-Zeile {plan.rowId}</span>}
        </div>
        {plan.violations.length > 0 && (
          <ul className="mt-3 min-w-0 space-y-1.5">
            {plan.violations.map((v, i) => (
              <li key={i} className="flex min-w-0 gap-2 text-sm leading-snug text-slate-800">
                <span aria-hidden className="mt-0.5 shrink-0 font-black text-amber-600">!</span>
                <span className="min-w-0 flex-1 break-words">{v.message}{v.detail ? ` ${v.detail}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-0 table-auto text-[13px] sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <th className="min-w-0 px-2 py-2.5 font-bold sm:px-3">Fach</th>
              <th className="hidden px-2 py-2.5 font-bold sm:table-cell">Art</th>
              {(['Q1', 'Q2', 'Q3', 'Q4'] as Semester[]).map((s) => (
                <th key={s} className="px-1 py-2.5 text-center font-bold sm:px-2">{s}</th>
              ))}
              <th className="px-2 py-2.5 text-right font-bold sm:px-3">Std.</th>
            </tr>
          </thead>
          <tbody>
            {groups.map(({ g, courses }) => (
              <Fragment key={g}>
                <tr className="bg-slate-50/70">
                  <td colSpan={8} className="px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500">{g}</td>
                </tr>
                {courses.map((c) => (
                  <tr key={g + c.id} className="border-t border-slate-100" title={c.reason}>
                    <td className="min-w-0 px-2 py-2 font-semibold text-slate-800 [overflow-wrap:anywhere] sm:px-3">
                      {c.name}
                      <span className="block text-[11px] font-normal text-slate-400 sm:hidden">{KIND_LABEL[c.kind]}</span>
                    </td>
                    <td className="hidden px-2 py-2 sm:table-cell">
                      <span className="whitespace-nowrap rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">{KIND_LABEL[c.kind]}</span>
                    </td>
                    {(['Q1', 'Q2', 'Q3', 'Q4'] as Semester[]).map((s) => (
                      <td key={s} className="px-1 py-2 text-center sm:px-2">
                        {c.semesters.includes(s) ? <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-blue-600 text-[10px] font-black text-white sm:h-5 sm:w-5 sm:rounded-md sm:text-[11px]">×</span> : <span className="text-slate-200">·</span>}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-2 py-2 text-right font-bold text-slate-800 sm:px-3">{c.hoursPerWeek * c.semesters.length}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
            {plan.courses.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-400">Noch keine Kurse gewählt.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(['Q1', 'Q2', 'Q3', 'Q4'] as Semester[]).map((s) => {
          const cs = semesterCourses(plan, s);
          return (
            <div key={s} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="min-w-0 break-words text-sm font-black text-slate-900">{semLabel[s]}</span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{cs.length} Kurse</span>
              </div>
              <ul className="min-w-0 space-y-1">
                {cs.map((c) => (
                  <li key={s + c.id} className="flex min-w-0 items-center gap-1.5 text-[13px] leading-tight text-slate-700">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                    <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{c.name}</span>
                  </li>
                ))}
                {!cs.length && <li className="text-[13px] italic text-slate-300">—</li>}
              </ul>
            </div>
          );
        })}
      </div>

      {plan.suggestions.length > 0 && (
        <div className="min-w-0 rounded-2xl border border-blue-100 bg-blue-50 p-4">
          <h4 className="mb-1 text-sm font-black text-blue-900">Bis zu den Mindest-132 Stunden fehlen {plan.deficitHours}.</h4>
          <p className="mb-3 text-xs leading-relaxed text-blue-800">Diese Kurse würden dich auf die Zielmarke bringen (Antippen zum Hinzufügen):</p>
          <div className="flex flex-wrap gap-2">
            {plan.suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onAddSuggestion(s)}
                className="min-h-[44px] max-w-full break-words rounded-full bg-blue-700 px-4 py-2 text-left text-sm font-bold leading-snug text-white shadow-sm transition-transform [overflow-wrap:anywhere] active:scale-95"
              >
                + {subjectName(s.subject)} ({s.semesters} Halbjahre, +{s.semesters * (s.subject === 'sp' ? 2 : 3)} Std.)
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => window.print()}
        className="no-print min-h-[48px] w-full max-w-full break-words whitespace-normal rounded-2xl bg-slate-900 px-5 py-3 text-base font-bold leading-snug text-white shadow-md transition-transform [overflow-wrap:anywhere] active:scale-[0.98] sm:w-auto"
      >
        Plan drucken / als PDF speichern
      </button>
    </div>
  );
}
