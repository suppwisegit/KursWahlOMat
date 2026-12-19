#!/usr/bin/env python3
"""Extrahiert die Emmy-Tabelle aus der offiziellen PDF und generiert src/domain/emmyTable.ts.

Voraussetzungen: pdftotext, pdftohtml (poppler-utils).
Verwendung: python3 scripts/extract-emmy-table.py <pfad-zur-pdf>
Schritte: Wort-Boxen (pdftotext -bbox) + Farb-/Positionsinfo (pdftohtml -xml),
Zeilenanker über die gelben Zeilen, Spalten über x-Positionen, Constraints aus
„muss verschieden ...“-Texten, Pflichtspalten 6-13, Cross-Page-Patches
(10b, 13c, 32b, 41b, 54d laufen auf der Folgeseite weiter).
Danach: npm test (verifiziert 112 Zeilen + Regeln) und Stichproben gegen die PDF.
"""
import html as htmllib, json, re, subprocess, sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

PDF = sys.argv[1] if len(sys.argv) > 1 else '02b_Emmy-Tabelle_ab2023.pdf'
OUT = Path(__file__).resolve().parent.parent / 'src/domain/emmyTable.ts'
WORK = Path('/tmp/emmy-extract'); WORK.mkdir(exist_ok=True)
subprocess.run(['pdftotext', '-bbox', PDF, str(WORK / 'bbox.html')], check=True)
subprocess.run(['pdftohtml', '-xml', PDF, str(WORK / 'emmy.xml')], check=True, stderr=subprocess.DEVNULL)

tree = ET.parse(WORK / 'emmy.xml'); root = tree.getroot()
pages_xml = list(root.iter('page'))
fonts = {f.get('id'): f.get('color') for f in root.iter('fontspec')}
bbox_text = (WORK / 'bbox.html').read_text()
pages_bbox = re.findall(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', bbox_text, re.S)
SX = 1785 / 1190.4; SY = 1262 / 841.68

def bbox_words(pidx):
    out = []
    for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', pages_bbox[pidx][2]):
        out.append(dict(x=float(m.group(1)) * SX, y=float(m.group(2)) * SY, text=htmllib.unescape(m.group(5))))
    return out

def xml_items(pidx):
    out = []
    for t in pages_xml[pidx].iter('text'):
        txt = ''.join(t.itertext()).strip()
        if txt: out.append(dict(top=int(t.get('top')), left=int(t.get('left')), font=t.get('font'), text=txt))
    return out

COLS = [('id',60,145),('lk1',145,232),('lk2',232,320),('pf3',320,612),('pf4',612,928),('pp',928,1235),('bll',1235,1342),('cDe',1342,1392),('cKF',1392,1442),('cFS',1442,1484),('cGePw',1484,1536),('cMa',1536,1582),('cNW',1582,1628),('cPhCh',1628,1672),('cSp',1672,1760)]
def col_of(x):
    for n, a, b in COLS:
        if a <= x < b: return n
    return None

TOK = {'Esu':'es','En':'en','De':'de','Pw':'pw','Ge':'ge','Geo':'geo','Phi':'phi','Fr':'fr','La':'la','Es':'es','Mu':'mu','Ku':'ku','Ds':'ds','Ma':'ma','Ph':'ph','Ch':'ch','Bi':'bi','In':'in','Sp':'sp','Ru':'ru'}
ALL = ['de','en','fr','la','es','mu','ku','ds','pw','ge','geo','phi','ma','ph','ch','bi','in','sp']

PATCHES = {
 '10b': dict(lk1='En', lk2='(Pw/Ge/Geo)', pf3='De', pf4='(Pw/Ge/Geo)/(Ph/Ch/Bi)/Fr/La/Es/Mu/Ku/Ma/In/Sp', pp='(Ph/Ch/Bi)', bll='Ph/Ch/Bi', cDe='-', cKF='2', cFS='-', cGePw='(2)', cMa='4', cNW='-', cPhCh='(2)', cSp='4'),
 '13c': dict(lk1='En', lk2='Ma', pf3='De/Fr/La/Es/Ku/Ph/Ch/Bi/In', pf4='De/Fr/La/Es/Mu/Ku/Ph/Ch/Bi/In/Sp', pp='(Pw/Ge/Geo)/Phi', bll='Pw/Ge/Geo/Phi', cDe='4', cKF='2', cFS='-', cGePw='(2)', cMa='-', cNW='4', cPhCh='(2)', cSp='4'),
 '32b': dict(lk1='(Ph/Ch/Bi)', lk2='De', pf3='(En/Fr/La/Es)', pf4='(En/Fr/La/Esu)/(Pw/Ge/Geo)/(Ph/Ch/Bi)/Mu/Ku/Ma/In/Sp', pp='(Pw/Ge/Geo)/Phi', bll='Pw/Ge/Geo/Phi', cDe='-', cKF='2', cFS='-', cGePw='(2)', cMa='4', cNW='-', cPhCh='(2)', cSp='4'),
 '41b': dict(lk1='(Ph/Ch/Bi)', lk2='(Ph/Ch/Bi)', pf3='Ma', pf4='En/Fr/La/Es', pp='Pw/Ge/Geo/Phi', bll='Pw/Ge/Geo/Phi', cDe='4', cKF='2', cFS='-', cGePw='(2)', cMa='-', cNW='-', cPhCh='-', cSp='4'),
 '54d': dict(lk1='De', lk2='(Pw/Ge/Geo)', pf3='En/Fr/La/Es', pf4='(Pw/Ge/Geo)/En/Fr/La/Es/Mu/Ku/Ph/Ch/Bi/In/Sp', pp='Ma', bll='Ma', cDe='-', cKF='2', cFS='4', cGePw='(2)', cMa='-', cNW='4', cPhCh='(2)', cSp='4'),
}

rows = []
cur_group = None
for pidx in range(len(pages_xml)):
    items = xml_items(pidx); words = sorted(bbox_words(pidx), key=lambda w: (w['y'], w['x']))
    cand = [it for it in items if it['font'] == '2' and 85 <= it['left'] <= 150 and it['top'] > 145]
    anchors = []
    for it in sorted(cand, key=lambda z: z['top']):
        if anchors and abs(it['top'] - anchors[-1]['top']) < 4: anchors[-1]['texts'].append(it)
        else: anchors.append(dict(top=it['top'], texts=[it]))
    for i, a in enumerate(anchors):
        top0 = a['top']; top1 = anchors[i + 1]['top'] if i + 1 < len(anchors) else 1262
        win = [w for w in words if top0 - 2 <= w['y'] < top1 - 2]
        yellow_w = [w for w in win if w['y'] < top0 + 10]
        white_w = [w for w in win if w['y'] >= top0 + 10]
        def cells_of(ws):
            cells = defaultdict(list)
            for w in ws:
                c = col_of(w['x'])
                if c: cells[c].append(w)
            out = {}
            for c, lst in cells.items():
                lines = defaultdict(list)
                for w in sorted(lst, key=lambda w: (round(w['y'] / 8), w['x'])): lines[round(w['y'] / 8)].append(w['text'])
                out[c] = ' '.join(' '.join(v) for _, v in sorted(lines.items()))
            return out
        yellow = cells_of(yellow_w); white = cells_of(white_w)
        id_txt = (yellow.get('id') or '').split()
        if id_txt and id_txt[0].isdigit():
            cur_group = id_txt[0]; letter = id_txt[1] if len(id_txt) > 1 else '?'
        elif id_txt: letter = id_txt[0]
        else: letter = '?'
        gid = f'{cur_group}{letter}'
        white.update(PATCHES.get(gid, {}))
        rows.append(dict(id=gid, page=pidx + 1, yellow=yellow, white=white))

assert len(rows) == 112, f'Erwartet 112 Zeilen, gefunden: {len(rows)}'

def parse_cell(raw):
    s = (raw or '').replace('P hi', 'Phi').replace('(Pw/Ge/Ge)', '(Pw/Ge/Geo)').replace('(Pw/Ge/ Geo)', '(Pw/Ge/Geo)')
    cons = [m.group(1).strip() for m in re.finditer(r'\(muss verschieden zu ([^)]+) sein\)', s)]
    s2 = re.sub(r'\(muss verschieden zu [^)]*sein\)', '', s)
    s2 = re.sub(r'\bbel\.', '', s2)
    if 'alle, auch PF' in s2: return dict(subjects=ALL, red=[], constraints=cons)
    red = []
    for grp in re.findall(r'\(([^()]*)\)', s2):
        toks = [TOK[t.strip()] for t in re.split(r'[/,]', grp) if t.strip() in TOK]
        if toks: red.append(toks)
    toks = []
    for t in re.split(r'/', s2.replace('(', ' ').replace(')', ' ').replace(',', '/')):
        t = t.strip()
        if t in TOK: toks.append(TOK[t])
        elif t:
            for sub in t.split():
                if sub in TOK: toks.append(TOK[sub])
    seen = []
    for t in toks:
        if t not in seen: seen.append(t)
    return dict(subjects=seen, red=red, constraints=cons)

lines = ["// AUTO-GENERATED from Emmy-Tabelle (02b_Emmy-Tabelle_ab2023.pdf, Stand 04.02.2025).",
         "// Do not edit by hand. Regenerate with: python3 scripts/extract-emmy-table.py <pdf>",
         "import type { EmmyRow } from './types';", "export const EMMY_ROWS: EmmyRow[] = ["]
for r in rows:
    w = r['white']
    def clean(x): return [s for s in x if s != 'ru']
    cells = {}
    for slot in ['lk1', 'lk2', 'pf3', 'pf4', 'pp', 'bll']:
        pc = parse_cell(w.get(slot, ''))
        # Constraints stehen teils in der gelben Zeile derselben Spalte
        ytxt = (r['yellow'].get(slot, '') or '')
        for m in re.finditer(r'\(muss verschieden zu ([^)]+) sein\)', ytxt):
            cg = m.group(1).strip()
            if cg not in pc['constraints']: pc['constraints'].append(cg)
        cells[slot] = pc
    def jl(slot): return '[' + ','.join(f"'{s}'" for s in clean(cells[slot]['subjects'])) + ']'
    def jr(slot):
        reds = [clean(g) for g in cells[slot]['red']]; reds = [g for g in reds if g]
        return '[' + ','.join('[' + ','.join(f"'{s}'" for s in g) + ']' for g in reds) + ']' if reds else '[]'
    pairs = set()
    for slot in cells:
        for con in cells[slot]['constraints']:
            tgt = 'pp' if con.startswith('PP') else ('pf3' if con.startswith('3') else ('pf4' if con.startswith('4') else None))
            if tgt and tgt != slot: pairs.add(tuple(sorted([slot, tgt])))
    pairs_js = '[' + ','.join(f"['{a}','{b}']" for a, b in sorted(pairs)) + ']'
    def pf(col):
        v = re.sub(r'Seite \d+', '', re.sub(r'von 7 Seiten', '', (w.get(col, '') or ''))).strip()
        return f"'{v if v else '-'}'"
    lines.append("  { id:'%s', group:'%s', page:%d, allowed:{ lk1:%s, lk2:%s, pf3:%s, pf4:%s, pp:%s, bll:%s }, redGroups:{ lk1:%s, lk2:%s, pf3:%s, pf4:%s, pp:%s }, differentFrom:%s, pflicht:{ de:%s, kf:%s, fs:%s, gePw:%s, ma:%s, nw:%s, phCh:%s, sp:%s } }," % (
        r['id'], r['id'].rstrip('abcdef'), r['page'], jl('lk1'), jl('lk2'), jl('pf3'), jl('pf4'), jl('pp'), jl('bll'),
        jr('lk1'), jr('lk2'), jr('pf3'), jr('pf4'), jr('pp'), pairs_js,
        pf('cDe'), pf('cKF'), pf('cFS'), pf('cGePw'), pf('cMa'), pf('cNW'), pf('cPhCh'), pf('cSp')))
lines.append('];')
OUT.write_text('\n'.join(lines) + '\n')
print(f'{len(rows)} Zeilen -> {OUT}')
