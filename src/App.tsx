import { useEffect, useMemo, useRef, useState } from 'react';
import PlanView from './components/PlanView';
import SubjectGrid from './components/SubjectGrid';
import { PrimaryButton, SecondaryButton } from './components/ui';
import { OfficialPlan } from './components/OfficialPlan';
import { SUBJECTS, AF_SUBJECTS, subjectName } from './domain/subjects';
import type { SubjectId, CourseId } from './domain/subjects';
import { validateSelection, matchingRows, possibleSubjects, pfSubjects, nearestForPartial, allowedText, SLOT_LABELS } from './domain/validate';
import { buildPlan } from './domain/plan';
import { EMPTY_SELECTION, EMPTY_EXTRAS } from './domain/types';
import type { SelectionState, PlanExtras, ExtraCourse, PkForm } from './domain/types';

const STORAGE_KEY = 'kurswahlomat-v2';
type MobileTab = 'wahl' | 'plan';
type SelectSlot = 'lk1' | 'lk2' | 'pf3' | 'pf4' | 'pkRef' | 'pkBez';
type StepId = 'lk' | 'pf3' | 'pf4' | 'pkForm' | 'pkRef' | 'pkBez' | 'pflicht' | 'extras' | 'plan';

const SLOT_TITLES: Record<SelectSlot, string> = {
  lk1: '1. Leistungskurs', lk2: '2. Leistungskurs',
  pf3: '3. Prüfungsfach', pf4: '4. Prüfungsfach',
  pkRef: 'Referenzfach der 5. PK', pkBez: 'Bezugsfach der 5. PK',
};

function loadState(): { selection: SelectionState; extras: PlanExtras } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        selection: { ...EMPTY_SELECTION, ...parsed.selection },
        extras: { ...EMPTY_EXTRAS, ...parsed.extras },
      };
    }
  } catch { /* ignorieren */ }
  return { selection: EMPTY_SELECTION, extras: EMPTY_EXTRAS };
}

interface BlockedInfo {
  slot: SelectSlot;
  subject: SubjectId;
  blockers: { slot: SelectSlot; label: string; value: SubjectId }[];
  explanation: string;
  nearestId: string | null;
}

const AF_DOT: Record<string, string> = { I: 'bg-violet-500', II: 'bg-amber-500', III: 'bg-emerald-500', 'Weitere Fächer': 'bg-rose-500' };

export default function App() {
  const [initial] = useState(loadState);
  const [selection, setSelection] = useState<SelectionState>(initial.selection);
  const [extras, setExtras] = useState<PlanExtras>(initial.extras);
  const [tab, setTab] = useState<MobileTab>('wahl');
  const [step, setStep] = useState<StepId>(() => {
    const s = initial.selection;
    if (!s.lk1 || !s.lk2) return 'lk';
    if (!s.pf3) return 'pf3';
    if (!s.pf4) return 'pf4';
    if (!s.pkForm) return 'pkForm';
    if (!s.pkRef) return 'pkRef';
    if (!s.pkBez) return 'pkBez';
    return 'pflicht';
  });
  const [blocked, setBlocked] = useState<BlockedInfo | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Dialog: anfänglich fokussieren, Escape schließt, Fokus danach zurückgeben
  useEffect(() => {
    if (!blocked) return;
    const prev = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setBlocked(null); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [blocked]);
  const topRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ selection, extras })); } catch { /* ignorieren */ }
  }, [selection, extras]);

  // Fokus auf die neue Frage-Überschrift (Auto-Advance entzieht sonst den Fokus)
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const validation = useMemo(() => validateSelection(selection), [selection]);
  const plan = useMemo(() => buildPlan(selection, extras), [selection, extras]);

  const goto = (s: StepId) => {
    setStep(s);
    // Jede neue Frage startet ganz oben (zuverlässiger als scrollIntoView
    // unter dem sticky Header), auch wenn man weit unten war.
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'auto' }));
  };

  // ---------- Blockade-Prüfung ----------
  const analyzeBlocked = (slot: SelectSlot, id: SubjectId): BlockedInfo | null => {
    const hypo: SelectionState = { ...selection, [slot]: id };
    // Schon woanders gewählt?
    if (slot !== 'pkBez' && slot !== 'pkRef') {
      const conflictSlot = (['lk1', 'lk2', 'pf3', 'pf4'] as SelectSlot[]).find(
        (k) => k !== slot && selection[k] === id,
      );
      if (conflictSlot) {
        return {
          slot, subject: id,
          blockers: [{ slot: conflictSlot, label: SLOT_TITLES[conflictSlot], value: id }],
          explanation: `${SUBJECTS[id].name} ist bereits dein ${SLOT_TITLES[conflictSlot]}. Ein Fach darf nur einmal Prüfungsfach sein (zwei verschiedene Naturwissenschaften sind möglich, dasselbe Fach nicht zweimal).`,
          nearestId: null,
        };
      }
    }
    if (slot === 'pkBez' && selection.pkRef === id) {
      return {
        slot, subject: id,
        blockers: [{ slot: 'pkRef', label: SLOT_TITLES.pkRef, value: id }],
        explanation: 'Bezugsfach und Referenzfach müssen verschieden sein – die 5. Prüfungskomponente ist fachübergreifend.',
        nearestId: null,
      };
    }
    if (slot === 'pkRef' && selection.pkBez === id) {
      return {
        slot, subject: id,
        blockers: [{ slot: 'pkBez', label: SLOT_TITLES.pkBez, value: id }],
        explanation: 'Referenzfach und Bezugsfach müssen verschieden sein – die 5. Prüfungskomponente ist fachübergreifend.',
        nearestId: null,
      };
    }
    // Passt zu keiner Emmy-Zeile?
    const rows = matchingRows(hypo);
    if (rows.length > 0) return null;
    // Prüfe PK-Form-Regeln gesondert (PP-Referenz = Prüfungsfach)
    const blockers: BlockedInfo['blockers'] = [];
    (['lk1', 'lk2', 'pf3', 'pf4', 'pkRef'] as SelectSlot[]).forEach((k) => {
      if (k === slot) return;
      const candidate: SelectionState = { ...hypo };
      (candidate as unknown as Record<string, unknown>)[k] = '';
      if (matchingRows(candidate).length > 0) {
        blockers.push({ slot: k, label: SLOT_TITLES[k], value: selection[k] as SubjectId });
      }
    });
    const nearest = nearestForPartial(hypo, 1)[0];
    const nearText = nearest
      ? ` Am nächsten ist Zeile ${nearest.row.id}: ${nearest.mismatches.map((m) => `${m.label} müsste aus {${allowedText(m.allowed)}} sein (gewählt: ${m.actual})`).join('; ')}.`
      : '';
    const blockerText = blockers.length
      ? ` Blockierend ist aktuell: ${blockers.map((b) => `${b.label} = ${SUBJECTS[b.value].name}`).join(', ')}.`
      : '';
    return {
      slot, subject: id, blockers,
      explanation: `Mit deiner bisherigen Wahl ist ${SUBJECTS[id].name} als ${SLOT_TITLES[slot]} in keiner Emmy-Zeile erlaubt.${blockerText}${nearText}`,
      nearestId: nearest?.row.id ?? null,
    };
  };

  const handleSelect = (slot: SelectSlot, id: SubjectId, nextStep?: StepId) => {
    const blockedInfo = analyzeBlocked(slot, id);
    if (blockedInfo) {
      setBlocked(blockedInfo);
      return;
    }
    applySelect(slot, id);
    if (nextStep) window.setTimeout(() => goto(nextStep), 350);
  };

  const applySelect = (slot: SelectSlot, id: SubjectId) => {
    setSelection((prev) => {
      const next = { ...prev };
      if (slot !== 'pkBez' && slot !== 'pkRef') {
        (['lk1', 'lk2', 'pf3', 'pf4'] as SelectSlot[]).forEach((k) => {
          if (k !== slot && next[k] === id) next[k] = '';
        });
      }
      if (slot === 'pkRef' && next.pkBez === id) next.pkBez = '';
      if (slot === 'pkBez' && next.pkRef === id) next.pkRef = '';
      next[slot] = id;
      return next;
    });
  };

  const applyFix = (fix: { clearSlot?: SelectSlot; changeSlot?: SelectSlot; changeTo?: SubjectId }) => {
    if (!blocked) return;
    setSelection((prev) => {
      const next = { ...prev };
      if (fix.clearSlot) (next as unknown as Record<string, unknown>)[fix.clearSlot] = '';
      if (fix.changeSlot && fix.changeTo) (next as unknown as Record<string, unknown>)[fix.changeSlot] = fix.changeTo;
      (next as unknown as Record<string, unknown>)[blocked.slot] = blocked.subject;
      if (blocked.slot === 'pkBez' && next.pkRef === blocked.subject) next.pkRef = '';
      if (blocked.slot === 'pkRef' && next.pkBez === blocked.subject) next.pkBez = '';
      return next;
    });
    setBlocked(null);
  };

  const resetAll = () => {
    if (window.confirm('Gesamte Kurswahl wirklich zurücksetzen?')) {
      setSelection(EMPTY_SELECTION);
      setExtras(EMPTY_EXTRAS);
      setStep('lk');
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignorieren */ }
    }
  };

  // ---------- Schritt-Definitionen ----------
  const steps: { id: StepId; label: string; done: boolean }[] = [
    { id: 'lk', label: 'Leistungskurse', done: Boolean(selection.lk1 && selection.lk2) },
    { id: 'pf3', label: '3. Prüfungsfach', done: Boolean(selection.pf3) },
    { id: 'pf4', label: '4. Prüfungsfach', done: Boolean(selection.pf4) },
    { id: 'pkForm', label: 'Form der 5. PK', done: Boolean(selection.pkForm) },
    { id: 'pkRef', label: 'Referenzfach', done: Boolean(selection.pkRef) },
    { id: 'pkBez', label: 'Bezugsfach', done: Boolean(selection.pkBez) },
    { id: 'pflicht', label: 'Pflichtkurse', done: plan.rowId !== null && plan.openRequirements.length === 0 },
    { id: 'extras', label: 'Zusatzkurse', done: extras.extras.length > 0 },
    { id: 'plan', label: 'Dein Plan', done: validation.isValid },
  ];
  const stepIndex = Math.max(0, steps.findIndex((s) => s.id === step));
  const nextStep = steps[stepIndex + 1]?.id;
  const prevStep = steps[stepIndex - 1]?.id;
  const canContinue = (() => {
    switch (step) {
      case 'lk': return Boolean(selection.lk1 && selection.lk2);
      case 'pf3': return Boolean(selection.pf3);
      case 'pf4': return Boolean(selection.pf4);
      case 'pkForm': return Boolean(selection.pkForm);
      case 'pkRef': return Boolean(selection.pkRef);
      case 'pkBez': return Boolean(selection.pkBez);
      case 'pflicht': return plan.openRequirements.length === 0;
      default: return true;
    }
  })();

  const possibleFor = (slot: string) => {
    const s = possibleSubjects(selection, slot);
    return s.size ? s : undefined;
  };

  const SubjectQuestion = ({ slot, next }: { slot: SelectSlot; next?: StepId }) => (
    <div className="space-y-4">
      <SubjectGrid
        selected={selection[slot]}
        onSelect={(id) => handleSelect(slot, id, next)}
        possible={possibleFor(slot)}
        compact
      />
      <p className="text-xs leading-relaxed text-slate-500">
        Gestrichelt markierte Fächer passen (noch) nicht zu deiner bisherigen Wahl. Tippe sie trotzdem an – ich erkläre dir, warum, und biete eine Lösung an.
      </p>
    </div>
  );

  const toggleExtra = (subject: CourseId) => {
    setExtras((prev) => {
      const exists = prev.extras.some((e) => e.subject === subject);
      if (exists) return { ...prev, extras: prev.extras.filter((e) => e.subject !== subject) };
      const sem: 2 | 4 = plan.totalHours + 12 <= 138 ? 4 : 2;
      return { ...prev, extras: [...prev.extras, { subject, semesters: sem, start: 'Q1' }] };
    });
  };
  const setExtraSemesters = (subject: CourseId, semesters: 2 | 4) => {
    setExtras((prev) => ({ ...prev, extras: prev.extras.map((e) => (e.subject === subject ? { ...e, semesters } : e)) }));
  };
  const addSuggestion = (ex: ExtraCourse) => {
    setExtras((prev) => (prev.extras.some((e) => e.subject === ex.subject) ? prev : { ...prev, extras: [...prev.extras, ex] }));
  };

  const extraCandidatesAll: CourseId[] = [
    ...(['in', 'fr', 'la', 'es', 'geo', 'phi', 'pw', 'ge', 'bi', 'ph', 'ch'] as SubjectId[]),
    'enZ', 'muZ', 'bioZ', 'geoZ',
  ];
  // Prüfungsfächer (inkl. 5.-PK-Referenz) sind automatisch 4-semestrig und
  // Pflichtkurse stehen schon im Plan – beides gehört nicht in die Zusatzwahl.
  const pfOrRef = new Set<CourseId>([
    ...pfSubjects(selection),
    ...(selection.pkRef ? [selection.pkRef as CourseId] : []),
  ]);
  const planIds = new Set<CourseId>(plan.courses.map((c) => c.id));
  const extraCandidates = extraCandidatesAll.filter((c) => !pfOrRef.has(c) && !planIds.has(c));
  const extendCourses = plan.courses.filter((c) => c.semesters.length === 2 && c.kind === 'PFLICHT');
  const extendIds = new Set<CourseId>(extendCourses.map((c) => c.id));
  const toggleExtend = (subject: CourseId) => {
    setExtras((prev) => {
      if (prev.extras.some((e) => e.subject === subject)) {
        return { ...prev, extras: prev.extras.filter((e) => e.subject !== subject) };
      }
      return { ...prev, extras: [...prev.extras, { subject, semesters: 4, start: 'Q1' }] };
    });
  };

  const header = (title: string, hint: string) => (
    <div className="mb-4">
      <h2 ref={headingRef} tabIndex={-1} className="text-[28px] font-black leading-[1.12] tracking-tight text-slate-950 outline-none sm:text-[34px]">{title}</h2>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-600">{hint}</p>
    </div>
  );

  const renderStep = () => {
    switch (step) {
      case 'lk':
        return (
          <div className="space-y-6">
            {header('Welche beiden Leistungskurse?', 'Wähle zuerst deinen 1., dann deinen 2. Leistungskurs (je 5 Std./Woche, 4 Halbjahre, schriftlich). Die Reihenfolge ist egal – vertauschte LKs geben dieselbe Emmy-Zeile.')}

            <div className="sticky top-[7.5rem] z-20 mb-6 grid grid-cols-2 gap-2.5" aria-live="polite">
              {(['lk1', 'lk2'] as const).map((slot, i) => (
                <div key={slot} className={`rounded-3xl border-2 p-3.5 shadow-card transition-colors ${selection[slot] ? 'border-slate-900 bg-slate-900 text-white' : 'border-dashed border-slate-300 bg-white/80 text-slate-400 backdrop-blur'}`}>
                  <div className="text-[10px] font-black uppercase tracking-[0.14em] opacity-70">{i === 0 ? '1. Leistungskurs' : '2. Leistungskurs'}</div>
                  <div className="mt-0.5 truncate text-base font-black leading-tight">{selection[slot] ? SUBJECTS[selection[slot] as SubjectId].name : 'Noch offen'}</div>
                </div>
              ))}
            </div>            <section className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
              <h3 className="mb-3 text-base font-black text-slate-900">1. Leistungskurs {selection.lk1 && <span className="ml-2 rounded-full bg-blue-700 px-2.5 py-0.5 text-xs font-black text-white">{SUBJECTS[selection.lk1].name}</span>}</h3>
              <SubjectQuestion slot="lk1" />
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-base font-black text-slate-900">2. Leistungskurs {selection.lk2 && <span className="ml-2 rounded-full bg-blue-700 px-2.5 py-0.5 text-xs font-black text-white">{SUBJECTS[selection.lk2].name}</span>}</h3>
              <SubjectQuestion slot="lk2" next="pf3" />
            </section>
          </div>
        );
      case 'pf3':
        return (
          <div>
            {header('Was wird dein 3. Prüfungsfach?', 'Ein schriftliches Prüfungsfach (3 Std./Woche, 4 Halbjahre). Es muss zusammen mit deinen Leistungskursen zu einer Emmy-Zeile passen.')}
            <SubjectQuestion slot="pf3" next="pf4" />
          </div>
        );
      case 'pf4':
        return (
          <div>
            {header('Was wird dein 4. Prüfungsfach?', 'Dein mündliches Prüfungsfach (3 Std./Woche, 4 Halbjahre). 3. und 4. Prüfungsfach haben feste Rollen – vertauschte Eingaben schlägt dir die Engine als Hinweis vor.')}
            <SubjectQuestion slot="pf4" next="pkForm" />
          </div>
        );
      case 'pkForm':
        return (
          <div>
            {header('Welche Form hat deine 5. Prüfungskomponente?', 'Die 5. PK ist eine eigenständige Prüfungsleistung mit Referenz- und Bezugsfach.')}
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ['PP', 'Präsentationsprüfung', 'Ausarbeitung (ca. 5 Seiten), Präsentation (20 Min.) und Gespräch (10 Min.). Das Referenzfach darf kein 1.–4. Prüfungsfach sein.'],
                ['BLL', 'Besondere Lernleistung', 'Ausarbeitung (ca. 20 Seiten) und Prüfungsgespräch (20 Min.). Das Referenzfach darf auch ein 1.–4. Prüfungsfach sein.'],
              ] as [PkForm, string, string][]).map(([form, title, desc]) => (
                <button
                  key={form} type="button"
                  onClick={() => { setSelection((p) => ({ ...p, pkForm: form })); window.setTimeout(() => goto('pkRef'), 350); }}
                  className={`min-h-[120px] rounded-2xl border-2 p-4 text-left transition-all active:scale-[0.98] ${selection.pkForm === form ? 'border-blue-700 bg-blue-700 text-white shadow-md' : 'border-slate-200 bg-white hover:border-blue-400'}`}
                >
                  <span className="block text-lg font-black">{title} ({form})</span>
                  <span className={`mt-1 block text-sm leading-relaxed ${selection.pkForm === form ? 'text-blue-100' : 'text-slate-600'}`}>{desc}</span>
                </button>
              ))}
            </div>
          </div>
        );
      case 'pkRef':
        return (
          <div>
            {header(`Referenzfach${selection.pkForm ? ` (${selection.pkForm})` : ''}`, 'Dein Hauptfach der 5. PK. Es muss durchgehend (4 Halbjahre) belegt sein und zur Emmy-Zeile passen.')}
            <SubjectQuestion slot="pkRef" next="pkBez" />
          </div>
        );
      case 'pkBez':
        return (
          <div>
            {header('Bezugsfach', 'Das zweite Fach der 5. PK: mindestens 2 Halbjahre belegt, darf auch ein Prüfungsfach sein, muss aber verschieden vom Referenzfach sein (fachübergreifend).')}
            <SubjectQuestion slot="pkBez" next="pflicht" />
          </div>
        );
      case 'pflicht':
        return (
          <div>
            {header('Pflichtkurse ergänzen', 'Sportpraxis, EK Studium und Beruf und die Pflichtkurse deiner Zeile trägt die Engine automatisch ein. Hier fehlten bisher nur die Entscheidungen unten.')}
            {plan.openRequirements.length === 0 && validation.isValid && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-emerald-950">
                <b>Alles abgedeckt.</b> {plan.rowId ? `Deine Wahl gehört zu Zeile ${plan.rowId}.` : ''} Weiter geht es zu den freiwilligen Zusatzkursen oder direkt zum Plan.
              </p>
            )}
            {plan.openRequirements.length === 0 && !plan.rowId && (
              <div className="space-y-3">
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
                  Deine Prüfungsfächer passen aktuell zu keiner Emmy-Zeile – deshalb kann ich die Pflichtkurse deiner Zeile noch nicht bestimmen.
                </p>
                {validation.violations.filter((v) => v.code !== 'MISSING').map((v, i) => (
                  <p key={i} className="rounded-xl bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 ring-1 ring-slate-200">• {v.message}{v.detail ? ` ${v.detail}` : ''}</p>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => goto('lk')} className="min-h-[48px] rounded-full bg-slate-900 px-5 text-sm font-bold text-white active:scale-95">Zur 1. Frage (LKs)</button>
                </div>
              </div>
            )}
            {plan.openRequirements.map((req) => (
              <div key={req.key} className="mb-5 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-4">
                <p className="mb-1 text-sm font-bold leading-snug text-amber-950">{req.label}</p>
                {req.hint && <p className="mb-2 text-xs text-amber-800">{req.hint}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {req.candidates.map((c) => {
                    const key = req.key === 'kf' ? 'kfSubject' : req.key === 'fs' ? 'fsSubject' : req.key === 'nw' ? 'nwSubject' : 'phChSubject';
                    const active = extras[key] === c;
                    return (
                      <button
                        key={c} type="button"
                        onClick={() => setExtras((p) => ({ ...p, [key]: c }))}
                        className={`min-h-[52px] rounded-xl border px-4 py-2 text-sm font-bold transition-all active:scale-95 ${active ? 'border-blue-700 bg-blue-700 text-white shadow' : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400'}`}
                      >
                        {SUBJECTS[c].name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        );
      case 'extras':
        return (
          <div>
            {header('Freiwillige Zusatzkurse', 'Nur nötig, wenn du unter den Mindest-132 Stunden liegst (siehe Plan). Prüfungsfächer sind automatisch 4-semestrig und Pflichtkurse kommen aus der Emmy-Tabelle – deshalb stehen sie hier nicht zur Auswahl. Informatik und weitere Fremdsprachen nur, wenn in Klasse 9/10 als WPU belegt.')}
            {extendCourses.length > 0 && (
              <div className="mb-5 rounded-xl bg-slate-50 p-3">
                <p className="mb-2 text-xs font-bold leading-relaxed text-slate-600">
                  Diese Pflichtkurse hast du erst mit 2 Halbjahren im Plan – du kannst sie freiwillig auf 4 Halbjahre erweitern:
                </p>
                <div className="flex flex-wrap gap-2">
                  {extendCourses.map((c) => {
                    const active = extras.extras.some((e) => e.subject === c.id);
                    return (
                      <button
                        key={c.id} type="button" aria-pressed={active} onClick={() => toggleExtend(c.id)}
                        className={`min-h-[48px] rounded-full border px-4 py-2 text-sm font-bold transition-all active:scale-95 ${active ? 'border-blue-700 bg-blue-700 text-white shadow' : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'}`}
                      >
                        {active ? '✓ ' : '+ '}{c.name} auf 4 Halbjahre erweitern
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {extraCandidates.map((c) => {
                const active = extras.extras.some((e) => e.subject === c);
                return (
                  <button
                    key={c} type="button" onClick={() => toggleExtra(c)}
                    className={`min-h-[48px] rounded-full border px-4 py-2 text-sm font-bold transition-all active:scale-95 ${active ? 'border-blue-700 bg-blue-700 text-white shadow' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'}`}
                  >
                    {active ? '✓ ' : '+ '}{subjectName(c)}
                  </button>
                );
              })}
            </div>
            {extras.extras.filter((e) => !extendIds.has(e.subject)).length > 0 && (
              <ul className="mt-4 space-y-2">
                {extras.extras.filter((e) => !extendIds.has(e.subject)).map((e) => (
                  <li key={e.subject} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                    <span className="text-sm font-bold text-slate-800">{subjectName(e.subject)}{pfOrRef.has(e.subject) ? ' (schon Prüfungsfach – wird ignoriert, bitte entfernen)' : ''}</span>
                    <span className="flex items-center gap-1.5">
                      {([2, 4] as const).map((n) => (
                        <button key={n} type="button" onClick={() => setExtraSemesters(e.subject, n)} className={`min-h-[40px] rounded-full px-3 text-xs font-black ${e.semesters === n ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300'}`}>{n} Halbjahre</button>
                      ))}
                      <button type="button" onClick={() => toggleExtra(e.subject)} className="flex h-11 w-11 items-center justify-center rounded-full px-2 text-lg font-black text-red-600" aria-label={`${subjectName(e.subject)} entfernen`}>×</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      case 'plan':
        return (
          <div>
            {header('Dein Übersichtsplan', 'Die komplette Belegung – automatisch ausgefüllt und gegen die Emmy-Tabelle geprüft.')}
            <PlanView plan={plan} onAddSuggestion={addSuggestion} />
          </div>
        );
    }
  };

  return (
    <div id="app-shell" className="min-h-screen bg-[#f4f6fb] pb-32 lg:pb-16" style={{ backgroundImage: 'radial-gradient(55rem 28rem at 110% -5%, rgba(37,99,235,0.16), transparent 60%), radial-gradient(45rem 24rem at -15% 8%, rgba(139,92,246,0.13), transparent 55%), radial-gradient(40rem 30rem at 50% 110%, rgba(16,185,129,0.10), transparent 60%)' }}>
      <header className="no-print sticky top-0 z-40 overflow-hidden bg-gradient-to-br from-[#0a1730] via-[#123a8f] to-[#1d4ed8] text-white shadow-lift">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-violet-400/20 blur-2xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-4 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 -rotate-3 items-center justify-center rounded-2xl bg-white text-lg font-black text-blue-800 shadow-lg">EN</div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black leading-tight tracking-tight">Emmy-Kurswahl-O-Mat</h1>
                <p className="truncate text-xs font-semibold text-blue-200">Kurswahl · Emmy-Tabelle · ohne KI</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {plan.rowId && <span className="rounded-full bg-amber-400 px-3 py-1.5 text-xs font-black text-amber-950 shadow">Zeile {plan.rowId}</span>}
              <button type="button" onClick={resetAll} className="flex min-h-[44px] items-center rounded-full px-3 text-[11px] font-bold uppercase tracking-wide text-blue-200 transition-colors hover:bg-white/10 hover:text-white">
                Reset
              </button>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.14em] text-blue-200">
            <span>Schritt {stepIndex + 1} von {steps.length} · {steps[stepIndex].label}</span>
            <span>{Math.round((steps.filter((x) => x.done).length / steps.length) * 100)}% erledigt</span>
          </div>
          <div className="mt-2 flex gap-1" role="progressbar" aria-valuenow={stepIndex + 1} aria-valuemin={1} aria-valuemax={steps.length} aria-label={`Schritt ${stepIndex + 1} von ${steps.length}`}>
            {steps.map((st) => (
              <span key={st.id} className={`h-2 flex-1 rounded-full transition-colors ${st.done ? 'bg-emerald-400' : st.id === step ? 'bg-white' : 'bg-white/25'}`} />
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5">
        <div ref={topRef} className="mx-auto w-full max-w-3xl">
          <div className="min-w-0">
            <div className={tab === 'wahl' || tab === 'plan' ? 'block' : 'hidden lg:block'}>
              <div key={step} className="mx-auto w-full max-w-2xl animate-slide-up lg:max-w-none">
                {renderStep()}
                {step !== 'plan' && (
                  <div className="sticky bottom-20 z-30 -mx-4 mt-8 bg-gradient-to-t from-slate-50 via-slate-50/95 to-transparent px-4 pb-2 pt-4 lg:bottom-4 lg:bg-none lg:py-0">
                    <div className="flex items-center justify-between gap-3">
                      {prevStep ? (
                        <SecondaryButton onClick={() => goto(prevStep)} className="px-5">
                          ← Zurück
                        </SecondaryButton>
                      ) : <span />}
                      <PrimaryButton disabled={!canContinue} onClick={() => nextStep && goto(nextStep)} className="flex-1 px-6 text-base sm:flex-none sm:px-8">
                        Weiter →
                      </PrimaryButton>
                    </div>
                    {!canContinue && (
                      <p aria-live="polite" className="mt-2 text-center text-xs font-semibold text-slate-500">
                        Wähle oben eine Antwort aus, um weiterzugehen.
                      </p>
                    )}
                  </div>
                )}
                {step === 'plan' && (
                  <button type="button" onClick={() => goto('extras')} className="mt-8 min-h-[52px] rounded-full border border-slate-300 bg-white px-5 text-sm font-bold text-slate-800 shadow-sm active:scale-95">
                    ← Zurück zu Zusatzkursen
                  </button>
                )}
                <nav className="no-print mt-8 flex flex-wrap gap-1.5" aria-label="Alle Fragen">
                  {steps.map((s, i) => (
                    <button
                      key={s.id} type="button" onClick={() => goto(s.id)}
                      className={`min-h-[44px] rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${s.id === step ? 'bg-slate-900 text-white' : s.done ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600 hover:bg-blue-100'}`}
                    >
                      {s.done && s.id !== step ? '✓ ' : ''}{i + 1}. {s.label}
                    </button>
                  ))}
                </nav>
              </div>
            </div>
          </div>


        </div>
      </main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 px-4 lg:hidden" aria-label="Hauptnavigation">
        <div className="safe-bottom mx-auto mb-3 grid max-w-sm grid-cols-2 gap-1 rounded-full bg-slate-950/95 p-1.5 shadow-2xl backdrop-blur">
          {([
            ['wahl', 'Fragen', (
              <svg key="i1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d="M9.5 6h11M9.5 12h11M9.5 18h11" /><path d="M4 5.5l1 1L7 4.5M4 11.5l1 1 2-2M4 17.5l1 1 2-2" /></svg>
            )],
            ['plan', plan.rowId ? `Plan · ${plan.rowId}` : 'Plan', (
              <svg key="i2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M3 14h18M9 4v16M15 4v16" /></svg>
            )],
          ] as [MobileTab, string, React.ReactNode][]).map(([t, label, icon]) => (
            <button
              key={t} type="button"
              onClick={() => { setTab(t); if (t === 'plan') goto('plan'); if (t === 'wahl' && step === 'plan') goto(steps[0].id); }}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-full px-4 text-sm font-black transition-all active:scale-[0.97] ${tab === t ? 'bg-white text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
              aria-current={tab === t ? 'page' : undefined}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </nav>

      <OfficialPlan plan={plan} selection={selection} />

      {blocked && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="blocked-title" onClick={(e) => { if (e.target === e.currentTarget) setBlocked(null); }}>
          <div ref={dialogRef} tabIndex={-1} className="animate-pop max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl outline-none sm:max-w-lg sm:rounded-3xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
            <div className="mb-2 flex items-start justify-between gap-3">
              <h3 id="blocked-title" className="text-lg font-black leading-tight text-slate-900">
                {SUBJECTS[blocked.subject].name} als {SLOT_TITLES[blocked.slot]} geht so nicht
              </h3>
              <button type="button" onClick={() => setBlocked(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg font-black text-slate-600" aria-label="Schließen">×</button>
            </div>
            <p className="text-sm leading-relaxed text-slate-700">{blocked.explanation}</p>

            <div className="mt-4 space-y-2">
              {blocked.blockers.map((b) => (
                <div key={b.slot} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => applyFix({ clearSlot: b.slot })}
                    className="min-h-[52px] w-full rounded-xl bg-blue-700 px-4 py-3 text-left text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98]"
                  >
                    Lösung: {b.label} ({SUBJECTS[b.value].name}) entfernen und {SUBJECTS[blocked.subject].name} übernehmen
                  </button>
                  {(() => {
                    const hypo = { ...selection, [blocked.slot]: '' };
                    (hypo as unknown as Record<string, unknown>)[blocked.slot] = blocked.subject;
                    const alt = [...possibleSubjects(hypo, b.slot)].find((s) => s !== b.value);
                    if (!alt) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => applyFix({ changeSlot: b.slot, changeTo: alt })}
                        className="min-h-[52px] w-full rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 text-left text-sm font-bold text-blue-900 transition-transform active:scale-[0.98]"
                      >
                        Oder: {b.label} auf {SUBJECTS[alt].name} ändern und {SUBJECTS[blocked.subject].name} übernehmen
                      </button>
                    );
                  })()}
                </div>
              ))}
              {!blocked.blockers.length && (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  {blocked.nearestId ? `Tipp: Vergleiche deine Wahl mit Zeile ${blocked.nearestId} und passe eine der bisherigen Antworten an.` : 'Passe eine der bisherigen Antworten an.'}
                </p>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setBlocked(null)} className="min-h-[52px] flex-1 rounded-full border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 active:scale-95">
                Abbrechen
              </button>
              <button
                type="button"
                onClick={() => { applySelect(blocked.slot, blocked.subject); setBlocked(null); }}
                className="min-h-[52px] flex-1 rounded-full bg-slate-100 px-4 text-sm font-bold text-slate-600 active:scale-95"
              >
                Trotzdem übernehmen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
