import { EMMY_ROWS } from './emmyTable';
import { SUBJECTS, SUBJECT_LIST, CORE_SUBJECTS, KF_SUBJECTS } from './subjects';
import type { SubjectId } from './subjects';
import type {
  EmmyRow, SelectionState, ValidationResult, Violation, RowMatch, NearestRow, SlotMismatch, PkForm,
} from './types';

export const SLOT_LABELS: Record<string, string> = {
  lk1: '1. Leistungskurs',
  lk2: '2. Leistungskurs',
  lkPair: 'Leistungskurse',
  pf3: '3. Prüfungsfach (schriftlich)',
  pf4: '4. Prüfungsfach (mündlich)',
  pp: '5. PK – Referenzfach (PP)',
  bll: '5. PK – Referenzfach (BLL)',
  pkRef: '5. PK – Referenzfach',
  pkBez: '5. PK – Bezugsfach',
};

export function pfSubjects(sel: SelectionState): SubjectId[] {
  return [sel.lk1, sel.lk2, sel.pf3, sel.pf4].filter(Boolean) as SubjectId[];
}

/** Prüft die paarweisen „muss verschieden“-Constraints einer Zeile. */
function differentFromOk(row: EmmyRow, sel: SelectionState): boolean {
  const val: Record<string, SubjectId | ''> = {
    lk1: sel.lk1, lk2: sel.lk2, pf3: sel.pf3, pf4: sel.pf4, pp: sel.pkRef, bll: sel.pkRef,
  };
  for (const [a, b] of row.differentFrom) {
    // Constraints mit PP-Bezug gelten nur für die PP-Form (BLL darf ein PF-Fach sein).
    if ((a === 'pp' || b === 'pp') && sel.pkForm !== 'PP') continue;
    if (val[a] && val[a] === val[b]) return false;
  }
  return true;
}

function rowAllows(row: EmmyRow, sel: SelectionState, lkAssignment: 'direct' | 'swapped'): boolean {
  const lk1 = lkAssignment === 'direct' ? sel.lk1 : sel.lk2;
  const lk2 = lkAssignment === 'direct' ? sel.lk2 : sel.lk1;
  if (lk1 && !row.allowed.lk1.includes(lk1 as SubjectId)) return false;
  if (lk2 && !row.allowed.lk2.includes(lk2 as SubjectId)) return false;
  if (sel.pf3 && !row.allowed.pf3.includes(sel.pf3)) return false;
  if (sel.pf4 && !row.allowed.pf4.includes(sel.pf4)) return false;
  if (sel.pkRef && sel.pkForm) {
    const list = sel.pkForm === 'PP' ? row.allowed.pp : row.allowed.bll;
    if (!list.includes(sel.pkRef)) return false;
  }
  return differentFromOk(row, sel);
}

/**
 * Zeilen, die zur (ggf. teilweisen) Auswahl passen. LKs werden als ungeordnetes
 * Paar behandelt: beide Zuordnungen werden geprüft.
 */
export function matchingRows(sel: SelectionState): RowMatch[] {
  const out: RowMatch[] = [];
  for (const row of EMMY_ROWS) {
    if (rowAllows(row, sel, 'direct')) out.push({ row, rowId: row.id, lkAssignment: 'direct' });
    else if (rowAllows(row, sel, 'swapped')) out.push({ row, rowId: row.id, lkAssignment: 'swapped' });
  }
  return out;
}

export function isComplete(sel: SelectionState): boolean {
  return Boolean(sel.lk1 && sel.lk2 && sel.pf3 && sel.pf4 && sel.pkForm && sel.pkRef);
}

/** Sachliche Verstöße unabhängig von der Tabellenzeile. */
export function globalViolations(sel: SelectionState): Violation[] {
  const v: Violation[] = [];
  const pfs = pfSubjects(sel);
  // Doppelte Fächer
  const seen = new Set<string>();
  for (const s of pfs) {
    if (seen.has(s)) {
      v.push({
        code: 'DUPLICATE', message: `${SUBJECTS[s].name} ist mehrfach gewählt.`,
        detail: 'Jedes Fach darf nur einmal Prüfungsfach sein (zwei verschiedene Naturwissenschaften sind möglich, dasselbe Fach nicht zweimal).',
      });
    }
    seen.add(s);
  }
  const complete = pfs.length === 4;
  if (complete) {
    // Kernfächer: mindestens zwei Kernfach-Schülerfächer unter PF 1-4
    const coreCount = pfs.filter((s) => CORE_SUBJECTS.includes(s)).length;
    if (coreCount < 2) {
      v.push({
        code: 'CORE',
        message: 'Mindestens zwei Kernfächer (Deutsch, Mathematik, Englisch oder 2. Fremdsprache) müssen unter den ersten vier Prüfungsfächern sein.',
        detail: `Aktuell sind es ${coreCount}.`,
      });
    }
    // Max. ein Fach aus Mu/Ku/Ds/Sp unter PF 1-4 (§ 23 Abs. 6 VO-GO)
    const kunstSport = pfs.filter((s) => KF_SUBJECTS.includes(s) || s === 'sp');
    if (kunstSport.length > 1) {
      v.push({
        code: 'AT_MOST_ONE_KF_SP',
        message: 'Unter den ersten vier Prüfungsfächern darf sich nur eines der Fächer Musik, Bildende Kunst, Darstellendes Spiel oder Sport befinden.',
        detail: `Gewählt: ${kunstSport.map((s) => SUBJECTS[s].name).join(', ')}.`,
      });
    }
    // Aufgabenfeld-Abdeckung (PF + PK-Referenz)
    if (sel.pkRef) {
      const afs = new Set<string>();
      for (const s of [...pfs, sel.pkRef]) {
        const af = SUBJECTS[s].af;
        if (af) afs.add(af);
      }
      const missing = ['I', 'II', 'III'].filter((a) => !afs.has(a));
      if (missing.length) {
        v.push({
          code: 'AF_COVERAGE',
          message: `Aufgabenfeld ${missing.join(' und ')} ist durch die Prüfungsfächer und das Referenzfach der 5. PK nicht abgedeckt.`,
          detail: 'Jedes Aufgabenfeld muss mindestens einmal vertreten sein.',
        });
      }
    }
    // PP-Referenz darf kein 1.-4. PF sein; BLL-Referenz muss 4-semestrig belegt sein (Planstufe)
    if (sel.pkForm === 'PP' && sel.pkRef && pfs.includes(sel.pkRef)) {
      v.push({
        code: 'PP_REF_IS_PF',
        message: 'Bei einer Präsentationsprüfung (PP) darf das Referenzfach kein 1. bis 4. Prüfungsfach sein.',
        detail: 'Wähle für PP ein anderes Fach oder stelle auf BLL um (dort ist ein Prüfungsfach als Referenzfach erlaubt).',
      });
    }
  }
  if (sel.pkBez && sel.pkRef && sel.pkBez === sel.pkRef) {
    v.push({
      code: 'PK_BEZ_EQ_REF',
      message: 'Bezugsfach und Referenzfach müssen verschieden sein (die 5. PK ist fachübergreifend).',
    });
  }
  return v;
}

/** Nächste Zeilen auch für eine noch unvollständige Auswahl (für Erklärungen im Flow). */
export function nearestForPartial(sel: SelectionState, limit = 3): NearestRow[] {
  return nearestRows(sel, limit);
}

function nearestRows(sel: SelectionState, limit = 3): NearestRow[] {
  const scored: NearestRow[] = [];
  for (const row of EMMY_ROWS) {
    const mismatches: SlotMismatch[] = [];
    const lkOkDirect = (!sel.lk1 || row.allowed.lk1.includes(sel.lk1)) && (!sel.lk2 || row.allowed.lk2.includes(sel.lk2));
    const lkOkSwapped = (!sel.lk1 || row.allowed.lk2.includes(sel.lk1)) && (!sel.lk2 || row.allowed.lk1.includes(sel.lk2));
    if (sel.lk1 && sel.lk2 && !lkOkDirect && !lkOkSwapped) {
      mismatches.push({
        slot: 'lkPair', label: SLOT_LABELS.lkPair,
        actual: `${SUBJECTS[sel.lk1].name} + ${SUBJECTS[sel.lk2].name}`,
        allowed: [...new Set([...row.allowed.lk1, ...row.allowed.lk2])],
      });
    } else if ((sel.lk1 && !sel.lk2 && !lkOkDirect && !lkOkSwapped) || (sel.lk2 && !sel.lk1 && !lkOkDirect && !lkOkSwapped)) {
      const only = (sel.lk1 ?? sel.lk2) as SubjectId;
      mismatches.push({
        slot: 'lkPair', label: SLOT_LABELS.lkPair,
        actual: SUBJECTS[only].name,
        allowed: [...new Set([...row.allowed.lk1, ...row.allowed.lk2])],
      });
    }
    if (sel.pf3 && !row.allowed.pf3.includes(sel.pf3)) {
      mismatches.push({ slot: 'pf3', label: SLOT_LABELS.pf3, actual: SUBJECTS[sel.pf3 as SubjectId].name, allowed: row.allowed.pf3 });
    }
    if (sel.pf4 && !row.allowed.pf4.includes(sel.pf4)) {
      mismatches.push({ slot: 'pf4', label: SLOT_LABELS.pf4, actual: SUBJECTS[sel.pf4 as SubjectId].name, allowed: row.allowed.pf4 });
    }
    if (sel.pkRef && sel.pkForm) {
      const list = sel.pkForm === 'PP' ? row.allowed.pp : row.allowed.bll;
      if (!list.includes(sel.pkRef)) {
        mismatches.push({
          slot: sel.pkForm === 'PP' ? 'pp' : 'bll',
          label: SLOT_LABELS.pkRef, actual: SUBJECTS[sel.pkRef].name, allowed: list,
        });
      }
    }
    scored.push({ row, score: mismatches.length, mismatches });
  }
  return scored
    .filter((n) => n.score > 0)
    .sort((a, b) => a.score - b.score || (parseInt(a.row.id, 10) - parseInt(b.row.id, 10)) || a.row.id.localeCompare(b.row.id))
    .slice(0, limit);
}

const SWAP_HINT_SLOTS: Record<string, string> = {
  pf3: 'pf4', pf4: 'pf3',
};

export function validateSelection(sel: SelectionState): ValidationResult {
  const violations: Violation[] = [];
  const complete = isComplete(sel);

  const missing: [keyof SelectionState, string][] = [
    ['lk1', '1. Leistungskurs'], ['lk2', '2. Leistungskurs'],
    ['pf3', '3. Prüfungsfach'], ['pf4', '4. Prüfungsfach'],
    ['pkForm', 'Form der 5. PK (PP oder BLL)'], ['pkRef', 'Referenzfach der 5. PK'],
  ];
  for (const [k, label] of missing) {
    if (!sel[k]) violations.push({ code: 'MISSING', slot: k, message: `${label} fehlt noch.` });
  }

  violations.push(...globalViolations(sel));

  const matches = complete ? matchingRows(sel) : [];
  let nearest: NearestRow[] = [];
  if (complete && matches.length === 0) {
    nearest = nearestRows(sel);
    // Tausch-Hinweis: Passt die Wahl mit vertauschten PF3/PF4?
    const swappedSel: SelectionState = { ...sel, pf3: sel.pf4, pf4: sel.pf3 };
    const swappedMatches = matchingRows(swappedSel);
    if (swappedMatches.length) {
      violations.push({
        code: 'PF_SWAP_HINT',
        message: `Mit vertauschten Plätzen (3. PF = ${SUBJECTS[sel.pf4 as SubjectId].name}, 4. PF = ${SUBJECTS[sel.pf3 as SubjectId].name}) passt deine Wahl zur Zeile ${swappedMatches[0].rowId}.`,
        detail: '3. und 4. Prüfungsfach haben feste Rollen (schriftlich/mündlich) – die Emmy-Tabelle ist hier fast immer symmetrisch.',
      });
    }
    if (!violations.some((x) => x.code === 'PF_SWAP_HINT')) {
      const n = nearest[0];
      if (n) {
        violations.push({
          code: 'NO_ROW',
          message: `Keine Emmy-Zeile passt zu dieser Kombination. Am nächsten ist Zeile ${n.row.id}.`,
          detail: n.mismatches.map((m) => `${m.label}: „${m.actual}“ ist in Zeile ${n.row.id} nicht erlaubt.`).join(' '),
        });
      }
    }
  }

  const isValid = complete && matches.length > 0 && violations.filter((x) => x.code !== 'MISSING').length === 0;
  return { complete, matches, violations, nearest, isValid };
}

/** Fächer, die in einem Slot überhaupt noch zu einer passenden Zeile führen können. */
export function possibleSubjects(sel: SelectionState, slot: string): Set<SubjectId> {
  const rows = matchingRows(sel);
  // Für die LK-Slots ist das Paar ungeordnet: beide Spalten zusammenfassen.
  if (slot === 'lk1' || slot === 'lk2') {
    const s = new Set<SubjectId>();
    for (const m of rows) { m.row.allowed.lk1.forEach((x) => s.add(x)); m.row.allowed.lk2.forEach((x) => s.add(x)); }
    return s;
  }
  if (slot === 'pkRef') {
    const s = new Set<SubjectId>();
    for (const m of rows) {
      (sel.pkForm === 'BLL' ? m.row.allowed.bll : m.row.allowed.pp).forEach((x) => s.add(x));
    }
    return s;
  }
  if (slot === 'pkBez') {
    // Bezugsfach: jedes Fach außer dem Referenzfach (Planstufe stellt mind. 2 Halbjahre sicher).
    return new Set(SUBJECT_LIST.filter((s) => s !== sel.pkRef));
  }
  if (slot !== 'pf3' && slot !== 'pf4') return new Set(SUBJECT_LIST);
  const key = slot as 'pf3' | 'pf4';
  const s = new Set<SubjectId>();
  for (const m of rows) m.row.allowed[key].forEach((x) => s.add(x));
  return s;
}

export function allowedText(list: SubjectId[]): string {
  if (!list.length) return '—';
  if (list.length > 6) return `${list.slice(0, 6).map((s) => SUBJECTS[s].name).join(', ')} … (${list.length} Fächer)`;
  return list.map((s) => SUBJECTS[s].name).join(', ');
}

export { SWAP_HINT_SLOTS };
