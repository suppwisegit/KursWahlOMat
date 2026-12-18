import { SUBJECTS, SUBJECT_LIST } from '../domain/subjects';
import type { SubjectId } from '../domain/subjects';
import { validateSelection, matchingRows, allowedText, SLOT_LABELS } from '../domain/validate';
import { buildPlan } from '../domain/plan';
import type { SelectionState, PlanExtras } from '../domain/types';

export interface ChatContext {
  selection: SelectionState;
  extras: PlanExtras;
}

export interface ChatReply {
  text: string;
  chips: string[];
}

const FAQ: Record<string, string> = {
  '5. pk': 'Die 5. Prüfungskomponente ist eine eigenständige Prüfungsleistung (Präsentationsprüfung PP oder Besondere Lernleistung BLL). Du wählst ein Referenzfach (dein Hauptfach, 4 Halbjahre durchgehend belegt) und ein Bezugsfach (mind. 2 Halbjahre, auch ein Prüfungsfach möglich). Bei PP darf das Referenzfach kein 1.–4. Prüfungsfach sein, bei BLL darf es eins sein. Die 5. PK muss fachübergreifend sein, deshalb sind Referenz- und Bezugsfach verschieden.',
  'pp': 'PP = Präsentationsprüfung: schriftliche Ausarbeitung (ca. 5 Seiten), Präsentation (20 Min.) und Prüfungsgespräch (10 Min.). Das Referenzfach darf dabei kein 1.–4. Prüfungsfach sein und muss durchgehend (4 Halbjahre) belegt sein.',
  'bll': 'BLL = Besondere Lernleistung: schriftliche Ausarbeitung (ca. 20 Seiten) plus Prüfungsgespräch (20 Min.). Das Referenzfach darf auch ein 1.–4. Prüfungsfach sein, muss aber durchgehend (4 Halbjahre) belegt sein.',
  'referenzfach': 'Das Referenzfach ist das Hauptfach deiner 5. Prüfungskomponente. Es muss durchgehend in der Qualifikationsphase belegt und als Prüfungsfach zugelassen sein. Bei PP darf es nicht zu deinen vier Prüfungsfächern gehören, bei BLL darf es das.',
  'bezugsfach': 'Das Bezugsfach ist das zweite Fach deiner 5. Prüfungskomponente. Es muss mindestens 2 Halbjahre belegt sein, darf auch ein Prüfungsfach sein und muss verschieden vom Referenzfach sein.',
  'lk': 'Leistungskurs (LK): Du wählst genau 2 Leistungskurse (je 5 Std./Woche, 4 Halbjahre). Sie sind gleichzeitig dein 1. und 2. Prüfungsfach (schriftlich). Die Reihenfolge ist egal – die Engine behandelt das LK-Paar immer ungeordnet.',
  'leistungskurs': 'Leistungskurs (LK): Du wählst genau 2 Leistungskurse (je 5 Std./Woche, 4 Halbjahre). Sie sind gleichzeitig dein 1. und 2. Prüfungsfach (schriftlich). Die Reihenfolge ist egal – die Engine behandelt das LK-Paar immer ungeordnet.',
  'kernfach': 'Kernfächer sind Deutsch, Mathematik, Englisch und die 2. Fremdsprache. Mindestens zwei davon müssen unter deinen ersten vier Prüfungsfächern sein.',
  'aufgabenfeld': 'AF I = sprachlich-literarisch-künstlerisch (Deutsch, Fremdsprachen, Musik, Kunst, Darstellendes Spiel). AF II = gesellschaftswissenschaftlich (Geschichte, Politikwissenschaft, Geografie, Philosophie). AF III = mathematisch-naturwissenschaftlich-technisch (Mathematik, Physik, Chemie, Biologie, Informatik). Jedes Aufgabenfeld muss durch deine Prüfungswahl abgedeckt sein.',
  'af i': 'AF I (sprachlich-literarisch-künstlerisch): Deutsch, Englisch, Französisch, Latein, Spanisch, Musik, Bildende Kunst, Darstellendes Spiel.',
  'af ii': 'AF II (gesellschaftswissenschaftlich): Geschichte, Politikwissenschaft, Geografie, Philosophie.',
  'af iii': 'AF III (mathematisch-naturwissenschaftlich-technisch): Mathematik, Physik, Chemie, Biologie, Informatik.',
  'geschichte': 'Geschichte ist Pflicht: Ist Geschichte Prüfungs- oder Referenzfach, kommen zusätzlich 2 Kurse Politikwissenschaft in Q3/Q4 dazu (Ausnahme: ein weiteres AF-II-Fach über 4 Halbjahre). Ist ein anderes AF-II-Fach Prüfungs-/Referenzfach, sind 2 Kurse Geschichte in Q3/Q4 Pflicht.',
  'sport': 'Sportpraxis (4 Halbjahre) ist für alle Pflicht. Ist Sport dein 4. Prüfungsfach oder Referenzfach der 5. PK, kommt Sport-Theorie in Klasse 12 dazu (2 Halbjahre).',
  '132': 'Insgesamt brauchst du mindestens 132 und höchstens 138 Jahreswochenstunden (Wochenstunden × Halbjahre) und mindestens 32 Kurse. LKs zählen 5 Std./Woche, Grundkurse 3, Sportpraxis 2.',
  'stunden': 'Insgesamt brauchst du mindestens 132 und höchstens 138 Jahreswochenstunden (Wochenstunden × Halbjahre) und mindestens 32 Kurse. LKs zählen 5 Std./Woche, Grundkurse 3, Sportpraxis 2.',
  'pflichtkurse': 'Pflicht ist u. a.: Deutsch (4 Halbjahre), eine Fremdsprache (4), ein künstlerisches Fach (mind. 2), Mathematik (4), eine Naturwissenschaft (4), Sportpraxis (4) und der Ergänzungskurs Studium und Beruf (2). Dazu kommen je nach Zeile weitere Pflichtgrundkurse aus der Emmy-Tabelle (Spalten 6–13).',
  'emmy-tabelle': 'Die Emmy-Tabelle ist die schulische Wahltabelle mit 112 konkreten Wahlzeilen (z. B. 27a). Deine vier Prüfungsfächer und dein 5.-PK-Referenzfach müssen genau zu einer dieser Zeilen passen. Die Engine prüft das direkt gegen alle 112 Zeilen.',
  'zeile': 'Die Zeilennummer (z. B. 27a) besteht aus der zentralen Nummer und dem internen Buchstaben. Sie muss im Übersichtsplan angegeben werden. Sobald deine Wahl vollständig ist, zeigt dir die Engine die passende Zeile.',
  'reihenfolge': 'Die Reihenfolge der beiden Leistungskurse ist egal – vertauschte LKs ergeben dieselbe Zeile. Beim 3. und 4. Prüfungsfach ist die Rolle fest (schriftlich vs. mündlich); die Tabelle ist aber fast immer symmetrisch, weshalb die Engine dir einen Tausch vorschlägt, wenn nur die Reihenfolge nicht passt.',
};

const SUBJECT_SYNONYMS: { id: SubjectId; pats: string[] }[] = SUBJECT_LIST.map((id) => ({
  id,
  pats: SUBJECTS[id].synonyms,
})).sort((a, b) => Math.max(...b.pats.map((p) => p.length)) - Math.max(...a.pats.map((p) => p.length)));

function findSubjects(text: string): SubjectId[] {
  const t = ' ' + text.toLowerCase() + ' ';
  const found: SubjectId[] = [];
  const used: [number, number][] = [];
  for (const { id, pats } of SUBJECT_SYNONYMS) {
    if (found.includes(id)) continue;
    for (const p of pats) {
      const needle = ' ' + p + ' ';
      let idx = t.indexOf(needle);
      while (idx >= 0) {
        const overlap = used.some(([a, b]) => idx < b && a < idx + needle.length);
        if (!overlap) { found.push(id); used.push([idx, idx + needle.length]); break; }
        idx = t.indexOf(needle, idx + 1);
      }
      if (found.includes(id)) break;
    }
  }
  return found;
}

function detectSlot(text: string): string | null {
  const t = text.toLowerCase();
  if (/\b(1\.?\s*lf|erster leistungskurs|1\. leistungskurs)/.test(t)) return 'lk1';
  if (/\b(2\.?\s*lf|zweiter leistungskurs|2\. leistungskurs)/.test(t)) return 'lk2';
  if (/leistungskurs|\blk\b/.test(t)) return 'lkPair';
  if (/3\.?\s*pf|drittes prüfungsfach/.test(t)) return 'pf3';
  if (/4\.?\s*pf|viertes prüfungsfach/.test(t)) return 'pf4';
  if (/bezug/.test(t)) return 'pkBez';
  if (/referenz/.test(t)) return 'pkRef';
  return null;
}

function helpReply(): ChatReply {
  return {
    text: 'Ich kann deine Kurswahl direkt gegen die Emmy-Tabelle prüfen. Frag mich z. B.:\n• „Passt meine Wahl?“\n• „Warum ist das ungültig?“\n• „Kann ich Bio und Chemie als LK nehmen?“\n• „Was wäre, wenn ich Geschichte als 4. PF nehme?“\n• „Welche Zeile ist das?“\n• „Wie viele Stunden habe ich?“\n• „Was ist die 5. PK?“',
    chips: ['Passt meine Wahl?', 'Warum ungültig?', 'Welche Zeile ist das?', 'Wie viele Stunden habe ich?', 'Was muss ich noch belegen?'],
  };
}

function validateReply(ctx: ChatContext): ChatReply {
  const sel = ctx.selection;
  const res = validateSelection(sel);
  if (!res.complete) {
    const missing = res.violations.filter((x) => x.code === 'MISSING').map((x) => x.message.replace(' fehlt noch.', ''));
    return {
      text: `Noch nicht vollständig – es fehlt: ${missing.join(', ')}.\nSobald alles gewählt ist, prüfe ich die Kombination gegen alle 112 Emmy-Zeilen.`,
      chips: ['Warum ungültig?', 'Was ist die 5. PK?'],
    };
  }
  if (res.isValid) {
    const rows = [...new Set(res.matches.map((m) => m.rowId))];
    return {
      text: `Ja, das passt: Deine Wahl entspricht Emmy-Zeile ${rows.join(' / ')}.\nAlle Regeln (Kernfächer, Aufgabenfelder, 5. PK) sind erfüllt. Im Plan-Tab siehst du die vollständige Belegung.`,
      chips: ['Wie viele Stunden habe ich?', 'Was muss ich noch belegen?', 'Welche Zeile ist das?'],
    };
  }
  const lines = res.violations.filter((x) => x.code !== 'MISSING').map((x) => `• ${x.message}${x.detail ? ' ' + x.detail : ''}`);
  const n = res.nearest[0];
  const nearText = n
    ? `\nAm nächsten ist Zeile ${n.row.id}: ${n.mismatches.map((m) => `${m.label} müsste aus {${allowedText(m.allowed)}} sein (gewählt: ${m.actual})`).join('; ')}.`
    : '';
  return {
    text: `So passt es noch nicht:\n${lines.join('\n')}${nearText}`,
    chips: ['Was wäre, wenn ...?', 'Welche Zeile ist das?', 'Was ist ein Kernfach?'],
  };
}

function whyReply(ctx: ChatContext): ChatReply {
  const res = validateSelection(ctx.selection);
  const relevant = res.violations.filter((x) => x.code !== 'MISSING');
  if (!relevant.length) {
    if (!res.complete) return { text: 'Deine Wahl ist noch unvollständig. Wähle zuerst alle Prüfungsfächer und die 5. Prüfungskomponente aus, dann kann ich konkrete Gründe nennen.', chips: ['Passt meine Wahl?'] };
    return { text: 'Es gibt keinen Grund zur Beanstandung: Deine Wahl ist gültig. Schau im Plan-Tab nach den Pflichtkursen, die noch ergänzt werden müssen.', chips: ['Was muss ich noch belegen?', 'Wie viele Stunden habe ich?'] };
  }
  const lines = relevant.map((x) => `• ${x.message}${x.detail ? ' ' + x.detail : ''}`);
  return { text: lines.join('\n'), chips: ['Passt meine Wahl?', 'Was wäre, wenn ...?'] };
}

function hoursReply(ctx: ChatContext): ChatReply {
  const plan = buildPlan(ctx.selection, ctx.extras);
  const missingBits: string[] = [];
  if (plan.deficitHours > 0) missingBits.push(`Es fehlen noch ${plan.deficitHours} Stunden bis zu den Mindest-132.`);
  if (plan.totalHours > 138) missingBits.push(`Das sind ${plan.totalHours - 138} Stunden über dem Maximum von 138.`);
  if (plan.totalCourses < 32) missingBits.push(`Es fehlen noch ${32 - plan.totalCourses} Kurse (mindestens 32 nötig).`);
  return {
    text: `Aktuell: ${plan.totalHours} Jahreswochenstunden (Soll: 132–138) und ${plan.totalCourses} Kurse (Soll: mind. 32).${missingBits.length ? '\n' + missingBits.join('\n') : '\nIm grünen Bereich.'}`,
    chips: ['Was muss ich noch belegen?', 'Passt meine Wahl?'],
  };
}

function requirementsReply(ctx: ChatContext): ChatReply {
  const plan = buildPlan(ctx.selection, ctx.extras);
  const parts: string[] = [];
  if (plan.rowId) parts.push(`Deine Wahl gehört zu Zeile ${plan.rowId}.`);
  if (plan.openRequirements.length) {
    parts.push('Offen ist noch:\n' + plan.openRequirements.map((o) => `• ${o.label} Wähle: ${o.candidates.map((c) => SUBJECTS[c].name).join(', ')}.${o.hint ? ' ' + o.hint : ''}`).join('\n'));
  }
  const other = plan.violations.filter((x) => !x.code.startsWith('OPEN_'));
  if (other.length) parts.push(other.map((x) => `• ${x.message}`).join('\n'));
  if (!plan.openRequirements.length && !other.length) parts.push('Alle Pflichtkurse sind abgedeckt. Du kannst im Plan-Tab nur noch freiwillig ergänzen, falls du unter 132 Stunden liegst.');
  return { text: parts.join('\n'), chips: ['Wie viele Stunden habe ich?', 'Passt meine Wahl?'] };
}

function rowReply(ctx: ChatContext): ChatReply {
  const res = validateSelection(ctx.selection);
  if (res.isValid) {
    const ids = [...new Set(res.matches.map((m) => m.rowId))];
    return { text: `Deine Wahl entspricht Emmy-Zeile ${ids.join(' / ')}. Diese Nummer trägst du später in den Übersichtsplan ein.`, chips: ['Passt meine Wahl?', 'Wie viele Stunden habe ich?'] };
  }
  const n = res.nearest[0];
  if (n) {
    return {
      text: `Noch keine Zeile – am nächsten ist Zeile ${n.row.id}:\n${n.mismatches.map((m) => `• ${m.label}: gewählt ${m.actual}, erlaubt wäre {${allowedText(m.allowed)}}`).join('\n')}`,
      chips: ['Warum ungültig?', 'Passt meine Wahl?'],
    };
  }
  return { text: 'Für eine Zeilenbestimmung fehlt noch ein Teil deiner Wahl. Wähle alle vier Prüfungsfächer und die 5. PK aus.', chips: ['Passt meine Wahl?'] };
}

function subjectPairReply(ctx: ChatContext, subjects: SubjectId[], slot: string | null, raw: string): ChatReply | null {
  const sel = { ...ctx.selection };
  const names = subjects.map((s) => SUBJECTS[s].name).join(' und ');
  const asPair = /als lk|leistungskurs|\blk\b|lk-paar/.test(raw.toLowerCase());
  if (asPair && subjects.length >= 2) {
    sel.lk1 = subjects[0]; sel.lk2 = subjects[1];
    const res = validateSelection(sel);
    const rows = matchingRows(sel).map((m) => m.rowId);
    if (rows.length) return { text: `Ja: ${names} als Leistungskurse passen (mit deiner übrigen Wahl) zu Zeile ${[...new Set(rows)].join(' / ')}. Die Reihenfolge spielt keine Rolle.`, chips: ['Passt meine Wahl?', 'Welche Zeile ist das?'] };
    const n = res.nearest[0];
    return { text: `Nein, so geht es nicht zusammen:\n${res.violations.filter((x) => x.code === 'NO_ROW' || x.code === 'PF_SWAP_HINT').map((x) => x.message).join('\n') || 'Keine Emmy-Zeile enthält dieses LK-Paar mit deiner übrigen Wahl.'}${n ? `\nAm nächsten ist Zeile ${n.row.id}.` : ''}`, chips: ['Warum ungültig?'] };
  }
  if (subjects.length === 1 && slot) {
    const s = subjects[0];
    if (slot === 'lkPair') {
      // Ein LK angegeben: ersetze den freien/ ersten LK-Slot
      const other = sel.lk2 && sel.lk2 !== s ? sel.lk2 : sel.lk1 && sel.lk1 !== s ? sel.lk1 : '';
      sel.lk1 = s; if (other) sel.lk2 = other;
      const rows = matchingRows(sel);
      if (rows.length) return { text: `Ja, ${SUBJECTS[s].name} kann Leistungskurs sein – mit deiner Wahl passt das zu Zeile ${[...new Set(rows.map((m) => m.rowId))].join(' / ')}.`, chips: ['Passt meine Wahl?'] };
      return { text: `Nein: Mit ${SUBJECTS[s].name} als Leistungskurs gibt es zu deiner übrigen Wahl keine passende Emmy-Zeile.`, chips: ['Warum ungültig?', 'Kann ich ... als LK nehmen?'] };
    }
    if (slot === 'pkRef') {
      sel.pkRef = s;
      const rows = matchingRows(sel);
      if (rows.length) return { text: `Ja, ${SUBJECTS[s].name} kann Referenzfach sein${sel.pkForm ? ` (${sel.pkForm})` : ''} – Zeile ${[...new Set(rows.map((m) => m.rowId))].join(' / ')}.`, chips: ['Passt meine Wahl?'] };
      return { text: `Nein: ${SUBJECTS[s].name} ist zu deiner Wahl kein erlaubtes Referenzfach${sel.pkForm ? ` (${sel.pkForm})` : ''}. Prüfe die Form (PP/BLL) oder wähle ein anderes Fach.`, chips: ['Warum ungültig?'] };
    }
    if (slot === 'pf3' || slot === 'pf4') {
      (sel as unknown as Record<string, SubjectId>)[slot] = s;
      const rows = matchingRows(sel);
      const label = SLOT_LABELS[slot];
      if (rows.length) return { text: `Ja: ${SUBJECTS[s].name} als ${label} passt zu Zeile ${[...new Set(rows.map((m) => m.rowId))].join(' / ')}.`, chips: ['Passt meine Wahl?', 'Welche Zeile ist das?'] };
      const swapped = matchingRows({ ...sel, pf3: sel.pf4, pf4: sel.pf3 });
      if (swapped.length) return { text: `Fast: ${SUBJECTS[s].name} geht als ${label === SLOT_LABELS.pf3 ? '4. Prüfungsfach' : '3. Prüfungsfach'} (also in der anderen Rolle) – Zeile ${[...new Set(swapped.map((m) => m.rowId))].join(' / ')}.`, chips: ['Warum ungültig?'] };
      return { text: `Nein: ${SUBJECTS[s].name} ist als ${label} mit deiner übrigen Wahl nicht erlaubt.`, chips: ['Warum ungültig?'] };
    }
  }
  return null;
}

export function replyToMessage(rawInput: string, ctx: ChatContext): ChatReply {
  const text = rawInput.trim();
  const t = text.toLowerCase();
  const subjects = findSubjects(text);
  const slot = detectSlot(text);

  // FAQ-Begriffe zuerst (ohne Fachkontext)
  for (const key of Object.keys(FAQ).sort((a, b) => b.length - a.length)) {
    if (t.includes(key) && !/pas|gültig|erlaubt|kann ich|geht das|was wäre|wenn ich/.test(t)) {
      return { text: FAQ[key], chips: ['Passt meine Wahl?', 'Was muss ich noch belegen?'] };
    }
  }

  if (/was wäre wenn|was waere wenn|wenn ich/.test(t) && subjects.length) {
    const r = subjectPairReply(ctx, subjects, slot ?? 'lkPair', text);
    if (r) return { text: 'Was-wäre-wenn-Antwort: ' + r.text, chips: r.chips };
  }
  if (/kann ich|geht|erlaubt|möglich|moeglich/.test(t) && subjects.length) {
    const r = subjectPairReply(ctx, subjects, slot, text);
    if (r) return r;
  }
  if (/stunden|kurse|132|138|wie viele/.test(t) && /stunden|kurse|132|138/.test(t)) return hoursReply(ctx);
  if (/noch belegen|pflicht|fehlt|was fehlt|ergänz|ergaenz/.test(t)) return requirementsReply(ctx);
  if (/welche zeile|zeilennummer|welcher zeile/.test(t)) return rowReply(ctx);
  if (/warum|ungültig|ungueltig|fehler|stimmt nicht/.test(t)) return whyReply(ctx);
  if (/pas|gültig|gueltig|erfüllt|erlaubt|belegbar/.test(t)) return validateReply(ctx);

  // Entitäten ohne klare Absicht: generische Fachauskunft
  if (subjects.length === 1 && slot) {
    const r = subjectPairReply(ctx, subjects, slot, text);
    if (r) return r;
  }
  return helpReply();
}

export function greeting(): ChatReply {
  return {
    text: 'Hallo! Ich prüfe deine Kurswahl direkt gegen die Emmy-Tabelle (ohne KI, ohne Internet, ohne Schlüssel). Frag mich z. B. „Passt meine Wahl?“ oder „Kann ich Bio als LK nehmen?“',
    chips: ['Passt meine Wahl?', 'Was ist die 5. PK?', 'Wie viele Stunden brauche ich?'],
  };
}
