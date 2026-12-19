import { describe, it, expect } from 'vitest';
import { EMMY_ROWS } from './emmyTable';
import { validateSelection, matchingRows, globalViolations, possibleSubjects } from './validate';
import { buildPlan } from './plan';
import { EMPTY_SELECTION, EMPTY_EXTRAS } from './types';
import type { SelectionState } from './types';
import type { SubjectId } from './subjects';

const CANDIDATES: SubjectId[] = ['de', 'en', 'fr', 'la', 'es', 'mu', 'ku', 'ds', 'pw', 'ge', 'geo', 'phi', 'ma', 'ph', 'ch', 'bi', 'in', 'sp'];

/** Findet per Brute-Force eine konkrete gültige Belegung für eine Tabellenzeile (PP-Variante). */
function findAssignment(rowId: string): SelectionState | null {
  const row = EMMY_ROWS.find((r) => r.id === rowId)!;
  const pick = (list: SubjectId[], used: Set<SubjectId>) => list.filter((s) => !used.has(s));
  for (const lk1 of row.allowed.lk1) {
    for (const lk2 of row.allowed.lk2) {
      if (lk2 === lk1) continue;
      const used = new Set<SubjectId>([lk1, lk2]);
      for (const pf3 of pick(row.allowed.pf3, used)) {
        for (const pf4 of pick(row.allowed.pf4, new Set([...used, pf3]))) {
          const sel: SelectionState = { ...EMPTY_SELECTION, lk1, lk2, pf3, pf4, pkForm: 'PP' };
          for (const ref of row.allowed.pp) {
            if ([lk1, lk2, pf3, pf4].includes(ref)) continue;
            const cand = { ...sel, pkRef: ref };
            const res = validateSelection(cand);
            if (res.isValid && res.matches.some((m) => m.rowId === rowId)) return cand;
          }
        }
      }
    }
  }
  return null;
}

describe('Emmy-Tabelle (Datenintegrität)', () => {
  it('hat genau 112 Zeilen mit eindeutigen IDs', () => {
    expect(EMMY_ROWS).toHaveLength(112);
    expect(new Set(EMMY_ROWS.map((r) => r.id)).size).toBe(112);
  });

  it('enthält keine Russisch-Belegungen und nur bekannte Fächer', () => {
    for (const r of EMMY_ROWS) {
      for (const list of Object.values(r.allowed)) {
        expect(list).not.toContain('ru');
        for (const s of list) expect(CANDIDATES).toContain(s);
      }
    }
  });

  it('jede Zeile hat mindestens eine konkret gültige PP-Belegung', () => {
    const missing: string[] = [];
    for (const r of EMMY_ROWS) {
      if (!findAssignment(r.id)) missing.push(r.id);
    }
    expect(missing).toEqual([]);
  });
});

describe('Beispiel 27a aus der Infoveranstaltung 2025', () => {
  const sel: SelectionState = {
    lk1: 'ma', lk2: 'ph', pf3: 'en', pf4: 'geo',
    pkForm: 'PP', pkRef: 'sp', pkBez: 'ph',
  };

  it('wird als Zeile 27a erkannt', () => {
    const res = validateSelection(sel);
    expect(res.isValid).toBe(true);
    expect(res.matches.map((m) => m.rowId)).toContain('27a');
  });

  it('LK-Reihenfolge ist egal', () => {
    const res = validateSelection({ ...sel, lk1: 'ph', lk2: 'ma' });
    expect(res.isValid).toBe(true);
    expect(res.matches.map((m) => m.rowId)).toContain('27a');
  });

  it('Plan enthält Geschichte Q3/Q4, Sport-Theorie und EK Studium & Beruf', () => {
    const plan = buildPlan(sel, { ...EMPTY_EXTRAS, kfSubject: 'ds' });
    expect(plan.rowId).toBe('27a');
    const ge = plan.courses.find((c) => c.id === 'ge');
    expect(ge?.semesters).toEqual(['Q3', 'Q4']);
    const theo = plan.courses.find((c) => c.id === 'sportTheorie');
    expect(theo).toBeTruthy();
    expect(theo?.semesters).toEqual(['Q3', 'Q4']);
    const ek = plan.courses.find((c) => c.id === 'ekSub');
    expect(ek?.semesters).toEqual(['Q1', 'Q2']);
    expect(plan.totalHours).toBeGreaterThan(0);
  });
});

describe('Rollen und Formen', () => {
  it('PF3/PF4-Tausch führt zur Partnerzeile oder liefert einen Tausch-Hinweis', () => {
    // 1a: En/De LK, AFII als 3.PF, Ma als 4.PF; vertauscht -> 1f
    const a: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'de', pf3: 'pw', pf4: 'ma', pkForm: 'BLL', pkRef: 'en' };
    const ra = validateSelection(a);
    expect(ra.matches.map((m) => m.rowId)).toContain('1a');

    const b: SelectionState = { ...a, pf3: 'ma', pf4: 'pw' };
    const rb = validateSelection(b);
    expect(rb.isValid || rb.violations.some((v) => v.code === 'PF_SWAP_HINT')).toBe(true);
  });

  it('Philosophie ist kein AF-II-LK in der Emmy-Tabelle', () => {
    const sel: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'phi', pf3: 'de', pf4: 'ma', pkForm: 'BLL', pkRef: 'en' };
    expect(validateSelection(sel).isValid).toBe(false);
  });

  it('PP-Referenz darf kein Prüfungsfach sein, BLL-Referenz schon', () => {
    const base: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'de', pf3: 'pw', pf4: 'ma' };
    const pp = validateSelection({ ...base, pkForm: 'PP', pkRef: 'ma' });
    expect(pp.violations.some((v) => v.code === 'PP_REF_IS_PF')).toBe(true);

    const bllSel: SelectionState = { ...base, pkForm: 'BLL', pkRef: 'ma' };
    const bll = validateSelection(bllSel);
    // BLL-Referenz darf ein Prüfungsfach (hier 4. PF Ma) sein -> Zeile 1a (BLL: alle, auch PF)
    expect(bll.violations.some((v) => v.code === 'PP_REF_IS_PF')).toBe(false);
    expect(bll.matches.map((m) => m.rowId)).toContain('1a');
  });

  it('„muss verschieden“-Constraint (12a): PF4 = PP-Referenz ist ungültig (PP), als BLL erlaubt', () => {
    const base: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'pw', pf3: 'ma', pf4: 'ge' };
    const pp = validateSelection({ ...base, pkForm: 'PP', pkRef: 'ge' });
    expect(pp.matches.map((m) => m.rowId)).not.toContain('12a');
    const bll = validateSelection({ ...base, pkForm: 'BLL', pkRef: 'ge' });
    expect(bll.matches.map((m) => m.rowId)).toContain('12a');
  });
});

describe('Globale Regeln', () => {
  it('zwei künstlerische Fächer als PF sind ungültig', () => {
    const sel: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'de', pf3: 'mu', pf4: 'ku', pkForm: 'BLL', pkRef: 'ma' };
    expect(globalViolations(sel).some((v) => v.code === 'AT_MOST_ONE_KF_SP')).toBe(true);
  });

  it('fehlende AF-Abdeckung wird gemeldet', () => {
    const sel: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'de', pf3: 'fr', pf4: 'es', pkForm: 'BLL', pkRef: 'la' };
    expect(globalViolations(sel).some((v) => v.code === 'AF_COVERAGE')).toBe(true);
  });
});

describe('Diagnose für ungültige Wahlen', () => {
  it('liefert die nächste Zeile mit Begründung', () => {
    const sel: SelectionState = { ...EMPTY_SELECTION, lk1: 'en', lk2: 'de', pf3: 'phi', pf4: 'ma', pkForm: 'BLL', pkRef: 'en' };
    const res = validateSelection(sel);
    expect(res.isValid).toBe(false);
    expect(res.nearest.length).toBeGreaterThan(0);
    expect(res.nearest[0].mismatches.length).toBeGreaterThan(0);
  });
});

describe('LK-Tausch-Invarianz (alle Zeilen)', () => {
  it('vertauschte LKs ergeben für jede Zeile dieselbe Zeilen-ID', () => {
    const failures: string[] = [];
    for (const r of EMMY_ROWS) {
      const a = findAssignment(r.id);
      if (!a) continue;
      const swapped: SelectionState = { ...a, lk1: a.lk2, lk2: a.lk1 };
      const res = validateSelection(swapped);
      if (!res.isValid || !res.matches.some((m) => m.rowId === r.id)) failures.push(r.id);
    }
    expect(failures).toEqual([]);
  });
});

describe('Pflicht-Semester (PW als PF, Geschichte Q3/Q4)', () => {
  const pwPf: SelectionState = { lk1: 'en', lk2: 'de', pf3: 'pw', pf4: 'ma', pkForm: 'BLL', pkRef: 'en', pkBez: 'ma' };

  it('PW als 3. PF ist automatisch 4-semestrig', () => {
    const plan = buildPlan(pwPf, EMPTY_EXTRAS);
    const pw = plan.courses.find((c) => c.id === 'pw');
    expect(pw?.semesters).toEqual(['Q1', 'Q2', 'Q3', 'Q4']);
    expect(pw?.kind).toBe('PF3');
  });

  it('Geschichte-Pflicht liegt exakt in Q3/Q4', () => {
    const plan = buildPlan(pwPf, EMPTY_EXTRAS);
    const ge = plan.courses.find((c) => c.id === 'ge');
    expect(ge?.semesters).toEqual(['Q3', 'Q4']);
  });

  it('Geschichte als Bezugsfach verlängert die Q3/Q4-Pflicht nicht auf 4 Halbjahre', () => {
    const plan = buildPlan({ ...pwPf, pkBez: 'ge' }, EMPTY_EXTRAS);
    const ge = plan.courses.find((c) => c.id === 'ge');
    expect(ge?.semesters).toEqual(['Q3', 'Q4']);
  });
});

describe('possibleSubjects (White-Screen-Regression)', () => {
  it('liefert für pkBez alle Fächer außer dem Referenzfach, ohne zu crashen', () => {
    const sel: SelectionState = { lk1: 'ma', lk2: 'ph', pf3: 'en', pf4: 'geo', pkForm: 'PP', pkRef: 'sp', pkBez: '' };
    const bez = possibleSubjects(sel, 'pkBez');
    expect(bez.has('sp')).toBe(false);
    expect(bez.has('de')).toBe(true);
    expect(bez.size).toBe(17);
  });

  it('crasht für keinen Slot', () => {
    const sel: SelectionState = { lk1: 'ma', lk2: 'ph', pf3: 'en', pf4: 'geo', pkForm: 'PP', pkRef: 'sp', pkBez: 'ph' };
    for (const slot of ['lk1', 'lk2', 'pf3', 'pf4', 'pkRef', 'pkBez']) {
      expect(() => possibleSubjects(sel, slot)).not.toThrow();
    }
  });
});

describe('matchingRows (UI-Filterbasis)', () => {
  it('liefert die Teilkandidaten für eine Teila uswahl', () => {
    const rows = matchingRows({ ...EMPTY_SELECTION, lk1: 'en', lk2: 'de' });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((m) => m.row.allowed.lk1.includes('en') || m.row.allowed.lk2.includes('en'))).toBe(true);
  });
});

describe('PDF-Export (echtes Formular)', () => {
  it('erzeugt eine gefüllte PDF mit großer Wahl (inkl. Zusatzkurse)', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { exportFilledPlan } = await import('../export/fillUebersichtsplan');
    const sel: SelectionState = { lk1: 'en', lk2: 'de', pf3: 'fr', pf4: 'pw', pkForm: 'PP', pkRef: 'in', pkBez: 'geo' };
    const extras = {
      ...EMPTY_EXTRAS,
      kfSubject: 'mu' as SubjectId,
      extras: [
        { subject: 'enZ' as const, semesters: 4 as const, start: 'Q1' as const },
        { subject: 'geoZ' as const, semesters: 2 as const, start: 'Q3' as const },
        { subject: 'muZ' as const, semesters: 2 as const, start: 'Q1' as const },
        { subject: 'bioZ' as const, semesters: 2 as const, start: 'Q3' as const },
        { subject: 'in' as const, semesters: 4 as const, start: 'Q1' as const },
        { subject: 'la' as const, semesters: 4 as const, start: 'Q1' as const },
      ],
    };
    const plan = buildPlan(sel, extras);
    const tplPath = path.resolve(process.cwd(), 'public/templates/uebersichtsplan.pdf');
    const bytes = fs.readFileSync(tplPath);
    const blob = await exportFilledPlan(plan, sel, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(blob.size).toBeGreaterThan(10000);
    expect(blob.type).toBe('application/pdf');
    fs.writeFileSync('/tmp/emmy/export-test.pdf', Buffer.from(await blob.arrayBuffer()));
  }, 60000);
});

describe('QA-Regressionen (Launch-Audit)', () => {
  it('KF-Pflicht gilt als erfüllt, wenn das Kunstfach Bezugsfach ist', () => {
    const sel: SelectionState = { lk1: 'en', lk2: 'de', pf3: 'pw', pf4: 'ma', pkForm: 'BLL', pkRef: 'en', pkBez: 'mu' };
    const plan = buildPlan(sel, EMPTY_EXTRAS);
    expect(plan.openRequirements.some((o) => o.key === 'kf')).toBe(false);
  });

  it('plan.valid ist falsch unter 132 Stunden', () => {
    const sel: SelectionState = { lk1: 'en', lk2: 'de', pf3: 'pw', pf4: 'ma', pkForm: 'BLL', pkRef: 'en', pkBez: 'ma' };
    const plan = buildPlan(sel, { ...EMPTY_EXTRAS, kfSubject: 'mu' });
    expect(plan.totalHours).toBeLessThan(132);
    expect(plan.valid).toBe(false);
  });

  it('Vorschläge überschießen die 138er-Grenze nicht', () => {
    const sel: SelectionState = { lk1: 'ma', lk2: 'ph', pf3: 'en', pf4: 'geo', pkForm: 'PP', pkRef: 'sp', pkBez: 'ph' };
    const plan = buildPlan(sel, { ...EMPTY_EXTRAS, kfSubject: 'ds' });
    const withSugg = plan.suggestions.reduce((sum, s) => sum + s.semesters * 3, 0);
    expect(plan.totalHours + withSugg).toBeLessThanOrEqual(138);
  });

  it('2-semestrige Extras weiten eine Pflichtbelegung nicht still auf 4 Halbjahre', () => {
    const sel: SelectionState = { lk1: 'en', lk2: 'de', pf3: 'pw', pf4: 'ma', pkForm: 'BLL', pkRef: 'en', pkBez: 'ma' };
    const plan = buildPlan(sel, { ...EMPTY_EXTRAS, extras: [{ subject: 'ge', semesters: 2, start: 'Q1' }] });
    const ge = plan.courses.find((c) => c.id === 'ge');
    expect(ge?.semesters).toEqual(['Q3', 'Q4']);
  });
});
