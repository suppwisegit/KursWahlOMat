import type { CourseId } from '../domain/subjects';
import type { PlanResult, SelectionState, Semester } from '../domain/types';
import { ROW_FIELDS, FIELD_RECTS, ROW_CENTER_TOP, WHITEOUTS, Q_CENTERS } from './fieldMap';

const PAGE_H = 841.92;
const ALL4: Semester[] = ['Q1', 'Q2', 'Q3', 'Q4'];

/**
 * Füllt das amtliche AcroForm-PDF (public/templates/uebersichtsplan.pdf)
 * exakt mit den Planwerten. Namens-/Fremdsprachenfelder bleiben leer,
 * damit der Schüler sie selbst in der PDF ausfüllen kann.
 */
export async function exportFilledPlan(plan: PlanResult, selection: SelectionState): Promise<Blob> {
  const { PDFDocument, StandardFonts, PDFDropdown, PDFTextField, rgb } = await import('pdf-lib');
  const res = await fetch(`${import.meta.env.BASE_URL}templates/uebersichtsplan.pdf`);
  if (!res.ok) throw new Error('Vorlage konnte nicht geladen werden.');
  const doc = await PDFDocument.load(await res.arrayBuffer());
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.getPage(0);

  const fields = new Map<string, unknown>(form.getFields().map((f) => [f.getName(), f] as const));

  const setDropdown = (name: string, want: string): boolean => {
    const f = fields.get(name);
    if (!f || !(f instanceof PDFDropdown)) return false;
    const opt = f.getOptions().find((o) => String(o).trim() === want);
    if (opt === undefined) return false;
    f.select(opt);
    return true;
  };
  const setText = (name: string, value: string) => {
    const f = fields.get(name);
    if (f instanceof PDFTextField) f.setText(value);
    else if (f instanceof PDFDropdown) setDropdown(name, value);
  };
  /** Setzt einen Wert in Dropdown oder Textfeld; gibt false zurück, wenn die Option fehlt (Overlay-Fallback). */
  const setValue = (name: string, value: string): boolean => {
    const f = fields.get(name);
    if (!f) return false;
    if (f instanceof PDFTextField) { f.setText(value); return true; }
    if (f instanceof PDFDropdown) return setDropdown(name, value);
    return false;
  };

  // Alle Felder leeren (Beispielwerte der Vorlage entfernen)
  for (const f of form.getFields()) {
    try {
      if (f instanceof PDFDropdown) f.select(' ');
      else if (f instanceof PDFTextField) f.setText('');
    } catch { /* ignorieren */ }
  }

  const whiteRect = (rect: [number, number, number, number]) =>
    page.drawRectangle({ x: rect[0], y: rect[1], width: rect[2] - rect[0], height: rect[3] - rect[1], color: rgb(1, 1, 1) });
  const drawCentered = (text: string, cx: number, cyPdf: number, size = 11) => {
    const w = bold.widthOfTextAtSize(text, size);
    page.drawText(text, { x: cx - w / 2, y: cyPdf - size / 2, size, font: bold, color: rgb(0, 0, 0) });
  };
  const rowCyPdf = (sid: string) => PAGE_H - (ROW_CENTER_TOP[sid] ?? 0);
  const overlayAtField = (name: string, text: string, size = 8) => {
    const rect = FIELD_RECTS[name];
    if (!rect) return;
    whiteRect(rect);
    drawCentered(text, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, size);
  };

  // Zeile (zwei Buchstabenfelder + drittes Zeichenfeld)
  const rowId = plan.rowId ?? '';
  setText('Zeile1', rowId[0] ?? '');
  setText('Zeile2', rowId[1] ?? '');
  setText('Zeile3', rowId[2] ?? '');

  const pfLabelFor = (sid: string): string | null => {
    if (selection.lk1 === sid) return '1.LF';
    if (selection.lk2 === sid) return '2.LF';
    if (selection.pf3 === sid) return '3.PF';
    if (selection.pf4 === sid) return '4.PF';
    return null;
  };

  let pflichtSum = 0;

  for (const course of plan.courses) {
    const sid = course.id as CourseId;
    const mapKey = sid === 'sportTheorie' ? 'ski' : sid;
    const e = ROW_FIELDS[mapKey];
    const cy = rowCyPdf(mapKey);

    // Prüfungsfach-Dropdown
    const pfLabel = pfLabelFor(sid);
    if (e?.pf && pfLabel && !setValue(e.pf, pfLabel)) {
      overlayAtField(e.pf, pfLabel);
    }
    // 5. PK
    if (e?.pk) {
      if (selection.pkRef === sid && selection.pkForm) setValue(e.pk, selection.pkForm);
      else if (selection.pkBez === sid) setValue(e.pk, 'bf');
      else if (!selection.pkRef && !selection.pkBez) {
        if (course.kind === 'PK_REF') setValue(e.pk, 'PP');
        else if (course.kind === 'PK_BEZ') setValue(e.pk, 'bf');
      }
    }
    // Pflichtkurse (Sportpraxis ist immer Pflicht mit 4, auch wenn Sport Referenzfach ist)
    if (sid === 'sp' && e?.pflicht) {
      pflichtSum += 4;
      if (!setValue(e.pflicht, '4')) overlayAtField(e.pflicht, '4');
    } else if ((course.kind === 'PFLICHT' || course.kind === 'EK') && e?.pflicht) {
      pflichtSum += course.semesters.length;
      if (!setValue(e.pflicht, String(course.semesters.length))) {
        overlayAtField(e.pflicht, String(course.semesters.length));
      }
    }
    // Belegt-X
    if (e?.belegt) {
      for (const sem of course.semesters) {
        const fname = e.belegt[sem];
        if (fname && setDropdown(fname, 'x')) continue;
        drawCentered('x', Q_CENTERS[sem], cy, 11);
      }
    } else {
      for (const sem of course.semesters) drawCentered('x', Q_CENTERS[sem], cy, 11);
    }
    // Std. + Kurse
    const stdVal = String(course.hoursPerWeek * course.semesters.length);
    if (e?.std && !setValue(e.std, stdVal)) overlayAtField(e.std, stdVal);
    // Sport-Theorie zählt im Formular als 1 Kurs
    const kurseVal = mapKey === 'ski' ? '1' : String(course.semesters.length);
    if (e?.kurse && !setValue(e.kurse, kurseVal)) overlayAtField(e.kurse, kurseVal);
    // Geografie-Z hat gar keine Felder: Zahlen direkt zeichnen
    if (mapKey === 'geoZ') {
      drawCentered(stdVal, 480, cy, 10);
      drawCentered(String(course.semesters.length), 543, cy, 10);
    }
  }

  // Sport-Theorie im Ski/Snow-Zeilenfeld beschriften
  if (plan.courses.some((c) => c.id === 'sportTheorie')) {
    setDropdown('Theorie_1', 'THEORIE');
  }

  // Vorgedruckte X-Zeilen korrigieren, falls der Plan vom Standard abweicht
  // (Deutsch/Mathe immer 4, Geschichte-Pflicht Q3/Q4, EK immer Q1/Q2)
  const staticPatterns: Record<string, { courseId: CourseId; sems: Semester[] }> = {
    de: { courseId: 'de', sems: ALL4 },
    ma: { courseId: 'ma', sems: ALL4 },
    ge: { courseId: 'ge', sems: ['Q3', 'Q4'] },
    ekSub: { courseId: 'ekSub', sems: ['Q1', 'Q2'] },
  };
  for (const [mapKey, cfg] of Object.entries(staticPatterns)) {
    const course = plan.courses.find((c) => c.id === cfg.courseId);
    const have = course ? [...course.semesters].sort() : [];
    const want = [...cfg.sems].sort();
    const same = have.length === want.length && have.every((s, i) => s === want[i]);
    if (same) continue;
    const cy = rowCyPdf(mapKey);
    for (const sem of ALL4) {
      const cx = Q_CENTERS[sem];
      whiteRect([cx - 13, cy - 8, cx + 13, cy + 8]);
      if (have.includes(sem)) drawCentered('x', cx, cy, 11);
    }
  }

  // Zusatzkurse: vorgedruckte "--/--" an gewählten Semestern überdecken
  for (const [mapKey, entries] of Object.entries(WHITEOUTS)) {
    const courseId = mapKey === 'ski' ? 'sportTheorie' : (mapKey as CourseId);
    const course = plan.courses.find((c) => c.id === courseId);
    if (!course) continue;
    const cy = rowCyPdf(mapKey);
    for (const w of entries) {
      if (!course.semesters.includes(w.q as Semester)) continue;
      whiteRect(w.rect as [number, number, number, number]);
      drawCentered('x', Q_CENTERS[w.q as Semester], cy, 11);
    }
  }

  // Summen
  setText('Summe_1', String(pflichtSum));
  setText('Summe_2', String(plan.totalHours));
  setText('Summe_3', String(plan.totalCourses));

  // Sport: vorgedruckte Beispiel-X der Vorlage abdecken (die Feld-X rendern darüber)
  {
    const cy = rowCyPdf('sp');
    for (const sem of ALL4) {
      const cx = Q_CENTERS[sem];
      whiteRect([cx - 13, cy - 8, cx + 13, cy + 8]);
    }
  }

  form.updateFieldAppearances(font);
  const out = await doc.save();
  const copy = new Uint8Array(out.length);
  copy.set(out);
  return new Blob([copy], { type: 'application/pdf' });
}
