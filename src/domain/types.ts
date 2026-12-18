import type { SubjectId, CourseId } from './subjects';

export type Slot = 'lk1' | 'lk2' | 'pf3' | 'pf4' | 'pp' | 'bll';
export type SelectionSlot = 'lk1' | 'lk2' | 'pf3' | 'pf4';
export type PkForm = 'PP' | 'BLL';
export type PflichtVal = '-' | '2' | '4' | '(2)';

export interface EmmyRow {
  id: string;
  group: string;
  page: number;
  allowed: {
    lk1: SubjectId[];
    lk2: SubjectId[];
    pf3: SubjectId[];
    pf4: SubjectId[];
    pp: SubjectId[];
    bll: SubjectId[];
  };
  /** Rot eingeklammerte Fachauswahlen (nur einmal in Spalten 1-5a). */
  redGroups: Record<'lk1' | 'lk2' | 'pf3' | 'pf4' | 'pp', SubjectId[][]>;
  /** Paare, die verschieden sein müssen. Paare mit 'pp' gelten nur für die PP-Form. */
  differentFrom: [string, string][];
  pflicht: {
    de: PflichtVal;
    kf: PflichtVal;
    fs: PflichtVal;
    gePw: PflichtVal;
    ma: PflichtVal;
    nw: PflichtVal;
    phCh: PflichtVal;
    sp: PflichtVal;
  };
}

export interface SelectionState {
  lk1: SubjectId | '';
  lk2: SubjectId | '';
  pf3: SubjectId | '';
  pf4: SubjectId | '';
  pkForm: PkForm | null;
  pkRef: SubjectId | '';
  pkBez: SubjectId | '';
}

export const EMPTY_SELECTION: SelectionState = {
  lk1: '', lk2: '', pf3: '', pf4: '', pkForm: null, pkRef: '', pkBez: '',
};

export interface Violation {
  code: string;
  slot?: string;
  message: string;
  detail?: string;
}

export interface RowMatch {
  row: EmmyRow;
  rowId: string;
  /** 'direct': lk1->Spalte1, lk2->Spalte2. 'swapped': vertauscht. */
  lkAssignment: 'direct' | 'swapped';
}

export interface SlotMismatch {
  slot: string;
  label: string;
  actual: string;
  allowed: SubjectId[];
}

export interface NearestRow {
  row: EmmyRow;
  score: number;
  mismatches: SlotMismatch[];
}

export interface ValidationResult {
  complete: boolean;
  matches: RowMatch[];
  violations: Violation[];
  nearest: NearestRow[];
  /** Passt die PF/PK-Wahl zu mindestens einer Emmy-Zeile (inkl. globaler Regeln)? */
  isValid: boolean;
}

export type Semester = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export const SEMESTERS: Semester[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export interface PlanCourse {
  id: CourseId;
  name: string;
  kind: 'LK' | 'PF3' | 'PF4' | 'PK_REF' | 'PK_BEZ' | 'PFLICHT' | 'ZUSATZ' | 'EK';
  semesters: Semester[];
  hoursPerWeek: number;
  reason: string;
}

export interface ExtraCourse {
  subject: CourseId;
  semesters: 2 | 4;
  /** Nur für 2-semestrige Kurse relevant. */
  start: 'Q1' | 'Q3';
}

export interface PlanExtras {
  kfSubject: SubjectId | '';
  fsSubject: SubjectId | '';
  nwSubject: SubjectId | '';
  gePwSubject: SubjectId | '';   // freies zweites AF-II-Fach (optional)
  phChSubject: SubjectId | '';
  extras: ExtraCourse[];
}

export const EMPTY_EXTRAS: PlanExtras = {
  kfSubject: '', fsSubject: '', nwSubject: '', gePwSubject: '', phChSubject: '', extras: [],
};

export interface OpenRequirement {
  key: 'kf' | 'fs' | 'nw' | 'phCh';
  label: string;
  candidates: SubjectId[];
  hint?: string;
}

export interface PlanResult {
  valid: boolean;
  rowId: string | null;
  alternativeRows: string[];
  courses: PlanCourse[];
  totalHours: number;
  totalCourses: number;
  hoursOk: boolean;
  coursesOk: boolean;
  violations: Violation[];
  openRequirements: OpenRequirement[];
  deficitHours: number;
  suggestions: ExtraCourse[];
}
