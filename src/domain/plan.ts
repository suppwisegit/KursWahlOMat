import { SUBJECTS, FS_SUBJECTS, NW_SUBJECTS, KF_SUBJECTS, PSEUDO_COURSES, subjectName } from './subjects';
import type { SubjectId, CourseId } from './subjects';
import { matchingRows, validateSelection } from './validate';
import type {
  SelectionState, PlanResult, PlanCourse, PlanExtras, ExtraCourse, Semester, Violation, OpenRequirement,
} from './types';

const ALL4: Semester[] = ['Q1', 'Q2', 'Q3', 'Q4'];
const FIRST2: Semester[] = ['Q1', 'Q2'];
const LAST2: Semester[] = ['Q3', 'Q4'];

interface Accum {
  id: CourseId;
  kind: PlanCourse['kind'];
  hoursPerWeek: number;
  semesters: Set<Semester>;
  reasons: string[];
}

class CourseAccumulator {
  private map = new Map<CourseId, Accum>();
  add(id: CourseId, semesters: Semester[], kind: PlanCourse['kind'], hoursPerWeek: number, reason: string) {
    let a = this.map.get(id);
    if (!a) {
      a = { id, kind, hoursPerWeek, semesters: new Set(), reasons: [] };
      this.map.set(id, a);
    }
    semesters.forEach((s) => a!.semesters.add(s));
    if (!a.reasons.includes(reason)) a.reasons.push(reason);
    // Härtere Kursart gewinnt (LK > PF > PK > Pflicht > Zusatz)
    const rank: Record<string, number> = { LK: 5, PF3: 4, PF4: 4, PK_REF: 3, PK_BEZ: 2, EK: 1, PFLICHT: 1, ZUSATZ: 0 };
    if ((rank[kind] ?? 0) > (rank[a.kind] ?? 0)) a.kind = kind;
    if (kind === 'LK') a.hoursPerWeek = 5;
  }
  has(id: CourseId): boolean { return this.map.has(id); }
  semCount(id: CourseId): number { return this.map.get(id)?.semesters.size ?? 0; }
  semestersOf(id: CourseId): Semester[] { return [...(this.map.get(id)?.semesters ?? [])]; }
  list(): PlanCourse[] {
    return [...this.map.values()].map((a) => ({
      id: a.id,
      name: subjectName(a.id),
      kind: a.kind,
      semesters: ALL4.filter((s) => a.semesters.has(s)),
      hoursPerWeek: a.hoursPerWeek,
      reason: a.reasons.join(' '),
    }));
  }
}

function placementFor2(subject: SubjectId | CourseId, reason: string): Semester[] {
  if (subject === 'ge' || subject === 'pw') return LAST2;
  if (subject === 'sportTheorie') return LAST2;
  if (subject === 'ekSub') return FIRST2;
  if (reason.includes('Bezugsfach')) return FIRST2;
  return FIRST2;
}

export function buildPlan(sel: SelectionState, extras: PlanExtras): PlanResult {
  const acc = new CourseAccumulator();
  const violations: Violation[] = [];
  const open: OpenRequirement[] = [];
  const matches = matchingRows(sel);
  const row = matches[0]?.row ?? null;
  const rowIds = [...new Set(matches.map((m) => m.rowId))];

  const validation = validateSelection(sel);

  const addSubj = (id: SubjectId, sem: Semester[], kind: PlanCourse['kind'], reason: string, hw = 3) =>
    acc.add(id, sem, kind, hw, reason);

  if (sel.lk1) addSubj(sel.lk1, ALL4, 'LK', 'Leistungskurs (5 Std., 4 Halbjahre).', 5);
  if (sel.lk2) addSubj(sel.lk2, ALL4, 'LK', 'Leistungskurs (5 Std., 4 Halbjahre).', 5);
  if (sel.pf3) addSubj(sel.pf3, ALL4, 'PF3', '3. Prüfungsfach, schriftlich.', 3);
  if (sel.pf4) addSubj(sel.pf4, ALL4, 'PF4', '4. Prüfungsfach, mündlich.', 3);

  if (sel.pkRef) {
    addSubj(sel.pkRef, ALL4, 'PK_REF', `Referenzfach der 5. PK (${sel.pkForm ?? 'PP/BLL'}), durchgehend belegt.`, 3);
    if (sel.pkForm === 'PP' && SUBJECTS[sel.pkRef].id === 'sp') {
      // Sport als PK-Referenz: Sport-Theorie nötig
    }
  }
  // Bezugsfach wird weiter unten (nach allen Pflichtregeln) angewendet,
  // damit z. B. Geschichte als Pflicht in Q3/Q4 das Bezugsfach bereits erfüllt
  // und nicht zusätzlich Q1/Q2 dazukommen.

  // Sportpraxis immer (4 Halbjahre, 2 Std.)
  acc.add('sp', ALL4, 'PFLICHT', 2, 'Sportpraxis ist Pflicht (4 Halbjahre, 2 Std./Woche).');
  // Sport-Theorie bei Sport als 4. PF oder PK-Referenz (bei 3. PF: als PF-Theorie 4 Halbjahre)
  if (sel.pf4 === 'sp' || sel.pkRef === 'sp') {
    acc.add('sportTheorie', LAST2, 'PFLICHT', 3, 'Sport-Theorie in Klasse 12, weil Sport 4. Prüfungsfach oder Referenzfach der 5. PK ist.');
  } else if (sel.pf3 === 'sp') {
    acc.add('sportTheorie', ALL4, 'PFLICHT', 3, 'Sport-Theorie als Teil des 3. Prüfungsfachs Sport.');
  }

  // EK Studium und Beruf (2 Halbjahre)
  acc.add('ekSub', FIRST2, 'EK', 3, 'Ergänzungskurs „Studium und Beruf“ (2 Halbjahre).');

  if (row) {
    const p = row.pflicht;
    const pfSubjects = [sel.lk1, sel.lk2, sel.pf3, sel.pf4].filter(Boolean) as SubjectId[];

    // Deutsch / Mathematik Pflicht (Spalten 6 und 10)
    if (p.de === '4' && acc.semCount('de') < 4) addSubj('de', ALL4, 'PFLICHT', 'Pflichtgrundkurs Deutsch (4 Halbjahre).');
    if (p.ma === '4' && acc.semCount('ma') < 4) addSubj('ma', ALL4, 'PFLICHT', 'Pflichtgrundkurs Mathematik (4 Halbjahre).');

    // Fremdsprache 4 (Spalte 8): erfüllt, wenn irgendein FS-Fach 4-semestrig belegt ist
    if (p.fs === '4') {
      const satisfied = FS_SUBJECTS.some((s) => acc.semCount(s) >= 4)
        || extras.extras.some((e) => FS_SUBJECTS.includes(e.subject as SubjectId) && e.semesters === 4);
      if (!satisfied) {
        if (extras.fsSubject) addSubj(extras.fsSubject, ALL4, 'PFLICHT', 'Pflicht: eine Fremdsprache (4 Halbjahre).');
        else open.push({ key: 'fs', label: 'Eine Fremdsprache muss 4 Halbjahre belegt werden.', candidates: FS_SUBJECTS.filter((s) => !pfSubjects.includes(s)) });
      }
    }

    // Naturwissenschaft 4 (Spalte 11)
    let nw4Subject: SubjectId | '' = '';
    if (p.nw === '4') {
      const existing = NW_SUBJECTS.find((s) => acc.semCount(s) >= 4)
        ?? extras.extras.find((e) => NW_SUBJECTS.includes(e.subject as SubjectId) && e.semesters === 4)?.subject as SubjectId | undefined;
      if (existing) nw4Subject = existing;
      else if (extras.nwSubject) { addSubj(extras.nwSubject, ALL4, 'PFLICHT', 'Pflicht: eine Naturwissenschaft (4 Halbjahre).'); nw4Subject = extras.nwSubject; }
      else open.push({ key: 'nw', label: 'Eine Naturwissenschaft (Physik, Chemie oder Biologie) muss 4 Halbjahre belegt werden.', candidates: NW_SUBJECTS.filter((s) => !pfSubjects.includes(s)) });
    } else {
      nw4Subject = (NW_SUBJECTS.find((s) => acc.semCount(s) >= 4) ?? '') as SubjectId | '';
    }

    // Künstlerisches Fach (Spalte 7): mind. 2; als PF/PK-Referenz 4 Halbjahre
    {
      let kf: SubjectId | '' = extras.kfSubject;
      if (!kf) {
        const existing = [...KF_SUBJECTS].find((s) => acc.semCount(s) >= 2);
        const pfKf = KF_SUBJECTS.find((s) => pfSubjects.includes(s) || s === sel.pkRef);
        const extraKf = extras.extras.find((e) => KF_SUBJECTS.includes(e.subject as SubjectId))?.subject as SubjectId | undefined;
        const bezKf = sel.pkBez && KF_SUBJECTS.includes(sel.pkBez) ? sel.pkBez : undefined;
        kf = pfKf ?? existing ?? extraKf ?? bezKf ?? '';
      }
      if (kf) {
        const needs4 = pfSubjects.includes(kf) || kf === sel.pkRef;
        if (needs4) addSubj(kf, ALL4, 'PFLICHT', 'Künstlerisches Fach als Prüfungs-/Referenzfach (4 Halbjahre).');
        else if (acc.semCount(kf) < 2) addSubj(kf, FIRST2, 'PFLICHT', 'Künstlerisches Fach (mind. 2 Halbjahre).');
      } else {
        open.push({
          key: 'kf', label: 'Ein künstlerisches Fach (Musik, Bildende Kunst oder Darstellendes Spiel) muss belegt werden.',
          candidates: KF_SUBJECTS, hint: 'Darstellendes Spiel nur mit durchgehendem Besuch der AG in Klasse 10.',
        });
      }
    }

    // Ge/Pw (Spalte 9, bedingt)
    {
      const geIsPfOrRef = sel.pf3 === 'ge' || sel.pf4 === 'ge' || sel.lk1 === 'ge' || sel.lk2 === 'ge' || sel.pkRef === 'ge';
      const af2Subjects = ['pw', 'ge', 'geo', 'phi'] as SubjectId[];
      const otherAf2PfOrRef = af2Subjects.filter((s) => s !== 'ge' && (pfSubjects.includes(s) || s === sel.pkRef));
      const otherAf2Four = af2Subjects.filter((s) => s !== 'ge' && acc.semCount(s) >= 4);
      if (geIsPfOrRef) {
        if (!otherAf2Four.length) {
          // Pw 2 Halbjahre Q3/Q4 (Ausnahme: weiteres AF-II-Fach 4-semestrig)
          addSubj('pw', LAST2, 'PFLICHT', 'Geschichte ist Prüfungs-/Referenzfach: zusätzlich Politikwissenschaft in Q3/Q4.');
        }
      } else if (otherAf2PfOrRef.length) {
        if (acc.semCount('ge') < 2) {
          addSubj('ge', LAST2, 'PFLICHT', 'Pflicht: Geschichte in Q3/Q4, weil ein anderes AF-II-Fach Prüfungs-/Referenzfach ist.');
        }
      }
    }

    // Ph/Ch (Spalte 12, bedingt): Biologie als einzige NW mit 4 Halbjahren -> Ph oder Ch 2 Halbjahre
    if (p.phCh === '(2)') {
      if (nw4Subject === 'bi') {
        const bezOrExtra = (sel.pkBez === 'ph' || sel.pkBez === 'ch')
          ? (sel.pkBez as SubjectId)
          : extras.extras.find((e) => e.subject === 'ph' || e.subject === 'ch')?.subject as SubjectId | undefined;
        if (extras.phChSubject) addSubj(extras.phChSubject, FIRST2, 'PFLICHT', 'Biologie ist die einzige Naturwissenschaft mit 4 Halbjahren: zusätzlich Physik oder Chemie (2 Halbjahre).');
        else if (bezOrExtra) { /* Bezugsfach/Extra deckt Ph/Ch bereits ab */ }
        else open.push({ key: 'phCh', label: 'Biologie ist deine einzige 4-semestrige Naturwissenschaft: Physik oder Chemie (2 Halbjahre) kommt hinzu.', candidates: ['ph', 'ch'] });
      }
    }
  }

  // Bezugsfach der 5. PK (mind. 2 Halbjahre) – erst nach den Pflichtregeln,
  // damit eine bestehende Pflicht-Belegung (z. B. Geschichte Q3/Q4) zählt.
  if (sel.pkBez && sel.pkBez !== sel.pkRef && acc.semCount(sel.pkBez) < 2) {
    addSubj(sel.pkBez, placementFor2(sel.pkBez, 'Bezugsfach der 5. PK'), 'PK_BEZ', 'Bezugsfach der 5. PK (mind. 2 Halbjahre).', 3);
  }

  // Zusatz-/Wahlkurse des Nutzers (Prüfungsfächer sind hier wirkungslos –
  // sie sind bereits automatisch 4-semestrig eingeplant)
  for (const ex of extras.extras) {
    // 2-semestrige Extras fuer bereits belegte Faecher wuerden sonst still
    // die andere Haelfte addieren (z. B. Geschichte Pflicht Q3/Q4 -> 4 Halbjahre).
    // Nur explizite 4-Halbjahre-Verlaengerungen wirken als Erweiterung.
    if (ex.semesters === 2 && acc.semCount(ex.subject) >= 2) continue;
    const sems = ex.semesters === 4 ? ALL4 : ex.start === 'Q3' ? LAST2 : FIRST2;
    acc.add(ex.subject, sems, 'ZUSATZ', ex.subject in PSEUDO_COURSES ? PSEUDO_COURSES[ex.subject as keyof typeof PSEUDO_COURSES].hoursPerWeek : 3, 'Von dir gewählter Zusatz-/Wahlkurs.');
  }

  const courses = acc.list();
  const totalHours = courses.reduce((sum, c) => sum + c.hoursPerWeek * c.semesters.length, 0);
  const totalCourses = courses.reduce((sum, c) => sum + c.semesters.length, 0);
  const hoursOk = totalHours >= 132 && totalHours <= 138;
  const coursesOk = totalCourses >= 32;
  const deficitHours = Math.max(0, 132 - totalHours);

  if (totalHours < 132) violations.push({ code: 'HOURS_LOW', message: `Erst ${totalHours} von mindestens 132 Jahreswochenstunden gewählt – es fehlen ${deficitHours}.` });
  if (totalHours > 138) violations.push({ code: 'HOURS_HIGH', message: `${totalHours} Jahreswochenstunden überschreiten das Maximum von 138.` });
  if (totalCourses < 32) violations.push({ code: 'COURSES_LOW', message: `Erst ${totalCourses} Kurse gewählt – mindestens 32 sind nötig.` });
  for (const o of open) violations.push({ code: 'OPEN_' + o.key.toUpperCase(), message: o.label, detail: o.hint });

  const suggestions: ExtraCourse[] = [];
  if (deficitHours > 0) {
    const inPlan = new Set(courses.map((c) => c.id));
    const candidates: CourseId[] = ['in', 'fr', 'la', 'es', 'en', 'geo', 'phi', 'pw', 'ge', 'ku', 'mu', 'ds', 'bi', 'ph', 'ch', 'enZ', 'bioZ'];
    let remaining = deficitHours;
    for (const cand of candidates) {
      if (remaining <= 0 || suggestions.length >= 6) break;
      if (inPlan.has(cand)) continue;
      const semesters: 2 | 4 = remaining >= 12 ? 4 : 2;
      suggestions.push({ subject: cand, semesters, start: cand === 'bioZ' ? 'Q3' : 'Q1' });
      remaining -= semesters * 3;
    }
  }

  return {
    valid: validation.isValid && open.length === 0 && hoursOk && coursesOk,
    rowId: row?.id ?? null,
    alternativeRows: rowIds.slice(1),
    courses,
    totalHours,
    totalCourses,
    hoursOk,
    coursesOk,
    violations: [...validation.violations.filter((x) => x.code !== 'MISSING'), ...violations],
    openRequirements: open,
    deficitHours,
    suggestions,
  };
}

export function semesterCourses(plan: PlanResult, sem: Semester): PlanCourse[] {
  return plan.courses.filter((c) => c.semesters.includes(sem));
}
