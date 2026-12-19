import { useEffect, useMemo, useRef, useState } from 'react';
import PlanView from './components/PlanView';
import SubjectGrid from './components/SubjectGrid';
import { PrimaryButton, SecondaryButton } from './components/ui';
import { SUBJECTS, SUBJECT_LIST, subjectName, FS_SUBJECTS, NW_SUBJECTS, KF_SUBJECTS, AFII_SUBJECTS } from './domain/subjects';
import type { SubjectId, CourseId } from './domain/subjects';
import { validateSelection, matchingRows, possibleSubjects, pfSubjects, nearestForPartial, allowedText } from './domain/validate';
import { EMMY_ROWS } from './domain/emmyTable';
import { buildPlan } from './domain/plan';
import { EMPTY_SELECTION, EMPTY_EXTRAS } from './domain/types';
import type { SelectionState, PlanExtras, ExtraCourse, PkForm } from './domain/types';

const STORAGE_KEY = 'kurswahlomat-v2';
type MobileTab = 'wahl' | 'plan';
type SelectSlot = 'lk1' | 'lk2' | 'pf3' | 'pf4' | 'pkRef' | 'pkBez';
type StepId = 'lk1' | 'lk2' | 'pf3' | 'pf4' | 'pkForm' | 'pkRef' | 'pkBez' | 'pflicht' | 'extras' | 'plan';

const SLOT_TITLES: Record<SelectSlot, string> = {
  lk1: '1. Leistungskurs', lk2: '2. Leistungskurs',
  pf3: '3. Prüfungsfach', pf4: '4. Prüfungsfach',
  pkRef: 'Referenzfach der 5. PK', pkBez: 'Bezugsfach der 5. PK',
};

const VALID_SUBJECT_IDS = new Set<string>(SUBJECT_LIST);
const VALID_COURSE_IDS = new Set<string>([
  ...SUBJECT_LIST, 'sportTheorie', 'ekSub', 'enZ', 'muZ', 'bioZ', 'geoZ',
]);

function cleanSubject(v: unknown): SubjectId | '' {
  return typeof v === 'string' && VALID_SUBJECT_IDS.has(v) ? (v as SubjectId) : '';
}

function cleanCategory(v: unknown, allowed: readonly SubjectId[]): SubjectId | '' {
  const c = cleanSubject(v);
  return c && allowed.includes(c) ? c : '';
}

function loadState(): { selection: SelectionState; extras: PlanExtras } {
  try { localStorage.removeItem('emmy_api_key'); } catch { /* Legacy-Key der Gemini-Version aufsammeln */ }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown> | null;
      const sel = (parsed?.selection ?? {}) as Record<string, unknown>;
      const ext = (parsed?.extras ?? {}) as Record<string, unknown>;
      const rawExtras = Array.isArray(ext.extras) ? ext.extras : [];
      return {
        selection: {
          lk1: cleanSubject(sel.lk1), lk2: cleanSubject(sel.lk2),
          pf3: cleanSubject(sel.pf3), pf4: cleanSubject(sel.pf4),
          pkForm: sel.pkForm === 'PP' || sel.pkForm === 'BLL' ? sel.pkForm : null,
          pkRef: cleanSubject(sel.pkRef), pkBez: cleanSubject(sel.pkBez),
        },
        extras: {
          kfSubject: cleanCategory(ext.kfSubject, KF_SUBJECTS), fsSubject: cleanCategory(ext.fsSubject, FS_SUBJECTS),
          nwSubject: cleanCategory(ext.nwSubject, NW_SUBJECTS), gePwSubject: cleanCategory(ext.gePwSubject, AFII_SUBJECTS),
          phChSubject: cleanCategory(ext.phChSubject, ['ph', 'ch'] as SubjectId[]),
          extras: rawExtras
            .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
            .filter((e) => typeof e.subject === 'string' && VALID_COURSE_IDS.has(e.subject))
            .map((e) => ({
              subject: e.subject as CourseId,
              semesters: e.semesters === 2 ? 2 as const : 4 as const,
              start: e.start === 'Q3' ? 'Q3' as const : 'Q1' as const,
            })),
        },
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
  /** Fach kommt in diesem Slot in der Tabelle gar nicht vor -> nur kurze Erklaerung, keine Fix-Buttons */
  simple?: boolean;
}

const AF_DOT: Record<string, string> = { I: 'bg-violet-500', II: 'bg-amber-500', III: 'bg-emerald-500', 'Weitere Fächer': 'bg-rose-500' };

function SubjectQuestion({ slot, selected, possible, onSelect }: {
  slot: SelectSlot;
  selected: SubjectId | '';
  possible?: Set<SubjectId>;
  onSelect: (id: SubjectId) => void;
}) {
  return (
    <div className="space-y-4" data-slot={slot}>
      <SubjectGrid selected={selected} onSelect={onSelect} possible={possible} compact />
      <p className="text-xs leading-relaxed text-slate-500">
        Grau dargestellte Fächer passen (noch) nicht zu deiner bisherigen Wahl. Tippe sie trotzdem an – ich erkläre dir, warum, und biete eine Lösung an.
      </p>
    </div>
  );
}

export default function App() {
  const [initial] = useState(loadState);
  const [selection, setSelection] = useState<SelectionState>(initial.selection);
  const [extras, setExtras] = useState<PlanExtras>(initial.extras);
  const [tab, setTab] = useState<MobileTab>('wahl');
  const [step, setStep] = useState<StepId>(() => {
    const s = initial.selection;
    if (!s.lk1) return 'lk1';
    if (!s.lk2) return 'lk2';
    if (!s.pf3) return 'pf3';
    if (!s.pf4) return 'pf4';
    if (!s.pkForm) return 'pkForm';
    if (!s.pkRef) return 'pkRef';
    if (!s.pkBez) return 'pkBez';
    return 'pflicht';
  });
  const [blocked, setBlocked] = useState<BlockedInfo | null>(null);
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('kurswahlomat-welcomed') && !initial.selection.lk1 && !initial.selection.pf3;
    } catch { return true; }
  });
  const dialogRef = useRef<HTMLDivElement>(null);

  // Dialog: anfänglich fokussieren, Escape schließt, Fokus danach zurückgeben
  useEffect(() => {
    if (!blocked) return;
    const prev = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setBlocked(null); return; }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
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

  const lastQuestionStep = useRef<StepId>('lk1');
  const goto = (s: StepId) => {
    if (s !== 'plan') lastQuestionStep.current = s;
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
    // Fach kommt in diesem Slot in keiner Zeile vor -> einfache Erklaerung genuegt
    {
      let neverAllowed = false;
      if (slot === 'lk1' || slot === 'lk2') {
        neverAllowed = !EMMY_ROWS.some((r) => r.allowed.lk1.includes(id) || r.allowed.lk2.includes(id));
      } else if (slot === 'pf3' || slot === 'pf4') {
        neverAllowed = !EMMY_ROWS.some((r) => r.allowed[slot].includes(id));
      } else if (slot === 'pkRef' && selection.pkForm) {
        neverAllowed = !EMMY_ROWS.some((r) => (selection.pkForm === 'PP' ? r.allowed.pp : r.allowed.bll).includes(id));
      }
      if (neverAllowed) {
        let explanation: string;
        if (slot === 'lk1' || slot === 'lk2') {
          explanation = SUBJECTS[id].isFS && id !== 'en'
            ? `${SUBJECTS[id].name} kann kein Leistungskurs sein – als Fremdsprache ist nur Englisch als LK möglich.`
            : `${SUBJECTS[id].name} wird als Leistungskurs in der Emmy-Tabelle nicht angeboten.`;
        } else if (slot === 'pkRef') {
          explanation = `${SUBJECTS[id].name} ist als Referenzfach${selection.pkForm ? ` (${selection.pkForm})` : ''} in der Emmy-Tabelle nicht vorgesehen.`;
        } else {
          explanation = `${SUBJECTS[id].name} ist als ${SLOT_TITLES[slot]} in der Emmy-Tabelle nicht vorgesehen.`;
        }
        return { slot, subject: id, blockers: [], explanation, nearestId: null, simple: true };
      }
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
      setStep('lk1');
      setShowWelcome(true);
      try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem('kurswahlomat-welcomed'); } catch { /* ignorieren */ }
    }
  };

  // ---------- Schritt-Definitionen ----------
  const steps: { id: StepId; label: string; done: boolean }[] = [
    { id: 'lk1', label: '1. Leistungskurs', done: Boolean(selection.lk1) },
    { id: 'lk2', label: '2. Leistungskurs', done: Boolean(selection.lk2) },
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
      case 'lk1': return Boolean(selection.lk1);
      case 'lk2': return Boolean(selection.lk2);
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



  const handleExportPdf = async () => {
    try {
      const { exportFilledPlan } = await import('./export/fillUebersichtsplan');
      const blob = await exportFilledPlan(plan, selection);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Uebersichtsplan${plan.rowId ? '-' + plan.rowId : ''}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      console.error('PDF-Export fehlgeschlagen:', err);
      window.alert(`Der PDF-Export hat nicht geklappt: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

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
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-black leading-tight tracking-tight text-slate-950 outline-none">{title}</h2>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500">{hint}</p>
    </div>
  );

  const renderStep = () => {
    switch (step) {
      case 'lk1':
        return (
          <div>
            {header('Was wird dein 1. Leistungskurs?', '5 Std./Woche, 4 Halbjahre, schriftlich. Die Reihenfolge der beiden Leistungskurse ist egal – vertauschte LKs geben dieselbe Emmy-Zeile.')}
            <SubjectQuestion slot="lk1" selected={selection.lk1} possible={possibleFor('lk1')} onSelect={(id) => handleSelect('lk1', id, 'lk2')} />
          </div>
        );
      case 'lk2':
        return (
          <div>
            {header('Was wird dein 2. Leistungskurs?', '5 Std./Woche, 4 Halbjahre, schriftlich. Zusammen mit deinem 1. Leistungskurs muss das Paar zu einer Emmy-Zeile passen.')}
            <SubjectQuestion slot="lk2" selected={selection.lk2} possible={possibleFor('lk2')} onSelect={(id) => handleSelect('lk2', id, 'pf3')} />
          </div>
        );
      case 'pf3':
        return (
          <div>
            {header('Was wird dein 3. Prüfungsfach?', 'Ein schriftliches Prüfungsfach (3 Std./Woche, 4 Halbjahre). Es muss zusammen mit deinen Leistungskursen zu einer Emmy-Zeile passen.')}
            <SubjectQuestion slot="pf3" selected={selection.pf3} possible={possibleFor('pf3')} onSelect={(id) => handleSelect('pf3', id, 'pf4')} />
          </div>
        );
      case 'pf4':
        return (
          <div>
            {header('Was wird dein 4. Prüfungsfach?', 'Dein mündliches Prüfungsfach (3 Std./Woche, 4 Halbjahre). 3. und 4. Prüfungsfach haben feste Rollen – vertauschte Eingaben schlägt dir die Engine als Hinweis vor.')}
            <SubjectQuestion slot="pf4" selected={selection.pf4} possible={possibleFor('pf4')} onSelect={(id) => handleSelect('pf4', id, 'pkForm')} />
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
            <SubjectQuestion slot="pkRef" selected={selection.pkRef} possible={possibleFor('pkRef')} onSelect={(id) => handleSelect('pkRef', id, 'pkBez')} />
          </div>
        );
      case 'pkBez':
        return (
          <div>
            {header('Bezugsfach', 'Das zweite Fach der 5. PK: mindestens 2 Halbjahre belegt, darf auch ein Prüfungsfach sein, muss aber verschieden vom Referenzfach sein (fachübergreifend).')}
            <SubjectQuestion slot="pkBez" selected={selection.pkBez} possible={possibleFor('pkBez')} onSelect={(id) => handleSelect('pkBez', id, 'pflicht')} />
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
                  <button type="button" onClick={() => goto('lk1')} className="min-h-[48px] rounded-full bg-slate-900 px-5 text-sm font-bold text-white active:scale-95">Zur 1. Frage (Leistungskurse)</button>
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
                  <li key={e.subject} className="flex flex-col items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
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
            <PlanView plan={plan} onAddSuggestion={addSuggestion} onExportPdf={handleExportPdf} />
          </div>
        );
    }
  };


  if (showWelcome) {
    const features = [
      {
        title: 'Schritt für Schritt',
        text: 'Zehn kurze Fragen führen dich durch deine Kurswahl – du weißt immer, was als Nächstes kommt.',
        icon: <path d="M9.5 6h11M9.5 12h11M9.5 18h11M4 5.5l1 1L7 4.5M4 11.5l1 1 2-2M4 17.5l1 1 2-2" />,
      },
      {
        title: 'Sofort geprüft',
        text: 'Deine Wahl wird direkt gegen die echte Emmy-Tabelle geprüft. Geht etwas nicht, erklärt die App warum.',
        icon: <path d="M20 6 9 17l-5-5" />,
      },
      {
        title: 'Fertiger Übersichtsplan',
        text: 'Am Ende steht dein kompletter Plan – inklusive Pflichtkursen, Stundenbilanz und PDF zum Ausdrucken.',
        icon: <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />,
      },
    ];
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
        <main className="w-full max-w-md animate-slide-up text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-xl font-black text-white shadow-sm">EN</div>
          <h1 className="mt-5 text-3xl font-black leading-tight tracking-tight text-slate-950">
            Deine Kurswahl,<br />Schritt für Schritt.
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-slate-500">
            Der Kurswahl-O-Mat nimmt dir das Formular- und Tabellenwirrwarr ab:
            Du beantwortest ein paar Fragen und bekommst einen geprüften Übersichtsplan.
          </p>

          <ul className="mt-8 space-y-3 text-left">
            {features.map((f) => (
              <li key={f.title} className="flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">{f.icon}</svg>
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-slate-900">{f.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-500">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => {
              try { localStorage.setItem('kurswahlomat-welcomed', '1'); } catch { /* ignorieren */ }
              setShowWelcome(false);
              goto('lk1');
            }}
            className="mt-8 min-h-[56px] w-full rounded-full bg-blue-700 px-6 text-base font-black text-white shadow-sm transition-all hover:bg-blue-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/40 active:scale-[0.98]"
          >
            Los geht's →
          </button>
          <p className="mt-4 text-xs font-medium text-slate-500">
            Dauert etwa 2 Minuten · Keine Anmeldung · Alles bleibt auf deinem Gerät
          </p>
          <p className="mx-auto mt-6 max-w-sm text-xs leading-relaxed text-slate-500">
            Planungshilfe, kein offizielles Angebot der Schule. Grundlage ist die Emmy-Tabelle (Stand 04.02.2025). Für Fehler übernehmen wir keine Gewähr. Maßgeblich bleibt das Beratungsgespräch mit der Oberstufenkoordination.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div id="app-shell" className="min-h-screen bg-slate-50 pb-24 lg:pb-12">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-sm font-black text-white">EN</div>
            <h1 className="truncate text-[15px] font-black tracking-tight text-slate-950">Kurswahl-O-Mat</h1>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {plan.rowId && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-black text-blue-700">Zeile {plan.rowId}</span>}
            <button type="button" onClick={resetAll} className="flex min-h-[44px] items-center rounded-full px-2.5 text-xs font-bold text-slate-500 transition-colors hover:text-red-600">
              Reset
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between pb-1.5 text-[11px] font-bold">
            <span className="text-slate-500">Schritt {stepIndex + 1} von {steps.length} · {steps[stepIndex].label}</span>
            <span className={`tabular-nums ${plan.hoursOk && plan.coursesOk ? 'text-emerald-600' : 'text-amber-600'}`}>
              {plan.totalCourses}/32 Kurse · {plan.totalHours}/132 Std.
            </span>
          </div>
          <div className="flex h-1 gap-1" role="progressbar" aria-valuenow={stepIndex + 1} aria-valuemin={1} aria-valuemax={steps.length} aria-label={`Schritt ${stepIndex + 1} von ${steps.length}`}>
            {steps.map((st) => (
              <span key={st.id} className={`flex-1 rounded-full transition-colors ${st.done ? 'bg-emerald-500' : st.id === step ? 'bg-blue-600' : 'bg-slate-200'}`} />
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
                  <div className="mt-8">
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
                      key={s.id} type="button" aria-current={s.id === step ? 'step' : undefined} onClick={() => goto(s.id)}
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

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white lg:hidden" aria-label="Hauptnavigation">
        <div className="safe-bottom mx-auto grid max-w-lg grid-cols-2">
          {([
            ['wahl', 'Fragen', (
              <svg key="i1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d="M9.5 6h11M9.5 12h11M9.5 18h11" /><path d="M4 5.5l1 1L7 4.5M4 11.5l1 1 2-2M4 17.5l1 1 2-2" /></svg>
            )],
            ['plan', plan.rowId ? `Plan · ${plan.rowId}` : 'Plan', (
              <svg key="i2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M3 14h18M9 4v16M15 4v16" /></svg>
            )],
          ] as [MobileTab, string, React.ReactNode][]).map(([t, label, icon]) => (
            <button
              key={t} type="button"
              onClick={() => { setTab(t); if (t === 'plan') goto('plan'); if (t === 'wahl' && step === 'plan') goto(lastQuestionStep.current); }}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 py-1 text-[12px] font-bold transition-colors ${tab === t ? 'text-blue-700' : 'text-slate-500'}`}
              aria-current={tab === t ? 'page' : undefined}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </nav>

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
                    const hypo = { ...selection, [blocked.slot]: blocked.subject, [b.slot]: '' } as SelectionState;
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
              {!blocked.blockers.length && !blocked.simple && (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  {blocked.nearestId ? `Tipp: Vergleiche deine Wahl mit Zeile ${blocked.nearestId} und passe eine der bisherigen Antworten an.` : 'Passe eine der bisherigen Antworten an.'}
                </p>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setBlocked(null)} className="min-h-[52px] flex-1 rounded-full border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 active:scale-95">
                Abbrechen
              </button>
              {!blocked.simple && (
                <button
                  type="button"
                  onClick={() => { applySelect(blocked.slot, blocked.subject); setBlocked(null); }}
                  className="min-h-[52px] flex-1 rounded-full bg-slate-100 px-4 text-sm font-bold text-slate-600 active:scale-95"
                >
                  Trotzdem übernehmen
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
