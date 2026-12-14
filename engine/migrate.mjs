// Moving a legacy spreadsheet into the R-01 design. The importer reads every value through the library's own
// metadata (code lists and their synonyms, units, ranges) and then runs the library's data checks, so a value
// either arrives clean or arrives as a query. A first-draft script (parseFloat, "starts with Y", no checks) is
// run on the same sheet for comparison, and an independent audit scores both against the hidden truth.
import { HEADERS, YN_FIELDS } from './legacy.mjs';
import { checkPasses, evalAst, dayNum } from './expr.mjs';
import { crcl, es2Percent } from './euroscore.mjs';

export const COLMAP = {
  'Surg Date': ['INTRAOP', 'SURGDAT'], 'Adm Date': ['PREOP', 'ADMDAT'], 'D/C Date': ['POSTOP', 'DSCHDAT'], Age: ['DM', 'DMAGE'], Sex: ['DM', 'SEX'],
  Wt: ['PREOP', 'WEIGHT'], 'Ht (cm)': ['PREOP', 'HEIGHT'], Creat: ['PREOP', 'CREAT'], Diabetes: ['PREOP', 'DIABETES'], NYHA: ['PREOP', 'NYHA'], EF: ['PREOP', 'LVEF'],
  PH: ['PREOP', 'PHTN'], Urgency: ['PREOP', 'URGENCY'], 'Procedure weight': ['PREOP', 'WEIGHTINT'], 'CPB min': ['INTRAOP', 'CPBTIME'], 'XC min': ['INTRAOP', 'XCLAMP'],
  'AKI stage': ['POSTOP', 'AKISTG'], 'Vent hrs': ['POSTOP', 'VENTHRS'], 'D/C status': ['POSTOP', 'DSCHSTAT'], '30d status': ['FU30', 'MORT30'],
};
for (const [col, id] of Object.entries(YN_FIELDS)) COLMAP[col] = [['DIALYS', 'ECA', 'POORMOB', 'PRVCSURG', 'CLD', 'ACTENDO', 'CRITPRE', 'CCS4', 'RECMI', 'AORTA'].includes(id) ? 'PREOP' : ['CPB'].includes(id) ? 'INTRAOP' : 'POSTOP', id];
export const PHI_COLUMNS = ['MRN', 'Patient', 'Notes'];
const PHI_RX = [/MRN\s*\d{6,}/i, /\bPt\.?\s+[A-Z][a-z]+/, /\b(wife|husband|daughter|son)\s*\(/i, /^[A-Z][a-z]+, [A-Z][a-z]+/];
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const validYmd = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };

export function parseDate(s, { serial = true } = {}) {
  s = String(s || '').trim(); if (!s) return { v: null };
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return validYmd(+m[1], +m[2], +m[3]) ? { v: iso(+m[1], +m[2], +m[3]) } : { err: 'invalid date' };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/))) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return validYmd(y, +m[1], +m[2]) ? { v: iso(y, +m[1], +m[2]) } : { err: 'invalid date' }; }
  if ((m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2})$/)) && MON[m[2].toLowerCase()]) { const y = 2000 + +m[3]; return validYmd(y, MON[m[2].toLowerCase()], +m[1]) ? { v: iso(y, MON[m[2].toLowerCase()], +m[1]) } : { err: 'invalid date' }; }
  if (serial && (m = s.match(/^\d{5}$/)) && +s > 36000 && +s < 50000) { const t = new Date(Date.UTC(1899, 11, 30) + +s * 86400000); return { v: t.toISOString().slice(0, 10), note: 'Excel serial date converted' }; }
  return { err: `unrecognised date "${s}"` };
}
function matchCode(cl, s) {
  const k = String(s).trim().toLowerCase();
  for (const c of cl.items) if (c.code.toLowerCase() === k || c.label.toLowerCase() === k || (c.syn || []).includes(k)) return c.code;
  return null;
}

// ---------------- importer ----------------
export function importSheet(rows, design) {
  const items = {}; for (const f of Object.values(design.forms)) for (const it of f.items) items[`${f.id}.${it.id}`] = it;
  const checks = Object.values(design.forms).flatMap((f) => f.checks.map((c) => ({ ...c, form: f.id })));
  const out = [], queries = [], log = { duplicates: 0, poundsConverted: 0, efMidpoint: 0, excelSerial: 0, phiCellsFound: 0, phiCellsCarried: 0, xStyleRows: 0, blankInXStyleRows: 0 };
  const seen = new Map();
  rows.forEach((raw, idx) => {
    const sheetRow = idx + 2; // header is line 1
    for (const col of PHI_COLUMNS) if (raw[col] && (col !== 'Notes' || PHI_RX.some((rx) => rx.test(raw[col])))) log.phiCellsFound++;
    const surg = parseDate(raw['Surg Date']).v;
    const key = `${raw.MRN}|${surg}`;
    if (seen.has(key)) { log.duplicates++; queries.push({ sheetRow, subject: seen.get(key), field: 'all', raw: '', rule: 'DUPLICATE', msg: `Same MRN and surgery date as sheet row ${rows.findIndex((r, j) => j < idx && `${r.MRN}|${parseDate(r['Surg Date']).v}` === key) + 2}; second copy not imported.` }); return; }
    const subj = `R01-${String(out.length + 1).padStart(4, '0')}`; seen.set(key, subj);
    // rows written with "x" for Yes and nothing for No: counted so one decision can clear their blank queries
    const yn = Object.keys(YN_FIELDS).map((c) => String(raw[c] ?? '').trim().toLowerCase());
    const xStyle = yn.includes('x') && yn.every((t) => t === 'x' || t === '');
    if (xStyle) log.xStyleRows++;
    const v = {}, held = new Set(), blanks = [];
    const q = (path, rawVal, rule, msg) => { queries.push({ sheetRow, subject: subj, field: path, raw: rawVal, rule, msg }); held.add(path); };
    for (const [col, [f, id]] of Object.entries(COLMAP)) {
      const path = `${f}.${id}`, it = items[path], s = String(raw[col] ?? '').trim();
      if (!it) continue;
      if (s === '') { v[path] = null; if (it.req) blanks.push(path); continue; }
      if (it.type === 'date') { const p = parseDate(s); if (p.err) { v[path] = null; q(path, s, 'FORMAT', p.err); } else { v[path] = p.v; if (p.note) log.excelSerial++; } continue; }
      if (it.type === 'number') {
        let t = s.replace(/%$/, '').trim(), val;
        let m;
        if (id === 'WEIGHT' && (m = t.match(/^([\d.]+)\s*lbs?$/i))) { val = Math.round(+m[1] * 0.45359237 * 10) / 10; log.poundsConverted++; }
        else if (id === 'LVEF' && (m = t.match(/^(\d+)\s*-\s*(\d+)$/))) { val = (+m[1] + +m[2]) / 2; log.efMidpoint++; }
        else if (/^-?\d+(\.\d+)?$/.test(t)) val = +t;
        else { v[path] = null; q(path, s, 'FORMAT', `"${s}" is not a number in ${it.unit}.`); continue; }
        if ((it.min != null && val < it.min) || (it.max != null && val > it.max)) { v[path] = null; q(path, s, 'RANGE', `${val} ${it.unit} is outside ${it.min} to ${it.max}.${id === 'CREAT' ? ' Looks like umol/L: divide by 88.4.' : ''}`); continue; }
        v[path] = val; continue;
      }
      const code = matchCode(design.codelists[it.cl], s);
      if (code == null) { v[path] = null; q(path, s, 'CODE', `"${s}" does not match a code for ${it.label}.`); } else v[path] = code;
    }
    // a blank required item is queried unless its visibility condition hides it (no bypass, no bypass time)
    for (const path of blanks) {
      const it = items[path], f = path.split('.')[0];
      if (it.vis && !evalAst(it.vis.ast, (p) => v[p.includes('.') ? p : `${f}.${p}`] ?? null)) continue;
      q(path, '', 'BLANK', `${it.label} is blank in the sheet: confirm in the chart (blank is not read as No).`);
      if (xStyle && it.cl === 'NY') log.blankInXStyleRows++;
    }
    // derived by documented convention: in-hospital death date = discharge date
    v['POSTOP.DTHDAT'] = v['POSTOP.DSCHSTAT'] === 'DEAD' ? v['POSTOP.DSCHDAT'] : null;
    const calc = () => {
      const g = (p) => (held.has(p) ? null : v[p]);
      v['PREOP.VSBMI'] = g('PREOP.WEIGHT') != null && g('PREOP.HEIGHT') != null ? Math.round(g('PREOP.WEIGHT') / ((g('PREOP.HEIGHT') / 100) * (g('PREOP.HEIGHT') / 100)) * 10) / 10 : null;
      v['PREOP.CRCL'] = crcl(g('DM.DMAGE'), g('PREOP.WEIGHT'), g('PREOP.CREAT'), g('DM.SEX'));
      const x = { DMAGE: g('DM.DMAGE'), SEX: g('DM.SEX'), CRCL: v['PREOP.CRCL'] };
      for (const k of ['DIALYS', 'ECA', 'POORMOB', 'PRVCSURG', 'CLD', 'ACTENDO', 'CRITPRE', 'DIABETES', 'NYHA', 'CCS4', 'LVEF', 'RECMI', 'PHTN', 'URGENCY', 'WEIGHTINT', 'AORTA']) x[k] = g(`PREOP.${k}`);
      v['PREOP.ES2'] = es2Percent(x);
      v['POSTOP.LOSPO'] = g('INTRAOP.SURGDAT') && g('POSTOP.DSCHDAT') ? dayNum(g('POSTOP.DSCHDAT')) - dayNum(g('INTRAOP.SURGDAT')) : null;
    };
    calc();
    // the library's data checks, on this row
    const typedGet = (form) => (p) => {
      const path = p.includes('.') ? p : `${form}.${p}`; const val = v[path];
      if (val == null) return null; return items[path]?.type === 'date' ? dayNum(val) : val;
    };
    const calcInputs = { 'PREOP.VSBMI': ['PREOP.WEIGHT', 'PREOP.HEIGHT'] };
    for (const c of checks) {
      if (c.kind !== 'ast') continue;
      if (checkPasses(c, typedGet(c.form))) continue;
      const paths = c.refs.map((p) => (p.includes('.') ? p : `${c.form}.${p}`)).flatMap((p) => calcInputs[p] || [p]).filter((p) => items[p]?.type !== 'calc');
      for (const p of paths) if (!held.has(p)) q(p, v[p] == null ? '' : String(v[p]), c.id, c.msg);
    }
    calc();
    const rec = { SUBJID: subj, sheetRow };
    for (const p of Object.keys(items)) rec[p] = held.has(p) ? null : v[p] ?? null;
    for (const p of ['PREOP.VSBMI', 'PREOP.CRCL', 'PREOP.ES2', 'POSTOP.LOSPO']) rec[p] = v[p];
    if (held.has('POSTOP.DSCHDAT') || held.has('POSTOP.DSCHSTAT')) rec['POSTOP.DTHDAT'] = null;
    out.push(rec);
  });
  return { records: out, queries, log };
}

// ---------------- first-draft script ----------------
export function naiveImport(rows, design) {
  const items = {}; for (const f of Object.values(design.forms)) for (const it of f.items) items[`${f.id}.${it.id}`] = it;
  const out = []; let phiCarried = 0, lost = 0;
  rows.forEach((raw, idx) => {
    const v = { SUBJID: `ROW-${idx + 2}`, sheetRow: idx + 2 };
    for (const col of PHI_COLUMNS) { v[col] = raw[col]; if (raw[col] && (col !== 'Notes' || PHI_RX.some((rx) => rx.test(raw[col])))) phiCarried++; }
    for (const [col, [f, id]] of Object.entries(COLMAP)) {
      const path = `${f}.${id}`, it = items[path], s = String(raw[col] ?? '').trim();
      if (it.type === 'date') { const p = parseDate(s, { serial: false }); v[path] = p.v || null; continue; }
      if (it.type === 'number') { const n = parseFloat(s); v[path] = Number.isFinite(n) ? n : null; continue; }
      if (it.cl === 'NY') { v[path] = s.toLowerCase().startsWith('y') ? 'Y' : 'N'; continue; }
      const k = s.toLowerCase(), cl = design.codelists[it.cl];
      const hit = cl.items.find((c) => c.code.toLowerCase() === k || c.label.toLowerCase() === k);
      v[path] = hit ? hit.code : null;
    }
    v['POSTOP.DTHDAT'] = v['POSTOP.DSCHSTAT'] === 'DEAD' ? v['POSTOP.DSCHDAT'] : null;
    // first draft scores EuroSCORE II with blanks read as the baseline answer
    const d = (p, dflt) => (v[p] == null ? dflt : v[p]);
    v['PREOP.CRCL'] = crcl(v['DM.DMAGE'], v['PREOP.WEIGHT'], v['PREOP.CREAT'], v['DM.SEX']);
    v['PREOP.ES2'] = es2Percent({ DMAGE: d('DM.DMAGE', 60), SEX: d('DM.SEX', 'M'), CRCL: d('PREOP.CRCL', 90), DIALYS: v['PREOP.DIALYS'], ECA: v['PREOP.ECA'], POORMOB: v['PREOP.POORMOB'], PRVCSURG: v['PREOP.PRVCSURG'], CLD: v['PREOP.CLD'], ACTENDO: v['PREOP.ACTENDO'], CRITPRE: v['PREOP.CRITPRE'], DIABETES: d('PREOP.DIABETES', 'NONE'), NYHA: d('PREOP.NYHA', '1'), CCS4: v['PREOP.CCS4'], LVEF: d('PREOP.LVEF', 60), RECMI: v['PREOP.RECMI'], PHTN: d('PREOP.PHTN', 'NO'), URGENCY: d('PREOP.URGENCY', 'ELECT'), WEIGHTINT: d('PREOP.WEIGHTINT', 'CABG'), AORTA: v['PREOP.AORTA'] });
    out.push(v);
  });
  return { records: out, phiCarried, lost };
}

// ---------------- independent audit ----------------
// Scores each imported value against the hidden truth: correct, wrong (a value that is not the truth),
// queried (held back with a query) or lost (blank, no query).
export function audit(truths, rows, imp, nai) {
  const fields = Object.values(COLMAP).map(([f, id]) => `${f}.${id}`);
  const tKey = (p) => p.split('.')[1];
  // weights within 0.5 kg count as the same value: a whole-pound entry carries less precision than 0.1 kg
  const same = (a, b, p) => (a == null && b == null) || (a != null && b != null && (String(a) === String(b) || (p === 'PREOP.WEIGHT' && Math.abs(a - b) <= 0.5)));
  const score = (records, isImporter) => {
    const s = { correct: 0, wrong: 0, queried: 0, lost: 0, extraSubjects: 0, es2Off: 0, es2Held: 0, wrongByField: {}, wrongList: [] };
    const qset = isImporter ? new Set(imp.queries.map((q) => `${q.sheetRow}|${q.field}`)) : new Set();
    for (const rec of records) {
      const t = truths[rec.sheetRow - 2];
      if (!t) { s.extraSubjects++; continue; }
      for (const p of fields) {
        const tv = t[tKey(p)], iv = rec[p];
        if (same(iv, tv, p)) s.correct++;
        else if (iv == null) { if (qset.has(`${rec.sheetRow}|${p}`)) s.queried++; else s.lost++; }
        else { s.wrong++; s.wrongByField[p] = (s.wrongByField[p] || 0) + 1; if (s.wrongList.length < 400) s.wrongList.push({ sheetRow: rec.sheetRow, field: p, value: iv, truth: tv }); }
      }
      if (rec['PREOP.ES2'] == null) s.es2Held++;
      else if (t.ES2 != null && Math.abs(rec['PREOP.ES2'] - t.ES2) > 0.1) s.es2Off++;
    }
    s.compared = s.correct + s.wrong + s.queried + s.lost;
    return s;
  };
  return { fields: fields.length, importer: score(imp.records, true), naive: score(nai.records, false) };
}

export function importCsv(records, design) {
  const cols = ['SUBJID']; for (const f of Object.values(design.forms)) for (const it of f.items) cols.push(`${f.id}.${it.id}`);
  const q = (x) => (x == null ? '' : /[",\n]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : String(x));
  return [cols.join(','), ...records.map((r) => cols.map((c) => q(r[c])).join(','))].join('\n') + '\n';
}
export { HEADERS };
