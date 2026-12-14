// A synthetic legacy chart-review spreadsheet for R-01: 412 cardiac operations from 2019 to 2024, typed by
// several abstractors with their own habits. Every row has a hidden truth; the mess is injected on top with
// seeded random streams, so the importer and the first-draft script are scored against the same truth.
// All names, MRNs and values are invented.
import { rng, weighted, normal, pick } from './rng.mjs';
import { isoOf, dayNum } from './expr.mjs';
import { crcl, es2Percent } from './euroscore.mjs';

export const LEGACY = { n: 412, seed: 'patapsco-r01', from: '2019-01-01', to: '2024-12-31' };
export const HEADERS = ['MRN', 'Patient', 'Surg Date', 'Adm Date', 'D/C Date', 'Age', 'Sex', 'Wt', 'Ht (cm)', 'Creat', 'HD pre-op', 'Diabetes', 'ECA', 'Poor mobility', 'Prior cardiac surg', 'CLD', 'Endocarditis', 'Critical', 'NYHA', 'CCS4', 'EF', 'MI <90d', 'PH', 'Urgency', 'Procedure weight', 'Thoracic aorta', 'On pump', 'CPB min', 'XC min', 'AKI stage', 'New HD', 'Stroke', 'Vent hrs', 'D/C status', '30d status', 'Notes'];
const LAST = ['Okafor', 'Brennan', 'Whitlock', 'Delgado', 'Nakamura', 'Fairbanks', 'Osei', 'Lindqvist', 'Marchetti', 'Abernathy', 'Quintero', 'Halvorsen', 'Achebe', 'Castellanos', 'Pemberton', 'Yilmaz', 'Kowalczyk', 'Thibodeaux', 'Ramaswamy', 'Ellery'];
const FIRST = ['Dorothy', 'Marcus', 'Lena', 'Harold', 'Grace', 'Tomas', 'Imani', 'Walter', 'Rosa', 'Desmond', 'Ingrid', 'Calvin', 'Nadia', 'Bernard', 'Yvonne', 'Elias', 'Mae', 'Rudy', 'Priya', 'Otis'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
export const YN_FIELDS = { 'HD pre-op': 'DIALYS', ECA: 'ECA', 'Poor mobility': 'POORMOB', 'Prior cardiac surg': 'PRVCSURG', CLD: 'CLD', Endocarditis: 'ACTENDO', Critical: 'CRITPRE', CCS4: 'CCS4', 'MI <90d': 'RECMI', 'Thoracic aorta': 'AORTA', 'On pump': 'CPB', 'New HD': 'NEWRRT', Stroke: 'STROKE' };

function truthRow(i) {
  const r = rng(`${LEGACY.seed}:truth:${i}`);
  const d0 = dayNum(LEGACY.from), d1 = dayNum(LEGACY.to);
  const t = {};
  t.SURGDAT = isoOf(d0 + Math.floor(r() * (d1 - d0 + 1)));
  t.URGENCY = weighted(r, [['ELECT', 55], ['URGENT', 38], ['EMERG', 6], ['SALV', 1]]);
  const admBack = t.URGENCY === 'EMERG' || t.URGENCY === 'SALV' ? 0 : t.URGENCY === 'URGENT' ? weighted(r, [[1, 30], [2, 25], [3, 20], [5, 15], [8, 10]]) : weighted(r, [[0, 45], [1, 50], [2, 5]]);
  t.ADMDAT = isoOf(dayNum(t.SURGDAT) - admBack);
  t.DMAGE = clamp(Math.round(normal(r, 66, 10)), 25, 92);
  t.SEX = r() < 0.28 ? 'F' : 'M';
  t.HEIGHT = Math.round(t.SEX === 'F' ? normal(r, 162, 6.5) : normal(r, 176, 7));
  const bmi = clamp(normal(r, 29, 5.5), 17, 52);
  t.WEIGHT = r1(bmi * (t.HEIGHT / 100) ** 2);
  t.DIALYS = r() < 0.03 ? 'Y' : 'N';
  t.CREAT = t.DIALYS === 'Y' ? r2(4 + r() * 5) : r2(clamp(Math.exp(normal(r, 0, 0.28)) * (t.SEX === 'F' ? 0.85 : 1), 0.4, 6));
  t.DIABETES = weighted(r, [['NONE', 58], ['DIET', 5], ['ORAL', 22], ['INSULIN', 15]]);
  t.ECA = r() < 0.14 ? 'Y' : 'N'; t.POORMOB = r() < 0.04 ? 'Y' : 'N'; t.PRVCSURG = r() < 0.06 ? 'Y' : 'N';
  t.CLD = r() < 0.13 ? 'Y' : 'N'; t.ACTENDO = r() < 0.03 ? 'Y' : 'N';
  t.CRITPRE = r() < (t.URGENCY === 'EMERG' || t.URGENCY === 'SALV' ? 0.35 : 0.02) ? 'Y' : 'N';
  t.NYHA = weighted(r, [['1', 22], ['2', 41], ['3', 28], ['4', 9]]);
  t.CCS4 = r() < 0.06 ? 'Y' : 'N';
  t.LVEF = Math.round(clamp(normal(r, 53, 11), 12, 75));
  t.RECMI = r() < (t.URGENCY === 'ELECT' ? 0.06 : 0.22) ? 'Y' : 'N';
  t.PHTN = weighted(r, [['NO', 72], ['MOD', 21], ['SEV', 7]]);
  t.AORTA = r() < 0.07 ? 'Y' : 'N';
  t.WEIGHTINT = t.AORTA === 'Y' ? weighted(r, [['ONENON', 50], ['TWO', 40], ['THREEPL', 10]]) : weighted(r, [['CABG', 59], ['ONENON', 25], ['TWO', 14], ['THREEPL', 2]]);
  t.CPB = t.WEIGHTINT === 'CABG' && r() < 0.12 ? 'N' : 'Y';
  t.CPBTIME = t.CPB === 'Y' ? Math.round(clamp(normal(r, 110 + (t.WEIGHTINT === 'CABG' ? 0 : 35), 35), 40, 400)) : null;
  t.XCLAMP = t.CPB === 'Y' ? Math.round(t.CPBTIME * (0.55 + r() * 0.25)) : null;
  t.CRCL = crcl(t.DMAGE, t.WEIGHT, t.CREAT, t.SEX);
  t.ES2 = es2Percent(t);
  const stage = weighted(r, [['0', 72], ['1', 17], ['2', 6], ['3', 5]]);
  t.AKISTG = t.DIALYS === 'Y' ? '0' : stage;
  t.NEWRRT = t.AKISTG === '3' && r() < 0.45 ? 'Y' : 'N';
  t.STROKE = r() < 0.015 ? 'Y' : 'N';
  t.VENTHRS = r1(clamp(Math.exp(normal(r, Math.log(7), 0.8)), 1, 900));
  const los = Math.max(3, Math.round(normal(r, 7, 3))) + (t.AKISTG === '3' ? 6 : 0) + (t.STROKE === 'Y' ? 5 : 0);
  t.DSCHDAT = isoOf(dayNum(t.SURGDAT) + los);
  t.DSCHSTAT = r() < Math.min(0.6, (t.ES2 || 1) / 100) ? 'DEAD' : 'ALIVE';
  t.DTHDAT = t.DSCHSTAT === 'DEAD' ? t.DSCHDAT : null;
  t.MORT30 = t.DSCHSTAT === 'DEAD' ? (los <= 30 ? 'DEAD' : 'ALIVE') : weighted(r, [['ALIVE', 965], ['DEAD', 5], ['UNK', 30]]);
  t.MRN = String(4000000 + Math.floor(r() * 5999999));
  t.PATIENT = `${pick(r, LAST)}, ${pick(r, FIRST)}`;
  return t;
}

// ---- how an abstractor writes a value ----
function fmtDate(iso, style) {
  const [y, m, d] = iso.split('-').map(Number);
  if (style === 'mdY') return `${m}/${d}/${y}`;
  if (style === 'ISO') return iso;
  if (style === 'dMony') return `${String(d).padStart(2, '0')}-${MON[m - 1]}-${String(y).slice(2)}`;
  if (style === 'mdy') return `${m}/${d}/${String(y).slice(2)}`;
  if (style === 'serial') return String(Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000));
  throw new Error(style);
}
const YN_STYLE = { A: ['Y', 'N'], B: ['yes', 'no'], C: ['1', '0'], D: ['x', ''] };
const NYHA_STYLE = { a: (v) => v, b: (v) => ['', 'I', 'II', 'III', 'IV'][v], c: (v) => `class ${v}`, d: (v) => `NYHA ${['', 'I', 'II', 'III', 'IV'][v]}` };
const DIAB_TXT = { NONE: ['none', 'no', 'None'], DIET: ['diet', 'Diet only'], ORAL: ['oral', 'metformin', 'Oral'], INSULIN: ['insulin', 'IDDM', 'Insulin'] };
const URG_TXT = { ELECT: ['Elective', 'elective'], URGENT: ['Urgent', 'urgent'], EMERG: ['Emergent', 'Emergency'], SALV: ['Salvage'] };
const WOI_TXT = { CABG: ['Isolated CABG', 'CABG only'], ONENON: ['single non-CABG'], TWO: ['2 procedures'], THREEPL: ['3+'] };
const PH_TXT = { NO: ['none', 'no'], MOD: ['mod', 'moderate'], SEV: ['severe', 'sev'] };
const DSC_TXT = { ALIVE: ['Alive', 'Home', 'alive'], DEAD: ['Expired', 'Dead'] };
const M30_TXT = { ALIVE: ['alive', 'Alive'], DEAD: ['dead', 'Dead'], UNK: ['unknown', 'lost'] };
const PHI_NOTES = [(t) => `Pt ${t.PATIENT.split(',')[0]} called re: meds`, (t) => `MRN ${t.MRN} dup chart?`, (t, r) => `wife (${pick(r, FIRST)}) asked about rehab`, (t) => `${t.PATIENT} - redo sternotomy`, (t, r) => `daughter (${pick(r, FIRST)} ${t.PATIENT.split(',')[0]}) is HCP`];
const CLIN_NOTES = ['redo sternotomy', 'AF post-op, amio', 'IABP pre-op', 'transferred from OSH', 'chart incomplete, see op note', 'ECMO not used', 'returned to OR? see note'];

// mess types recorded per row, for the page and the audit
export function legacyRows() {
  const truths = [], rows = [], mess = [];
  for (let i = 0; i < LEGACY.n; i++) {
    const t = truthRow(i); truths.push(t);
    const r = rng(`${LEGACY.seed}:sheet:${i}`);
    const m = [];
    const ynStyle = weighted(r, [['A', 55], ['B', 20], ['C', 12], ['D', 13]]);
    const dStyle = weighted(r, [['mdY', 55], ['ISO', 15], ['dMony', 18], ['mdy', 12]]);
    const nyStyle = weighted(r, [['a', 50], ['b', 30], ['c', 10], ['d', 10]]);
    const row = {};
    const date = (iso, col) => { if (r() < 0.04) { m.push(['excel-serial', col]); return fmtDate(iso, 'serial'); } return fmtDate(iso, dStyle); };
    row.MRN = t.MRN; row.Patient = t.PATIENT;
    row['Surg Date'] = date(t.SURGDAT, 'Surg Date'); row['Adm Date'] = date(t.ADMDAT, 'Adm Date'); row['D/C Date'] = date(t.DSCHDAT, 'D/C Date');
    row.Age = String(t.DMAGE); row.Sex = pick(r, t.SEX === 'F' ? ['F', 'Female', 'female'] : ['M', 'Male', 'male']);
    row.Wt = String(t.WEIGHT); row['Ht (cm)'] = String(t.HEIGHT); row.Creat = String(t.CREAT);
    for (const [col, k] of Object.entries(YN_FIELDS)) row[col] = YN_STYLE[ynStyle][t[k] === 'Y' ? 0 : 1];
    if (ynStyle === 'D') m.push(['x-blank-style', 'yes/no columns']);
    row.Diabetes = pick(r, DIAB_TXT[t.DIABETES]);
    row.NYHA = NYHA_STYLE[nyStyle](Number(t.NYHA));
    row.EF = String(t.LVEF); row.PH = pick(r, PH_TXT[t.PHTN]);
    row.Urgency = pick(r, URG_TXT[t.URGENCY]); row['Procedure weight'] = pick(r, WOI_TXT[t.WEIGHTINT]);
    row['CPB min'] = t.CPBTIME == null ? '' : String(t.CPBTIME); row['XC min'] = t.XCLAMP == null ? '' : String(t.XCLAMP);
    row['AKI stage'] = pick(r, t.AKISTG === '0' ? ['0', 'none'] : [t.AKISTG, `stage ${t.AKISTG}`]);
    row['Vent hrs'] = String(t.VENTHRS);
    row['D/C status'] = pick(r, DSC_TXT[t.DSCHSTAT]); row['30d status'] = pick(r, M30_TXT[t.MORT30]);
    row.Notes = r() < 0.06 ? (m.push(['phi-in-notes', 'Notes']), pick(r, PHI_NOTES)(t, r)) : r() < 0.2 ? pick(r, CLIN_NOTES) : '';

    // detectable mess
    if (r() < 0.07) { row.Wt = `${Math.round(t.WEIGHT * 2.20462)} ${pick(r, ['lb', 'lbs'])}`; m.push(['pounds-with-unit', 'Wt']); }
    if (r() < 0.04) { row.Creat = String(Math.round(t.CREAT * 88.4)); m.push(['creatinine-umol', 'Creat']); }
    if (r() < 0.10) { row.EF = `${t.LVEF}%`; m.push(['percent-sign', 'EF']); }
    else if (r() < 0.07 && t.LVEF >= 14 && t.LVEF <= 73) { row.EF = `${t.LVEF - 2}-${t.LVEF + 2}`; m.push(['ef-range', 'EF']); }
    if (t.CPB === 'Y' && r() < 0.03) { [row['CPB min'], row['XC min']] = [row['XC min'], row['CPB min']]; m.push(['cpb-xc-swapped', 'CPB min']); }
    if (r() < 0.012) { const [y, mo, d] = t.DSCHDAT.split('-'); row['D/C Date'] = fmtDate(`${Number(y) - 9}-${mo}-${d}`, dStyle); m.push(['dc-year-typo', 'D/C Date']); }
    if (t.NEWRRT === 'Y' && r() < 0.5) { row['AKI stage'] = '2'; m.push(['rrt-aki-mismatch', 'AKI stage']); }
    if (t.DSCHSTAT === 'DEAD' && t.MORT30 === 'DEAD' && r() < 0.5) { row['30d status'] = 'alive'; m.push(['m30-contradiction', '30d status']); }
    // missing documentation (blank where truth has a value)
    for (const col of ['HD pre-op', 'ECA', 'Critical', 'CCS4', 'MI <90d', 'PH', 'EF', 'NYHA']) if (r() < 0.015 && row[col] !== '') { row[col] = ''; m.push(['blank', col]); }
    // undetectable typos: plausible values that no check can catch
    if (r() < 0.015) { const v = clamp(t.LVEF + pick(r, [-10, 10]), 5, 80); row.EF = String(v); m.push(['typo-ef', 'EF']); }
    if (r() < 0.01) { row.Age = String(clamp(t.DMAGE + pick(r, [-10, 10]), 18, 110)); m.push(['typo-age', 'Age']); }
    if (r() < 0.02 && !m.some((x) => x[0] === 'pounds-with-unit')) { row.Wt = String(Math.round(t.WEIGHT * 2.20462)); m.push(['pounds-no-unit', 'Wt']); }

    rows.push(row); mess.push(m.map(([type, col]) => ({ row: rows.length, type, col })));
    // duplicate rows pasted twice
    if (r() < 0.02) { rows.push({ ...row, Notes: row.Notes || 'see above' }); mess.push([{ row: rows.length, type: 'duplicate-row', col: 'all' }]); truths.push(null); }
  }
  return { truths, rows, mess };
}

export function toCsv(rows, headers = HEADERS) {
  const q = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [headers.join(','), ...rows.map((r) => headers.map((h) => q(r[h])).join(','))].join('\n') + '\n';
}
export function parseCsv(text) {
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); out.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  const [h, ...rest] = out;
  return rest.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
