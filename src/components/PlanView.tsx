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
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 ${plan.hoursOk && plan.coursesOk && !plan.openRequirements.length ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-2xl font-black text-slate-900">{plan.totalHours} <span className="text-sm font-bold text-slate-500">Std. (132–138)</span></span>
          <span className="text-lg font-bold text-slate-700">{plan.totalCourses} Kurse <span className="text-sm font-semibold text-slate-500">(mind. 32)</span></span>
          {plan.rowId && <span className="rounded-full bg-blue-700 px-3 py-1 text-sm font-black text-white">Emmy-Zeile {plan.rowId}</span>}
        </div>
        {plan.violations.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {plan.violations.map((v, i) => (
              <li key={i} className="flex gap-2 text-sm leading-snug text-slate-800">
                <span aria-hidden className="mt-0.5 font-black text-amber-600">!</span>
                <span>{v.message}{v.detail ? ` ${v.detail}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2.5 font-bold">Fach</th>
              <th className="px-2 py-2.5 font-bold">Art</th>
              {(['Q1', 'Q2', 'Q3', 'Q4'] as Semester[]).map((s) => (
                <th key={s} className="px-2 py-2.5 text-center font-bold">{s}</th>
              ))}
              <th className="px-3 py-2.5 text-right font-bold">Std.</th>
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
                    <td className="px-3 py-2 font-semibold text-slate-800">{c.name}</td>
                    <td className="px-2 py-2">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">{KIND_LABEL[c.kind]}</span>
                    </td>
                    {(['Q1', 'Q2', 'Q3', 'Q4'] as Semester[]).map((s) => (
                      <td key={s} className="px-2 py-2 text-center">
                        {c.semesters.includes(s) ? <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-blue-600 text-[11px] font-black text-white">×</span> : <span className="text-slate-200">·</span>}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-bold text-slate-800">{c.hoursPerWeek * c.semesters.length}</td>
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(['Q1', 'Q2', 'Q3', 'Q4'] as Semester[]).map((s) => {
          const cs = semesterCourses(plan, s);
          return (
            <div key={s} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-black text-slate-900">{semLabel[s]}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{cs.length} Kurse</span>
              </div>
              <ul className="space-y-1">
                {cs.map((c) => (
                  <li key={s + c.id} className="flex items-center gap-1.5 text-[13px] leading-tight text-slate-700">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                    {c.name}
                  </li>
                ))}
                {!cs.length && <li className="text-[13px] italic text-slate-300">—</li>}
              </ul>
            </div>
          );
        })}
      </div>

      {plan.suggestions.length > 0 && (
        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
          <h4 className="mb-1 text-sm font-black text-blue-900">Bis zu den Mindest-132 Stunden fehlen {plan.deficitHours}.</h4>
          <p className="mb-3 text-xs leading-relaxed text-blue-800">Diese Kurse würden dich auf die Zielmarke bringen (Antippen zum Hinzufügen):</p>
          <div className="flex flex-wrap gap-2">
            {plan.suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onAddSuggestion(s)}
                className="min-h-[44px] rounded-full bg-blue-700 px-4 py-2 text-sm font-bold text-white shadow-sm transition-transform active:scale-95"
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
        className="no-print min-h-[48px] w-full rounded-2xl bg-slate-900 px-5 py-3 text-base font-bold text-white shadow-md transition-transform active:scale-[0.98] sm:w-auto"
      >
        Plan drucken / als PDF speichern
      </button>
    </div>
  );
}
