import type { CourseId } from '../domain/subjects';
import type { PlanResult, SelectionState, Semester } from '../domain/types';
import { ROW_FIELDS, FIELD_RECTS, ROW_CENTER_TOP, Q_CENTERS } from './fieldMap';

const PAGE_H = 841.92;
const ALL4: Semester[] = ['Q1', 'Q2', 'Q3', 'Q4'];

/**
 * Füllt das amtliche AcroForm-PDF (public/templates/uebersichtsplan.pdf)
 * exakt mit den Planwerten. Namens-/Fremdsprachenfelder bleiben leer,
 * damit der Schüler sie selbst in der PDF ausfüllen kann.
 */
export async function exportFilledPlan(plan: PlanResult, selection: SelectionState, templateBytes?: ArrayBuffer): Promise<Blob> {
  const { PDFDocument, StandardFonts, PDFDropdown, PDFTextField, rgb } = await import('pdf-lib');
  let bytes = templateBytes;
  if (!bytes) {
    const res = await fetch(`${import.meta.env.BASE_URL}templates/uebersichtsplan.pdf`);
    if (!res.ok) throw new Error('Vorlage konnte nicht geladen werden.');
    bytes = await res.arrayBuffer();
  }
  const doc = await PDFDocument.load(bytes);
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.getPage(0);

  const fields = new Map<string, unknown>(form.getFields().map((f) => [f.getName(), f] as const));

  const modified = new Set<string>();
  const setDropdown = (name: string, want: string): boolean => {
    const f = fields.get(name);
    if (!f || !(f instanceof PDFDropdown)) return false;
    const opt = f.getOptions().find((o) => String(o).trim() === want);
    if (opt === undefined) return false;
    f.select(opt);
    modified.add(name);
    return true;
  };
  const setText = (name: string, value: string) => {
    const f = fields.get(name);
    if (f instanceof PDFTextField) { f.setText(value); modified.add(name); }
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

  // Pausen zwischen den Arbeitsphasen, damit der Lade-Spinner auf schwachen
  // Geraeten weiter animiert statt einzufrieren.
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  await tick();

  // Alle Felder leeren (Beispielwerte der Vorlage entfernen);
  // nur Felder mit Beispielwerten muessen spaeter neu gerendert werden.
  for (const f of form.getFields()) {
    try {
      if (f instanceof PDFDropdown) {
        const prev = f.getSelected();
        f.select(' ');
        if (prev && String(prev).trim()) modified.add(f.getName());
      } else if (f instanceof PDFTextField) {
        const prev = f.getText();
        f.setText('');
        if (prev && prev.trim()) modified.add(f.getName());
      }
    } catch { /* ignorieren */ }
  }
  await tick();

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

  // Vorlage komplett leeren: alle Halbjahr-Zellen weiss uebermalen,
  // damit keine Beispiel-Kreuze/-Striche der Vorlage durchscheinen.
  // Die Werte des Plans werden danach neu gezeichnet (Feld-X rendern obenauf).
  for (const sid of Object.keys(ROW_CENTER_TOP)) {
    const cy = rowCyPdf(sid);
    for (const sem of ALL4) {
      const cx = Q_CENTERS[sem];
      whiteRect([cx - 13, cy - 8, cx + 13, cy + 8]);
    }
  }

  // Jahreszahlen der Vorlage (Eintritt Q-Phase 2025, Schuljahre 25/26 + 26/27)
  // auf den naechsten Jahrgang aktualisieren: Eintritt 2027, Q1/Q2 = 27/28, Q3/Q4 = 28/29.
  // whiteRect + drawText mit den gemessenen Wort-Boxen der Vorlage (Top-Origin -> PDF-Koordinaten).
  {
    // Semesterzahlen exakt wie die gedruckten "20": Helvetica regular 10.2pt,
    // Glyphenhoehe 7.44pt und Baseline 101.28 (eng um die Glyphen der Vorlage gemessen).
    const fixes: { box: [number, number, number, number]; text: string; size: number; font: typeof bold; baseTop: number }[] = [
      { box: [466.5, 36.1, 492.6, 54.3], text: '2027', size: 11.5, font: bold, baseTop: 51.8 },
      { box: [307.5, 89.1, 320.4, 104.6], text: '27', size: 10.2, font: font, baseTop: 101.28 },
      { box: [323.1, 89.1, 336.0, 104.6], text: '28', size: 10.2, font: font, baseTop: 101.28 },
      { box: [364.2, 89.1, 377.1, 104.6], text: '28', size: 10.2, font: font, baseTop: 101.28 },
      { box: [379.8, 89.1, 392.7, 104.6], text: '29', size: 10.2, font: font, baseTop: 101.28 },
    ];
    for (const f of fixes) {
      const [x0, y0, x1, y1] = f.box;
      whiteRect([x0, PAGE_H - y1, x1, PAGE_H - y0]);
      page.drawText(f.text, { x: x0 + 1, y: PAGE_H - f.baseTop, size: f.size, font: f.font, color: rgb(0, 0, 0) });
    }
  }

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
    if (pfLabel) {
      if (e?.pf) { if (!setValue(e.pf, pfLabel)) overlayAtField(e.pf, pfLabel); }
      else drawCentered(pfLabel, 248, cy, 8);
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

  // Summen in der Fusszeile
  setText('Summe_1', String(pflichtSum));
  setText('Summe_2', String(plan.totalHours));
  setText('Summe_3', String(plan.totalCourses));

  await tick();
  // Nur geaenderte Felder neu rendern (sonst friert die UI auf Handys ein)
  {
    let i = 0;
    for (const name of modified) {
      const f = fields.get(name) as unknown as { updateAppearances?: (font: unknown) => void } | undefined;
      try { f?.updateAppearances?.(font); } catch { /* ignorieren */ }
      if (++i % 25 === 0) await tick();
    }
  }
  await tick();
  const out = await doc.save();
  const copy = new Uint8Array(out.length);
  copy.set(out);
  return new Blob([copy], { type: 'application/pdf' });
}
