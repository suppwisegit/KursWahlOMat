import { Fragment } from 'react';
import '../print.css';
import type { CourseId } from '../domain/subjects';
import type { PlanCourse, PlanResult, SelectionState } from '../domain/types';

export interface OfficialPlanProps {
  plan: PlanResult;
  /** Optional: enables exact 1LF/2LF/3PF/4PF and PP/BLL/bf labels. */
  selection?: SelectionState;
}

interface OfficialRow {
  /** PlanCourse.id this row reads from ('surfen' has no digital equivalent). */
  id: CourseId | 'surfen' | 'skiSnow';
  label: string;
}

const GROUPS: { title: string; rows: OfficialRow[] }[] = [
  {
    title: '1. Aufgabenfeld',
    rows: [
      { id: 'de', label: 'DEUTSCH' },
      { id: 'en', label: 'ENGLISCH' },
      { id: 'fr', label: 'FRANZÖSISCH' },
      { id: 'la', label: 'LATEIN' },
      { id: 'es', label: 'SPANISCH' },
      { id: 'mu', label: 'MUSIK' },
      { id: 'ku', label: 'BILDENDE KUNST' },
      { id: 'ds', label: 'DARST. SPIEL' },
      { id: 'enZ', label: 'ENGLISCH-Z' },
      { id: 'muZ', label: 'MUSIK-Z' },
    ],
  },
  {
    title: '2. Aufgabenfeld',
    rows: [
      { id: 'pw', label: 'POLITIKWISSENSCHAFT' },
      { id: 'ge', label: 'GESCHICHTE' },
      { id: 'geo', label: 'GEOGRAPHIE' },
      { id: 'phi', label: 'PHILOSOPHIE' },
      { id: 'geoZ', label: 'GEOGRAPHIE-Z' },
    ],
  },
  {
    title: '3. Aufgabenfeld',
    rows: [
      { id: 'ma', label: 'MATHEMATIK' },
      { id: 'ph', label: 'PHYSIK' },
      { id: 'ch', label: 'CHEMIE' },
      { id: 'bi', label: 'BIOLOGIE' },
      { id: 'in', label: 'INFORMATIK' },
      { id: 'bioZ', label: 'BIOLOGIE-Z' },
    ],
  },
  {
    title: 'Weitere Fächer',
    rows: [
      { id: 'sp', label: 'SPORT' },
      { id: 'sportTheorie', label: 'SPORT-THEORIE' },
      { id: 'skiSnow', label: 'SKI/SNOW-THEORIE' },
      { id: 'surfen', label: 'SURFEN' },
      { id: 'ekSub', label: 'EK STUDIUM & BERUF' },
    ],
  },
];

const SEMESTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;

function pruefungsfachLabel(
  rowId: string,
  course: PlanCourse | undefined,
  selection: SelectionState | undefined,
  plan: PlanResult,
): string {
  if (selection) {
    if (selection.lk1 && selection.lk1 === rowId) return '1LF';
    if (selection.lk2 && selection.lk2 === rowId) return '2LF';
    if (selection.pf3 && selection.pf3 === rowId) return '3PF';
    if (selection.pf4 && selection.pf4 === rowId) return '4PF';
  }
  if (!course) return '';
  if (course.kind === 'PF3') return '3PF';
  if (course.kind === 'PF4') return '4PF';
  if (course.kind === 'LK') {
    const lkCourses = plan.courses.filter((c) => c.kind === 'LK');
    const index = lkCourses.findIndex((c) => c.id === rowId);
    if (index === 0) return '1LF';
    if (index === 1) return '2LF';
  }
  return '';
}

function pkLabel(
  rowId: string,
  course: PlanCourse | undefined,
  selection: SelectionState | undefined,
): string {
  if (selection?.pkRef && selection.pkRef === rowId) {
    return selection.pkForm ?? 'PP/BLL';
  }
  if (selection?.pkBez && selection.pkBez === rowId) return 'bf';
  if (!selection && course) {
    if (course.kind === 'PK_REF') return 'PP/BLL';
    if (course.kind === 'PK_BEZ') return 'bf';
  }
  return '';
}

/**
 * Print-only replica of the official paper form
 * "ÜBERSICHTSPLAN 12jähriger Bildungsgang".
 * Rendered on screen hidden (see print.css); shown when printing / saving as PDF.
 */
export function OfficialPlan({ plan, selection }: OfficialPlanProps) {
  const courseById = new Map<string, PlanCourse>(
    (plan.courses ?? []).map((c) => [c.id, c]),
  );

  const computedHours = (plan.courses ?? []).reduce(
    (sum, c) => sum + c.hoursPerWeek * c.semesters.length,
    0,
  );
  const computedCourses = (plan.courses ?? []).reduce(
    (sum, c) => sum + c.semesters.length,
    0,
  );
  const totalHours = Number.isFinite(plan.totalHours) ? plan.totalHours : computedHours;
  const totalCourses = Number.isFinite(plan.totalCourses)
    ? plan.totalCourses
    : computedCourses;

  return (
    <div id="official-plan" className="official-plan print-area" aria-hidden="true">
      {/* ---- Page 1: header fields + main table ---- */}
      <div className="op-page1">
        <h1 className="op-title">
          ÜBERSICHTSPLAN <span>12jähriger Bildungsgang</span>
        </h1>

        <div className="op-header-fields">
          <div className="op-field">
            <span className="op-field-label">Zeile:</span>
            <span className="op-blank op-blank--short">{plan.rowId ?? ''}</span>
          </div>
          <div className="op-field op-field--wide">
            <span className="op-field-label">Name in Blockschrift:</span>
            <span className="op-blank" />
          </div>
          <div className="op-field">
            <span className="op-field-label">Klasse 10:</span>
            <span className="op-blank op-blank--short" />
          </div>
          <div className="op-field op-field--wide">
            <span className="op-field-label">Jahr des Eintritts in die Q-Phase:</span>
            <span className="op-blank" />
          </div>
          <div className="op-field op-field--full">
            <span className="op-field-label">Fremdsprachen:</span>
            <span className="op-fs-item"><span>1. FS ab Kl. 3:</span><span className="op-blank" /></span>
            <span className="op-fs-item"><span>2. FS ab Kl. 7:</span><span className="op-blank" /></span>
            <span className="op-fs-item"><span>3. FS:</span><span className="op-blank" /></span>
            <span className="op-fs-item"><span>4. FS:</span><span className="op-blank" /></span>
          </div>
          <div className="op-field">
            <span className="op-field-label">Rücktritt:</span>
            <span className="op-blank" />
          </div>
        </div>

        <table className="op-table">
          <colgroup>
            <col style={{ width: '24%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '8%' }} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} className="op-th-subject">Fach</th>
              <th rowSpan={2}>Prüfungsfach<br /><span className="op-th-sub">(1LF / 2LF / 3PF / 4PF)</span></th>
              <th rowSpan={2}>5. PK<br /><span className="op-th-sub">(PP oder BLL / bf)</span></th>
              <th rowSpan={2}>Anzahl der Pflichtkurse</th>
              <th colSpan={4}>Halbjahre der Qualifikationsphase</th>
              <th rowSpan={2}>Block<br /><span className="op-th-sub">(Anzahl der Kurse, soweit anrechenbar für Gesamtqualifikation)</span></th>
              <th rowSpan={2}>Std.</th>
            </tr>
            <tr>
              {SEMESTERS.map((s) => (
                <th key={s} className="op-center">{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((group) => (
              <Fragment key={group.title}>
                <tr className="op-group-row">
                  <td colSpan={10}>{group.title}</td>
                </tr>
                {group.rows.map((row) => {
                  const course = courseById.get(row.id);
                  const pfLabel = pruefungsfachLabel(row.id, course, selection, plan);
                  const pk = pkLabel(row.id, course, selection);
                  const pflichtCount = course && (course.kind === 'PFLICHT' || course.kind === 'EK')
                    ? course.semesters.length
                    : '';
                  const block = course ? course.hoursPerWeek * course.semesters.length : '';
                  return (
                    <tr key={row.id} className="op-subject-row">
                      <td className="op-subject-name">{row.label}</td>
                      <td className="op-center">{pfLabel}</td>
                      <td className="op-center">{pk}</td>
                      <td className="op-center">{pflichtCount}</td>
                      {SEMESTERS.map((s) => (
                        <td key={s} className="op-center op-x">
                          {course?.semesters.includes(s) ? 'X' : ''}
                        </td>
                      ))}
                      <td className="op-center">{block}</td>
                      <td className="op-center">{course ? course.hoursPerWeek : ''}</td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr className="op-total-row">
              <td colSpan={8} className="op-total-label">
                Gesamtzahl der Jahreswochenstunden (mindestens 132 Std., mindestens 32 Kurse)
              </td>
              <td className="op-center">{totalHours}</td>
              <td className="op-center">{totalCourses}</td>
            </tr>
          </tfoot>
        </table>

        <p className="op-totals-note">
          Gesamtzahl der Jahreswochenstunden: <strong>{totalHours} Std.</strong> (mindestens 132 Std.)
          {' · '}Anzahl der Kurse: <strong>{totalCourses} Kurse</strong> (mindestens 32 Kurse)
        </p>
      </div>

      {/* ---- Page 2: signatures & remarks ---- */}
      <div className="op-page2">
        <div className="op-section">
          <div className="op-signatures">
            <div className="op-signature-box">
              <div className="op-line" />
              <p>Erziehungsberechtigte / Erziehungsberechtigter</p>
            </div>
            <div className="op-signature-box">
              <div className="op-line" />
              <p>Schüler/in</p>
            </div>
            <div className="op-signature-box">
              <div className="op-line" />
              <p>Datum</p>
            </div>
          </div>
        </div>

        <div className="op-section">
          <h2 className="op-section-title">Ärgernisse/Änderungen</h2>
          <div className="op-box">
            <div className="op-line" />
            <div className="op-line" />
            <div className="op-line" />
            <div className="op-line" />
          </div>
        </div>

        <div className="op-section">
          <h2 className="op-section-title">Religionsunterricht – Anmeldung</h2>
          <div className="op-box">
            <p className="op-checkbox-line">
              <span aria-hidden>☐</span> Anmeldung zum Religionsunterricht
              {'    '}
              <span aria-hidden>☐</span> keine Anmeldung
            </p>
            <div className="op-line" />
            <div className="op-line" />
          </div>
        </div>

        <div className="op-section">
          <h2 className="op-section-title">Bemerkungen</h2>
          <div className="op-box">
            <div className="op-line" />
            <div className="op-line" />
            <div className="op-line" />
            <div className="op-line" />
            <div className="op-line" />
            <div className="op-line" />
          </div>
        </div>

        <div className="op-section op-checked-section">
          <h2 className="op-section-title">Abschließend geprüft</h2>
          <div className="op-signatures">
            <div className="op-signature-box">
              <div className="op-line" />
              <p>Name / Unterschrift</p>
            </div>
            <div className="op-signature-box">
              <div className="op-line" />
              <p>Datum</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OfficialPlan;
