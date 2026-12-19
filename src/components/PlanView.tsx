import { useState } from 'react';
import { SUBJECTS, subjectName } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';
import type { PlanResult, ExtraCourse, Semester } from '../domain/types';
import { semesterCourses } from '../domain/plan';

interface Props {
  plan: PlanResult;
  onAddSuggestion: (ex: ExtraCourse) => void;
  onExportPdf?: () => void | Promise<void>;
}

const KIND_LABEL: Record<string, string> = {
  LK: 'LK', PF3: '3. PF', PF4: '4. PF', PK_REF: '5. PK', PK_BEZ: 'Bez.',
  PFLICHT: 'Pflicht', ZUSATZ: 'Zusatz', EK: 'EK',
};

const AF_DOT: Record<string, string> = {
  'AF I': 'bg-violet-500',
  'AF II': 'bg-amber-500',
  'AF III': 'bg-emerald-500',
  'Weitere Fächer': 'bg-rose-500',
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

export default function PlanView({ plan, onAddSuggestion, onExportPdf }: Props) {
  const [exporting, setExporting] = useState(false);
  const handleExportClick = async () => {
    if (!onExportPdf) { window.print(); return; }
    if (exporting) return;
    setExporting(true);
    try {
      // Spinner erst malen lassen, bevor die rechenintensive PDF-Erstellung startet
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      await onExportPdf();
    } catch { /* Fehler wird in App gemeldet */ } finally { setExporting(false); }
  };
  const groups = GROUP_ORDER.map((g) => ({
    g,
    courses: plan.courses.filter((c) => afGroup(c.id) === g),
  })).filter((x) => x.courses.length);

  const pct = Math.max(0, Math.min(100, (plan.totalHours / 132) * 100));
  const semLabel: Record<Semester, string> = { Q1: 'Q1 · 11.1', Q2: 'Q2 · 11.2', Q3: 'Q3 · 12.1', Q4: 'Q4 · 12.2' };

  return (
    <div className="min-w-0 space-y-4">
      {/* Summary */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <span className="text-4xl font-black tracking-tight text-slate-950 tabular-nums">{plan.totalHours}<span className="ml-1 text-base font-bold text-slate-500">Std.</span></span>
          <span className="text-base font-bold text-slate-600 tabular-nums">{plan.totalCourses} Kurse</span>
          {plan.rowId && <span className="rounded-full bg-blue-700 px-3 py-1 text-sm font-black text-white">Zeile {plan.rowId}</span>}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.min(132, plan.totalHours)} aria-valuemin={0} aria-valuemax={132} aria-label="Stunden">
          <div className={`h-full rounded-full transition-all ${plan.hoursOk ? 'bg-emerald-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-500">
          Ziel: 132–138 Std. und mind. 32 Kurse.
          {plan.hoursOk ? ' Stunden sind im Zielbereich.' : ` Es fehlen ${plan.deficitHours} Stunden.`}
          {plan.totalCourses < 32 ? ` Es fehlen ${32 - plan.totalCourses} Kurse.` : ''}
        </p>
      {plan.alternativeRows.length > 0 && (
        <p className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600">
          Deine Wahl passt auch zu Zeile {plan.alternativeRows.join(', ')}. Die Pflichtkurse können je nach Zeile abweichen – kläre die Zeile bitte im Beratungsgespräch.
        </p>
      )}

        {plan.violations.length > 0 && (
          <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
            {plan.violations.map((v, i) => (
              <li key={i} className="flex gap-2 text-sm leading-snug text-amber-900">
                <span aria-hidden className="mt-0.5 font-black text-amber-500">!</span>
                <span className="min-w-0 flex-1 break-words">{v.message}{v.detail ? ` ${v.detail}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Kursliste */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        {groups.map(({ g, courses }) => (
          <div key={g}>
            <header className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-2.5">
              <span className={`h-2 w-2 rounded-full ${AF_DOT[g]}`} aria-hidden="true" />
              <h3 className="text-sm font-black text-slate-900">{g}</h3>
              <span className="ml-auto text-xs font-bold text-slate-500">{courses.length}</span>
            </header>
            <ul className="divide-y divide-slate-100">
              {courses.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3" title={c.reason}>
                  <div className="min-w-0 flex-1">
                    <span className="text-[15px] font-semibold leading-tight text-slate-900 [overflow-wrap:anywhere]">{c.name}</span>
                    <span className="ml-2 text-xs font-bold text-slate-500">{KIND_LABEL[c.kind]}</span>
                    <div className="mt-1.5 flex gap-1" aria-label={`Belegt in: ${c.semesters.join(', ')}`}>
                      {SEMS.map((s) => (
                        <span key={s} className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${c.semesters.includes(s) ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-300'}`}>{s}</span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-black tabular-nums text-slate-900">{c.hoursPerWeek * c.semesters.length}<span className="ml-0.5 text-[10px] font-bold uppercase text-slate-500">Std.</span></span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {plan.courses.length === 0 && (
          <p className="px-5 py-10 text-center text-sm font-medium text-slate-500">
            Noch keine Kurse gewählt – fang oben mit den Leistungskursen an.
          </p>
        )}
      </section>

      {/* Halbjahre */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {SEMS.map((s) => {
          const cs = semesterCourses(plan, s);
          return (
            <div key={s} className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4">
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <span className="text-sm font-black text-slate-900">{semLabel[s]}</span>
                <span className="text-xs font-bold text-slate-500 tabular-nums">{cs.length}</span>
              </div>
              <ul className="space-y-1.5">
                {cs.map((c) => (
                  <li key={s + c.id} className="flex min-w-0 items-center gap-1.5 text-[13px] leading-tight text-slate-700">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${AF_DOT[afGroup(c.id)]}`} aria-hidden="true" />
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">{c.name}</span>
                  </li>
                ))}
                {!cs.length && <li className="text-[13px] text-slate-300">—</li>}
              </ul>
            </div>
          );
        })}
      </div>

      {plan.suggestions.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5">
          <h4 className="text-base font-black text-slate-900">Bis zu den Mindest-132 Stunden fehlen {plan.deficitHours}.</h4>
          <p className="mb-3 mt-1 text-sm text-slate-500">Diese Kurse bringen dich auf die Zielmarke:</p>
          <div className="flex flex-wrap gap-2">
            {plan.suggestions.map((sc, i) => (
              <button
                key={i} type="button" onClick={() => onAddSuggestion(sc)}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full bg-blue-700 px-4 py-2 text-sm font-bold text-white transition-transform active:scale-95"
              >
                + {subjectName(sc.subject)} · {sc.semesters} Halbjahre (+{sc.semesters * (sc.subject === 'sp' ? 2 : 3)} Std.)
              </button>
            ))}
          </div>
        </section>
      )}

      <button
        type="button" disabled={exporting} onClick={handleExportClick} aria-busy={exporting}
        className="no-print inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-6 text-base font-bold text-white transition-transform active:scale-[0.98] sm:w-auto"
      >
        {exporting ? (
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5 animate-spin" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" /><path d="M22 12a10 10 0 0 0-10-10v3a7 7 0 0 1 7 7h3z" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v7H6z" /></svg>
        )}
        {exporting ? 'PDF wird erstellt …' : onExportPdf ? 'Ausgefüllten Übersichtsplan als PDF herunterladen' : 'Übersichtsplan drucken'}
      </button>
      <p className="no-print text-xs leading-relaxed text-slate-500">
        Das Original-Formular der Senatsverwaltung, exakt mit deiner Wahl ausgefüllt. Name und Fremdsprachen trägst du danach selbst in der PDF ein.
      </p>
    </div>
  );
}
