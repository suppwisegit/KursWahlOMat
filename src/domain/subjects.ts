export type SubjectId =
  | 'de' | 'en' | 'fr' | 'la' | 'es'
  | 'mu' | 'ku' | 'ds'
  | 'pw' | 'ge' | 'geo' | 'phi'
  | 'ma' | 'ph' | 'ch' | 'bi' | 'in'
  | 'sp';

export type PseudoCourseId = 'sportTheorie' | 'ekSub' | 'enZ' | 'muZ' | 'bioZ' | 'geoZ';

export type CourseId = SubjectId | PseudoCourseId;

export type AF = 'I' | 'II' | 'III' | null;

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  short: string;
  af: AF;
  isFS: boolean;
  isNW: boolean;
  isKF: boolean;
  /** Kernfach-Schülerfach im Sinne der Emmy-Benutzerhinweise: De, Ma, En oder 2. Fremdsprache */
  isCore: boolean;
  synonyms: string[];
}

export const SUBJECTS: Record<SubjectId, SubjectMeta> = {
  de:  { id: 'de',  name: 'Deutsch',             short: 'De',  af: 'I',   isFS: false, isNW: false, isKF: false, isCore: true,  synonyms: ['deutsch', 'de'] },
  en:  { id: 'en',  name: 'Englisch',            short: 'En',  af: 'I',   isFS: true,  isNW: false, isKF: false, isCore: true,  synonyms: ['englisch', 'english', 'en'] },
  fr:  { id: 'fr',  name: 'Französisch',         short: 'Fr',  af: 'I',   isFS: true,  isNW: false, isKF: false, isCore: true,  synonyms: ['französisch', 'franzoesisch', 'franzosisch', 'fr'] },
  la:  { id: 'la',  name: 'Latein',              short: 'La',  af: 'I',   isFS: true,  isNW: false, isKF: false, isCore: true,  synonyms: ['latein', 'la'] },
  es:  { id: 'es',  name: 'Spanisch',            short: 'Es',  af: 'I',   isFS: true,  isNW: false, isKF: false, isCore: true,  synonyms: ['spanisch', 'es'] },
  mu:  { id: 'mu',  name: 'Musik',               short: 'Mu',  af: 'I',   isFS: false, isNW: false, isKF: true,  isCore: false, synonyms: ['musik', 'mu'] },
  ku:  { id: 'ku',  name: 'Bildende Kunst',      short: 'Ku',  af: 'I',   isFS: false, isNW: false, isKF: true,  isCore: false, synonyms: ['kunst', 'bildende kunst', 'ku'] },
  ds:  { id: 'ds',  name: 'Darstellendes Spiel', short: 'Ds',  af: 'I',   isFS: false, isNW: false, isKF: true,  isCore: false, synonyms: ['darstellendes spiel', 'ds', 'theater'] },
  pw:  { id: 'pw',  name: 'Politikwissenschaft', short: 'Pw',  af: 'II',  isFS: false, isNW: false, isKF: false, isCore: false, synonyms: ['politikwissenschaft', 'pw', 'politik'] },
  ge:  { id: 'ge',  name: 'Geschichte',          short: 'Ge',  af: 'II',  isFS: false, isNW: false, isKF: false, isCore: false, synonyms: ['geschichte', 'ge', 'geschichts'] },
  geo: { id: 'geo', name: 'Geografie',           short: 'Geo', af: 'II',  isFS: false, isNW: false, isKF: false, isCore: false, synonyms: ['geografie', 'geographie', 'erdkunde', 'geo'] },
  phi: { id: 'phi', name: 'Philosophie',         short: 'Phi', af: 'II',  isFS: false, isNW: false, isKF: false, isCore: false, synonyms: ['philosophie', 'phi'] },
  ma:  { id: 'ma',  name: 'Mathematik',          short: 'Ma',  af: 'III', isFS: false, isNW: false, isKF: false, isCore: true,  synonyms: ['mathematik', 'mathe', 'ma'] },
  ph:  { id: 'ph',  name: 'Physik',              short: 'Ph',  af: 'III', isFS: false, isNW: true,  isKF: false, isCore: false, synonyms: ['physik', 'ph'] },
  ch:  { id: 'ch',  name: 'Chemie',              short: 'Ch',  af: 'III', isFS: false, isNW: true,  isKF: false, isCore: false, synonyms: ['chemie', 'ch'] },
  bi:  { id: 'bi',  name: 'Biologie',            short: 'Bi',  af: 'III', isFS: false, isNW: true,  isKF: false, isCore: false, synonyms: ['biologie', 'bio', 'bi'] },
  in:  { id: 'in',  name: 'Informatik',          short: 'In',  af: 'III', isFS: false, isNW: false, isKF: false, isCore: false, synonyms: ['informatik', 'in'] },
  sp:  { id: 'sp',  name: 'Sport',               short: 'Sp',  af: null,  isFS: false, isNW: false, isKF: false, isCore: false, synonyms: ['sport', 'sp'] },
};

export const SUBJECT_LIST: SubjectId[] = [
  'de', 'en', 'fr', 'la', 'es', 'mu', 'ku', 'ds',
  'pw', 'ge', 'geo', 'phi',
  'ma', 'ph', 'ch', 'bi', 'in',
  'sp',
];

export const AF_SUBJECTS: Record<string, SubjectId[]> = {
  I: ['de', 'en', 'fr', 'la', 'es', 'mu', 'ku', 'ds'],
  II: ['pw', 'ge', 'geo', 'phi'],
  III: ['ma', 'ph', 'ch', 'bi', 'in'],
  'Weitere Fächer': ['sp'],
};

export const FS_SUBJECTS: SubjectId[] = ['en', 'fr', 'la', 'es'];
export const NW_SUBJECTS: SubjectId[] = ['ph', 'ch', 'bi'];
export const KF_SUBJECTS: SubjectId[] = ['mu', 'ku', 'ds'];
export const AFII_SUBJECTS: SubjectId[] = ['pw', 'ge', 'geo', 'phi'];
export const AFII_LK_SUBJECTS: SubjectId[] = ['pw', 'ge', 'geo']; // Emmy-Tabelle: AF-II-LKs ohne Philosophie
export const CORE_SUBJECTS: SubjectId[] = ['de', 'ma', 'en', 'fr', 'la', 'es'];

/** Fächer, die nie als Leistungskurs laufen (zusätzlich zu den konkreten Tabellenlisten). */
export const NOT_LK: SubjectId[] = ['sp', 'ds', 'mu', 'ku'];

export const PSEUDO_COURSES: Record<PseudoCourseId, { name: string; short: string; hoursPerWeek: number; af: AF }> = {
  sportTheorie: { name: 'Sport-Theorie', short: 'Sport-Th.', hoursPerWeek: 3, af: null },
  ekSub: { name: 'Studium und Beruf (EK)', short: 'SuB', hoursPerWeek: 3, af: null },
  enZ: { name: 'Englisch-Z', short: 'En-Z', hoursPerWeek: 3, af: 'I' },
  muZ: { name: 'Musik-Z', short: 'Mu-Z', hoursPerWeek: 3, af: 'I' },
  bioZ: { name: 'Biologie-Z', short: 'Bi-Z', hoursPerWeek: 3, af: 'III' },
  geoZ: { name: 'Geografie-Z', short: 'Geo-Z', hoursPerWeek: 3, af: 'II' },
};

export function subjectName(id: CourseId): string {
  if (id in SUBJECTS) return SUBJECTS[id as SubjectId].name;
  return PSEUDO_COURSES[id as PseudoCourseId].name;
}

export function subjectShort(id: CourseId): string {
  if (id in SUBJECTS) return SUBJECTS[id as SubjectId].short;
  return PSEUDO_COURSES[id as PseudoCourseId].short;
}

export function afOf(id: SubjectId): AF {
  return SUBJECTS[id].af;
}
