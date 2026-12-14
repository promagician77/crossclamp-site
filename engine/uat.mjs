// UAT script generator. For every data check, visibility condition and calculated item in a design it writes
// test rows: inputs, and the expected result taken from the specification (the expression tree, or reference
// vectors for calculations). tools/uat_exec.mjs then runs the generated Viedoc-style JavaScript on the same rows.
// In a Viedoc test environment the same rows are the UAT script a tester follows.
import { evalAst, checkPasses, dayNum } from './expr.mjs';
import { crcl, es2Percent } from './euroscore.mjs';
import { CALC_INPUTS } from './studies.mjs';
import { itemAt } from './emit.mjs';
import { rng } from './rng.mjs';

const BASE = '2024-03-11';
const addDays = (iso, n) => { const d = new Date(Date.UTC(...iso.split('-').map((x, i) => (i === 1 ? x - 1 : +x)))); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Reference vectors for EuroSCORE II: the published worked example (age 65, male, NYHA II, elective isolated
// CABG, everything else at baseline: 0.64%) and values from the separate Python implementation.
export const ES2_VECTORS = [
  { src: 'published example', in: { DMAGE: 65, SEX: 'M', DIALYS: 'N', CRCL: 90, ECA: 'N', POORMOB: 'N', PRVCSURG: 'N', CLD: 'N', ACTENDO: 'N', CRITPRE: 'N', DIABETES: 'NONE', NYHA: '2', CCS4: 'N', LVEF: 60, RECMI: 'N', PHTN: 'NO', URGENCY: 'ELECT', WEIGHTINT: 'CABG', AORTA: 'N' }, out: 0.64 },
  { src: 'python', in: { DMAGE: 55, SEX: 'M', DIALYS: 'N', CRCL: 95, ECA: 'N', POORMOB: 'N', PRVCSURG: 'N', CLD: 'N', ACTENDO: 'N', CRITPRE: 'N', DIABETES: 'NONE', NYHA: '1', CCS4: 'N', LVEF: 60, RECMI: 'N', PHTN: 'NO', URGENCY: 'ELECT', WEIGHTINT: 'CABG', AORTA: 'N' }, out: 0.5 },
  { src: 'python', in: { DMAGE: 78, SEX: 'F', DIALYS: 'N', CRCL: 42.5, ECA: 'Y', POORMOB: 'N', PRVCSURG: 'Y', CLD: 'Y', ACTENDO: 'N', CRITPRE: 'N', DIABETES: 'INSULIN', NYHA: '3', CCS4: 'N', LVEF: 35, RECMI: 'N', PHTN: 'MOD', URGENCY: 'URGENT', WEIGHTINT: 'TWO', AORTA: 'N' }, out: 53.82 },
  { src: 'python', in: { DMAGE: 62, SEX: 'M', DIALYS: 'N', CRCL: 70, ECA: 'N', POORMOB: 'N', PRVCSURG: 'N', CLD: 'N', ACTENDO: 'N', CRITPRE: 'Y', DIABETES: 'NONE', NYHA: '4', CCS4: 'N', LVEF: 55, RECMI: 'N', PHTN: 'NO', URGENCY: 'EMERG', WEIGHTINT: 'ONENON', AORTA: 'Y' }, out: 12.72 },
  { src: 'python', in: { DMAGE: 48, SEX: 'F', DIALYS: 'Y', CRCL: 12, ECA: 'N', POORMOB: 'Y', PRVCSURG: 'N', CLD: 'N', ACTENDO: 'Y', CRITPRE: 'N', DIABETES: 'ORAL', NYHA: '3', CCS4: 'N', LVEF: 25, RECMI: 'N', PHTN: 'SEV', URGENCY: 'URGENT', WEIGHTINT: 'ONENON', AORTA: 'N' }, out: 14.22 },
  { src: 'missing input', in: { DMAGE: 70, SEX: 'M', DIALYS: 'N', CRCL: 80, ECA: 'N', POORMOB: 'N', PRVCSURG: 'N', CLD: 'N', ACTENDO: 'N', CRITPRE: 'N', DIABETES: 'NONE', NYHA: '2', CCS4: 'N', LVEF: null, RECMI: 'N', PHTN: 'NO', URGENCY: 'ELECT', WEIGHTINT: 'CABG', AORTA: 'N' }, out: null },
];

export function typed(design, at, path, v) {
  if (v == null || v === '') return null;
  const it = itemAt(design, at[path]);
  return it && it.type === 'date' ? dayNum(v) : v;
}
export function calcValue(design, item, get) {
  const c = item.calc;
  if (c.kind === 'ast') { for (const p of c.refs) if (get(p) == null) return null; return evalAst(c.ast, get); }
  const m = CALC_INPUTS[c.kind];
  if (c.kind === 'crcl') return crcl(get(m.DMAGE), get(m.WEIGHT), get(m.CREAT), get(m.SEX));
  const x = {}; for (const [k, p] of Object.entries(m)) x[k] = get(p);
  return es2Percent(x);
}

function literals(ast, out = []) {
  if (!ast) return out;
  if (typeof ast.lit === 'number') out.push(ast.lit);
  for (const a of ast.args || []) literals(a, out);
  return out;
}
function pool(design, at, path, lits) {
  const it = itemAt(design, at[path]);
  if (!it) return ['x'];
  if (it.type === 'date' && (it.id === 'BRTHDAT' || it.cdash === 'BRTHDAT')) { const dob = `${Number(BASE.slice(0, 4)) - 50}${BASE.slice(4)}`; return [-1, 0, 1].map((n) => addDays(dob, n)); }
  if (it.type === 'date') return [-31, -1, 0, 1, 30, 31].map((n) => addDays(BASE, n));
  if (['radio', 'checkbox', 'dropdown'].includes(it.type)) return (design.codelists[it.cl]?.items || []).map((c) => c.code);
  if (it.type === 'number' || it.type === 'calc') {
    const step = Math.pow(10, -(it.dec || 0));
    const min = it.min ?? 0, max = it.max ?? 100;
    const P = Math.min(max, Math.max(min, 50));
    const s = new Set([min, max, Math.round((min + max) / 2 / step) * step, P, P + step, P - step]);
    for (const l of lits) for (const d of [-step, 0, step]) s.add(Math.round((l + d) / step) * step);
    return [...s].filter((v) => v >= min && v <= max).map((v) => Math.round(v * 1e6) / 1e6).sort((a, b) => a - b);
  }
  return ['x'];
}
function combos(pools, cap, seedKey) {
  const total = pools.reduce((a, p) => a * p.length, 1);
  const out = [];
  if (total <= cap) {
    const idx = pools.map(() => 0);
    for (let n = 0; n < total; n++) {
      out.push(idx.map((i, k) => pools[k][i]));
      for (let k = pools.length - 1; k >= 0; k--) { idx[k]++; if (idx[k] < pools[k].length) break; idx[k] = 0; }
    }
    return out;
  }
  const r = rng(seedKey);
  for (let n = 0; n < cap; n++) out.push(pools.map((p) => p[Math.floor(r() * p.length)]));
  return out;
}

export function casesForCheck(design, form, check) {
  if (check.kind === 'js') return (check.cases || []).map((c) => ({ ...c }));
  const refs = check.refs, lits = literals(check.ast);
  const pools = refs.map((p) => pool(design, check.at, p, lits));
  const all = combos(pools, 3000, `${design.id}:${form.id}:${check.id}`);
  const getFor = (vals) => (p) => typed(design, check.at, p, vals[refs.indexOf(p)]);
  let fire = null, pass = null, boundary = null;
  for (const vals of all) {
    const ok = checkPasses(check, getFor(vals));
    if (!ok && !fire) fire = vals;
    if (ok && !pass && vals.every((v) => v != null)) pass = vals;
    if (ok && !boundary && refs.length >= 2) {
      const nums = vals.filter((v) => typeof v === 'number' || /^\d{4}-/.test(String(v)));
      if (nums.length >= 2 && new Set(nums.map(String)).size < nums.length) boundary = vals;
    }
    if (fire && pass && (boundary || refs.length < 2)) break;
  }
  const rows = [];
  const add = (vals, expect) => { if (vals) rows.push({ inputs: Object.fromEntries(refs.map((p, i) => [p, vals[i]])), expect }); };
  add(fire, 'fires'); add(pass, 'passes');
  if (boundary && JSON.stringify(boundary) !== JSON.stringify(pass)) add(boundary, 'passes');
  if (pass && check.needs.length) { const v = pass.slice(); v[refs.indexOf(check.needs[0])] = null; add(v, 'passes'); }
  return rows;
}

export function casesForVis(design, form, item) {
  const v = item.vis, refs = v.refs;
  const pools = refs.map((p) => pool(design, v.at, p, literals(v.ast)));
  let shown = null, hidden = null;
  for (const vals of combos(pools, 3000, `${design.id}:${form.id}:${item.id}:vis`)) {
    const get = (p) => typed(design, v.at, p, vals[refs.indexOf(p)]);
    const on = !!evalAst(v.ast, get);
    if (on && !shown) shown = vals; if (!on && !hidden) hidden = vals;
    if (shown && hidden) break;
  }
  const rows = [];
  if (shown) rows.push({ inputs: Object.fromEntries(refs.map((p, i) => [p, shown[i]])), expect: 'shown' });
  if (hidden) rows.push({ inputs: Object.fromEntries(refs.map((p, i) => [p, hidden[i]])), expect: 'hidden' });
  return rows;
}

export function casesForCalc(design, form, item) {
  if (item.calc.kind === 'es2') {
    const m = CALC_INPUTS.es2;
    return ES2_VECTORS.map((v) => ({ inputs: Object.fromEntries(Object.entries(v.in).map(([k, val]) => [m[k], val])), expect: v.out, src: v.src }));
  }
  return (item.vectors || []).map((v) => ({ inputs: { ...v.in }, expect: v.out, src: 'hand-computed' }));
}

const sysCases = (it) => {
  const rows = [];
  if (it.min != null && it.type === 'number') {
    const s = Math.pow(10, -(it.dec || 0)); const f = (x) => Math.round(x / s) * s;
    rows.push([f(it.min), 'accepted'], [f(it.max), 'accepted'], [f(it.min - s), 'range warning'], [f(it.max + s), 'range warning']);
  }
  if (it.req) rows.push(['(left empty)', 'required warning']);
  return rows;
};

// Interpreter view of a case: what the specification says should happen.
export function specOutcome(design, form, kind, target, inputs) {
  if (kind === 'check') {
    const c = form.checks.find((x) => x.id === target);
    if (c.kind === 'js') return null;
    return checkPasses(c, (p) => typed(design, c.at, p, inputs[p])) ? 'passes' : 'fires';
  }
  const it = form.items.find((x) => x.id === target);
  if (kind === 'vis') return evalAst(it.vis.ast, (p) => typed(design, it.vis.at, p, inputs[p])) ? 'shown' : 'hidden';
  return calcValue(design, it, (p) => typed(design, it.calc.at, p, inputs[p]));
}

export function buildUat(design) {
  const cases = [], manual = [], coverage = {};
  for (const ev of design.events) for (const fid of ev.forms) {
    const form = design.forms[fid]; if (!form) continue;
    const push = (kind, target, rows) => {
      const key = `${fid}.${target}`;
      coverage[key] = coverage[key] || { kind, form: fid, target, fires: 0, passes: 0, shown: 0, hidden: 0, vectors: 0, raw: false };
      rows.forEach((r, i) => {
        const cv = coverage[key];
        if (r.expect === 'fires') cv.fires++; else if (r.expect === 'passes') cv.passes++; else if (r.expect === 'shown') cv.shown++; else if (r.expect === 'hidden') cv.hidden++; else cv.vectors++;
        cases.push({ id: `${design.id}-${fid}-${target}-${i + 1}`, study: design.id, event: ev.id, form: fid, kind, target, ...r });
      });
    };
    for (const c of form.checks) { push('check', c.id, casesForCheck(design, form, c)); if (c.kind === 'js') coverage[`${fid}.${c.id}`].raw = true; }
    for (const it of form.items) {
      if (it.vis) push('vis', it.id, casesForVis(design, form, it));
      if (it.calc) push('calc', it.id, casesForCalc(design, form, it));
      for (const [val, exp] of sysCases(it)) manual.push({ study: design.id, form: fid, item: it.id, input: val, expect: exp });
    }
  }
  for (const c of cases) c.spec = specOutcome(design, design.forms[c.form], c.kind, c.target, c.inputs);
  return { cases, manual, coverage };
}
