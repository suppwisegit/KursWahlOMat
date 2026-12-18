import { useEffect, useMemo, useState } from 'react';
import SubjectGrid from './components/SubjectGrid';
import PlanView from './components/PlanView';
import ChatPanel from './components/ChatPanel';
import { SUBJECTS, subjectName, KF_SUBJECTS, FS_SUBJECTS, NW_SUBJECTS } from './domain/subjects';
import type { SubjectId, CourseId } from './domain/subjects';
import { validateSelection, possibleSubjects, pfSubjects } from './domain/validate';
import { buildPlan } from './domain/plan';
import { EMPTY_SELECTION, EMPTY_EXTRAS } from './domain/types';
import type { SelectionState, PlanExtras, ExtraCourse, PkForm } from './domain/types';

const STORAGE_KEY = 'kurswahlomat-v2';
type MobileTab = 'wahl' | 'plan' | 'chat';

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

const STEP_DEFS = [
  { id: 'schritt1', label: '1 · Prüfungsfächer' },
  { id: 'schritt2', label: '2 · 5. Prüfungskomponente' },
  { id: 'schritt3', label: '3 · Pflicht- & Zusatzkurse' },
  { id: 'schritt4', label: '4 · Dein Plan' },
];

export default function App() {
  const [initial] = useState(loadState);
  const [selection, setSelection] = useState<SelectionState>(initial.selection);
  const [extras, setExtras] = useState<PlanExtras>(initial.extras);
  const [tab, setTab] = useState<MobileTab>('wahl');

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ selection, extras })); } catch { /* ignorieren */ }
  }, [selection, extras]);

  const validation = useMemo(() => validateSelection(selection), [selection]);
  const plan = useMemo(() => buildPlan(selection, extras), [selection, extras]);

  const possibleFor = (slot: string) => {
    const s = possibleSubjects(selection, slot);
    return s.size ? s : undefined;
  };

  const usedElsewhere = (slot: string): Set<SubjectId> => {
    const s = new Set<SubjectId>();
    (['lk1', 'lk2', 'pf3', 'pf4'] as const).forEach((k) => {
      if (k !== slot && selection[k]) s.add(selection[k] as SubjectId);
    });
    return s;
  };

  const setSlot = (slot: 'lk1' | 'lk2' | 'pf3' | 'pf4' | 'pkRef' | 'pkBez', id: SubjectId) => {
    setSelection((prev) => {
      const next = { ...prev };
      // Dasselbe Fach nicht zweimal in PF-Slots: anderen Slot leeren (außer pkBez darf PF sein)
      if (slot !== 'pkBez' && slot !== 'pkRef') {
        (['lk1', 'lk2', 'pf3', 'pf4'] as const).forEach((k) => {
          if (k !== slot && next[k] === id) next[k] = '';
        });
      }
      if (slot === 'pkRef' && next.pkBez === id) next.pkBez = '';
      if (slot === 'pkBez' && next.pkRef === id) next.pkRef = '';
      next[slot] = id;
      return next;
    });
  };

  const swap = (a: 'lk1' | 'lk2' | 'pf3' | 'pf4', b: 'lk1' | 'lk2' | 'pf3' | 'pf4') => {
    setSelection((prev) => ({ ...prev, [a]: prev[b], [b]: prev[a] }));
  };

  const resetAll = () => {
    if (window.confirm('Gesamte Kurswahl wirklich zurücksetzen?')) {
      setSelection(EMPTY_SELECTION);
      setExtras(EMPTY_EXTRAS);
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignorieren */ }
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
    setExtras((prev) => ({
      ...prev,
      extras: prev.extras.map((e) => (e.subject === subject ? { ...e, semesters } : e)),
    }));
  };

  const addSuggestion = (ex: ExtraCourse) => {
    setExtras((prev) => {
      if (prev.extras.some((e) => e.subject === ex.subject)) return prev;
      return { ...prev, extras: [...prev.extras, ex] };
    });
  };

  const step1Done = Boolean(selection.lk1 && selection.lk2 && selection.pf3 && selection.pf4);
  const step2Done = Boolean(selection.pkForm && selection.pkRef && selection.pkBez);
  const step3Done = step1Done && step2Done && plan.rowId !== null && plan.openRequirements.length === 0;

  const scrollTo = (id: string) => {
    setTab('wahl');
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const pfSlot = (slot: 'lk1' | 'lk2' | 'pf3' | 'pf4', title: string, sub: string, highlight?: boolean) => (
    <section key={slot} className={`rounded-2xl border p-4 shadow-sm ${highlight ? 'border-blue-200 bg-blue-50/60' : 'border-slate-200 bg-white'}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-slate-900">{title}</h3>
          <p className="text-xs font-semibold text-slate-500">{sub}</p>
        </div>
        {selection[slot] && (
          <span className="shrink-0 rounded-full bg-blue-700 px-3 py-1 text-xs font-black text-white">
            {SUBJECTS[selection[slot] as SubjectId].name}
          </span>
        )}
      </div>
      <SubjectGrid
        selected={selection[slot]}
        onSelect={(id) => setSlot(slot, id)}
        possible={possibleFor(slot)}
        excluded={usedElsewhere(slot)}
        compact
      />
    </section>
  );

  const extraCandidates: CourseId[] = [
    ...(['in', 'fr', 'la', 'es', 'geo', 'phi', 'pw', 'ge', 'bi', 'ph', 'ch'] as SubjectId[]),
    'enZ', 'muZ', 'bioZ', 'geoZ',
  ];

  return (
    <div className="min-h-screen pb-24 lg:pb-10">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-lg font-black text-white shadow">EN</div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-black leading-tight text-slate-900 sm:text-lg">Emmy-Kurswahl-O-Mat</h1>
              <p className="truncate text-xs text-slate-500">Oberstufen-Kurswahl · Emmy-Tabelle · ohne KI</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {plan.rowId && <span className="hidden rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 sm:inline">Zeile {plan.rowId}</span>}
            <button
              type="button" onClick={resetAll}
              className="min-h-[40px] rounded-full px-3 text-[11px] font-bold uppercase tracking-wide text-slate-400 transition-colors hover:text-red-600"
            >
              Zurücksetzen
            </button>
          </div>
        </div>
        <nav className="no-print mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 scrollbar-hide" aria-label="Schritte">
          {STEP_DEFS.map((s, i) => {
            const done = [step1Done, step2Done, step3Done, validation.isValid][i];
            return (
              <button
                key={s.id} type="button"
                onClick={() => { if (i === 3) { setTab('plan'); document.getElementById('schritt4')?.scrollIntoView({ behavior: 'smooth' }); } else scrollTo(s.id); }}
                className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors ${done ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-900'}`}
              >
                {done && <span aria-hidden>✓</span>}{s.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className={tab === 'wahl' ? 'block space-y-6' : 'hidden space-y-6 lg:block'}>
              <section id="schritt1" className="scroll-mt-36">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-black text-slate-900">1 · Deine Prüfungsfächer</h2>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => swap('lk1', 'lk2')} className="min-h-[40px] rounded-full border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 shadow-sm active:scale-95">LKs tauschen ⇄</button>
                    <button type="button" onClick={() => swap('pf3', 'pf4')} className="min-h-[40px] rounded-full border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 shadow-sm active:scale-95">3./4. PF tauschen ⇄</button>
                  </div>
                </div>
                <p className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-900">
                  Die <b>Reihenfolge der Leistungskurse ist egal</b> – die Engine behandelt sie als Paar. Beim 3. und 4. Prüfungsfach gilt die Rolle (schriftlich / mündlich); vertauschte Eingaben schlägt dir die Engine als Hinweis vor. Ausgegraute Fächer passen nicht zu deiner bisherigen Wahl in der Emmy-Tabelle.
                </p>
                <div className="space-y-4">
                  {pfSlot('lk1', '1. Leistungskurs', '5 Std./Woche · 4 Halbjahre · schriftlich', true)}
                  {pfSlot('lk2', '2. Leistungskurs', '5 Std./Woche · 4 Halbjahre · schriftlich', true)}
                  {pfSlot('pf3', '3. Prüfungsfach', '3 Std./Woche · 4 Halbjahre · schriftlich')}
                  {pfSlot('pf4', '4. Prüfungsfach', '3 Std./Woche · 4 Halbjahre · mündlich')}
                </div>
              </section>

              <section id="schritt2" className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-xl font-black text-slate-900">2 · Fünfte Prüfungskomponente</h2>
                <p className="mb-4 mt-1 text-sm leading-relaxed text-slate-600">
                  Wähle die Prüfungsform, das <b>Referenzfach</b> (Hauptfach, durchgehend 4 Halbjahre) und ein <b>Bezugsfach</b> (mind. 2 Halbjahre, fachübergreifend).
                </p>
                <div className="mb-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Form der 5. Prüfungskomponente">
                  {(['PP', 'BLL'] as PkForm[]).map((form) => (
                    <button
                      key={form} type="button" role="radio" aria-checked={selection.pkForm === form}
                      onClick={() => setSelection((p) => ({ ...p, pkForm: form }))}
                      className={`min-h-[64px] rounded-2xl border-2 px-4 py-3 text-left transition-all active:scale-[0.98] ${selection.pkForm === form ? 'border-blue-700 bg-blue-700 text-white shadow-md shadow-blue-200' : 'border-slate-200 bg-white hover:border-blue-400'}`}
                    >
                      <span className="block text-base font-black">{form === 'PP' ? 'Präsentationsprüfung' : 'Besondere Lernleistung'}</span>
                      <span className={`mt-0.5 block text-xs leading-snug ${selection.pkForm === form ? 'text-blue-100' : 'text-slate-500'}`}>
                        {form === 'PP' ? 'ca. 5 Seiten + Präsentation · Referenzfach darf kein PF sein' : 'ca. 20 Seiten + Gespräch · Referenzfach darf ein PF sein'}
                      </span>
                    </button>
                  ))}
                </div>

                <h3 className="mb-2 text-sm font-black text-slate-900">Referenzfach {selection.pkForm ? `(${selection.pkForm})` : ''}</h3>
                <div className="mb-5">
                  <SubjectGrid
                    selected={selection.pkRef}
                    onSelect={(id) => setSlot('pkRef', id)}
                    possible={selection.pkForm ? possibleFor('pkRef') : undefined}
                    excluded={selection.pkBez ? new Set([selection.pkBez]) : undefined}
                    compact
                  />
                </div>

                <h3 className="mb-1 text-sm font-black text-slate-900">Bezugsfach</h3>
                <p className="mb-2 text-xs text-slate-500">Jedes Fach, das mindestens 2 Halbjahre belegt wird – auch ein Prüfungsfach. Muss verschieden vom Referenzfach sein.</p>
                <SubjectGrid
                  selected={selection.pkBez}
                  onSelect={(id) => setSlot('pkBez', id)}
                  excluded={selection.pkRef ? new Set([selection.pkRef]) : undefined}
                  compact
                />
              </section>

              <section id="schritt3" className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-xl font-black text-slate-900">3 · Pflicht- &amp; Zusatzkurse</h2>
                <p className="mb-4 mt-1 text-sm leading-relaxed text-slate-600">
                  Die Engine ergänzt automatisch: Sportpraxis, EK Studium &amp; Beruf, Deutsch/Mathe/Fremdsprache/Naturwissenschaft nach deiner Zeile sowie die bedingten Pflichtkurse (Geschichte/PW, Physik/Chemie bei Biologie, Sport-Theorie). Hier wählst du nur die offenen Entscheidungen und freiwillige Zusatzkurse.
                </p>

                {plan.openRequirements.map((req) => (
                  <div key={req.key} className="mb-5 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3">
                    <p className="mb-2 text-sm font-bold leading-snug text-amber-950">{req.label}</p>
                    {req.hint && <p className="mb-2 text-xs text-amber-800">{req.hint}</p>}
                    <div className="flex flex-wrap gap-2">
                      {req.candidates.map((c) => {
                        const current = req.key === 'kf' ? extras.kfSubject : req.key === 'fs' ? extras.fsSubject : req.key === 'nw' ? extras.nwSubject : extras.phChSubject;
                        const active = current === c;
                        return (
                          <button
                            key={c} type="button"
                            onClick={() => setExtras((p) => ({ ...p, [req.key === 'kf' ? 'kfSubject' : req.key === 'fs' ? 'fsSubject' : req.key === 'nw' ? 'nwSubject' : 'phChSubject']: c }))}
                            className={`min-h-[48px] rounded-xl border px-4 py-2 text-sm font-bold transition-all active:scale-95 ${active ? 'border-blue-700 bg-blue-700 text-white shadow' : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400'}`}
                          >
                            {SUBJECTS[c].name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {!validation.complete && (
                  <p className="mb-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    Sobald deine Prüfungsfächer und die 5. PK vollständig sind und zu einer Emmy-Zeile passen, erscheinen hier die konkreten Pflichtkurse deiner Zeile.
                  </p>
                )}
                {validation.complete && !plan.rowId && (
                  <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
                    Aktuell passt die Kombination zu keiner Emmy-Zeile – deshalb kann ich die Pflichtkurse noch nicht bestimmen. Der Assistent (Tab „Hilfe“) zeigt dir die nächsten Zeilen und warum es nicht passt.
                  </p>
                )}

                <h3 className="mb-2 mt-6 text-sm font-black text-slate-900">Freiwillige Zusatz- &amp; Wahlkurse</h3>
                <p className="mb-3 text-xs leading-relaxed text-slate-500">
                  Zum Erreichen der Mindest-132 Stunden. Antippen fügt hinzu, erneutes Antippen entfernt. Informatik und weitere Fremdsprachen nur, wenn in Klasse 9/10 als WPU belegt.
                </p>
                <div className="flex flex-wrap gap-2">
                  {extraCandidates.map((c) => {
                    const active = extras.extras.some((e) => e.subject === c);
                    const isPf = ['lk1', 'lk2', 'pf3', 'pf4'].some((k) => selection[k as keyof SelectionState] === c);
                    return (
                      <button
                        key={c} type="button" onClick={() => toggleExtra(c)} disabled={isPf && c in SUBJECTS}
                        className={`min-h-[44px] rounded-full border px-3.5 py-2 text-[13px] font-bold transition-all active:scale-95 ${active ? 'border-blue-700 bg-blue-700 text-white shadow' : isPf && c in SUBJECTS ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'}`}
                      >
                        {active ? '✓ ' : '+ '}{subjectName(c as CourseId)}
                      </button>
                    );
                  })}
                </div>

                {extras.extras.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {extras.extras.map((e) => (
                      <li key={e.subject} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span className="text-sm font-bold text-slate-800">{subjectName(e.subject)}</span>
                        <span className="flex items-center gap-1.5">
                          {([2, 4] as const).map((n) => (
                            <button
                              key={n} type="button" onClick={() => setExtraSemesters(e.subject, n)}
                              className={`min-h-[36px] rounded-full px-3 text-xs font-black ${e.semesters === n ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300'}`}
                            >
                              {n} Halbjahre
                            </button>
                          ))}
                          <button type="button" onClick={() => toggleExtra(e.subject)} className="min-h-[36px] rounded-full px-2 text-sm font-black text-red-500" aria-label={`${subjectName(e.subject)} entfernen`}>×</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 flex flex-wrap gap-x-3 text-[11px] text-slate-400">
                  <span>Künstlerische Fächer: {KF_SUBJECTS.map((s) => SUBJECTS[s].name).join(' · ')}</span>
                  <span>Fremdsprachen: {FS_SUBJECTS.map((s) => SUBJECTS[s].name).join(' · ')}</span>
                  <span>Naturwissenschaften: {NW_SUBJECTS.map((s) => SUBJECTS[s].name).join(' · ')}</span>
                  <span>Aktuell gewählt: {pfSubjects(selection).map((s) => SUBJECTS[s].name).join(', ') || '—'}</span>
                </p>
              </section>

              {validation.complete && validation.isValid && (
                <div className="animate-fade-in rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-950">
                  <b>Gültige Wahl – Emmy-Zeile {plan.rowId}.</b> Im Plan unten siehst du die komplette Belegung inkl. Pflichtkursen und Stundenstand.
                </div>
              )}
              {validation.complete && !validation.isValid && (
                <div className="animate-fade-in rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
                  <b>Diese Kombination passt zu keiner Emmy-Zeile.</b>{' '}
                  {validation.violations.find((x) => x.code === 'PF_SWAP_HINT')?.message}{' '}
                  {validation.nearest[0] ? `Am nächsten ist Zeile ${validation.nearest[0].row.id}.` : ''}
                  {' '}<button type="button" className="font-bold text-blue-800 underline" onClick={() => setTab('chat')}>Assistent fragen →</button>
                </div>
              )}
            </div>

            <section id="schritt4" className={`${tab === 'plan' ? 'block' : 'hidden'} scroll-mt-36 lg:block`}>
              <h2 className="mb-1 text-xl font-black text-slate-900">4 · Dein Übersichtsplan</h2>
              <p className="mb-4 text-sm text-slate-600">So sieht deine komplette Belegung aus – analog zum offiziellen Formular, aber automatisch ausgefüllt und geprüft.</p>
              <PlanView plan={plan} onAddSuggestion={addSuggestion} />
            </section>
          </div>

          <aside className={`${tab === 'chat' ? 'block' : 'hidden'} lg:sticky lg:top-32 lg:block lg:h-[calc(100vh-10rem)]`}>
            <div className="h-[calc(100dvh-13rem)] lg:h-full">
              <ChatPanel context={{ selection, extras }} />
            </div>
            <div className="no-print mt-4 hidden rounded-2xl border border-blue-100 bg-blue-50 p-4 lg:block">
              <h4 className="mb-1 text-sm font-bold text-blue-900">Gut zu wissen</h4>
              <p className="text-xs leading-relaxed text-blue-800">
                Maßgeblich ist am Ende das Beratungsgespräch mit der Oberstufenkoordination. Diese App ersetzt es nicht – sie nimmt dir nur das Tabellen- und Formularwirrwarr ab.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/97 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden" aria-label="Hauptnavigation">
        <div className="safe-bottom grid grid-cols-3">
          {([
            ['wahl', '✎', 'Wahl'],
            ['plan', '▦', plan.rowId ? `Plan · ${plan.rowId}` : 'Plan'],
            ['chat', '💬', 'Hilfe'],
          ] as [MobileTab, string, string][]).map(([t, icon, label]) => (
            <button
              key={t} type="button" onClick={() => setTab(t)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${tab === t ? 'text-blue-700' : 'text-slate-500'}`}
              aria-current={tab === t ? 'page' : undefined}
            >
              <span className="text-lg leading-none" aria-hidden>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
