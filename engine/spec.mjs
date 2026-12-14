// Handoff files: the build spec a builder follows in Viedoc Designer, the edit checks with their JavaScript,
// code lists, the STS crosswalk, and the UAT scripts.
import { emitCheckFor, emitVis, emitCalc, visText } from './emit.mjs';
import { CODELISTS, MODULES } from './library.mjs';

export const csvCell = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
export const csv = (header, rows) => [header.join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n') + '\n';
const oneLine = (s) => (s == null ? '' : String(s).replace(/\s*\n\s*/g, ' '));

export function buildSpecCsv(design) {
  const rows = [];
  for (const ev of design.events) for (const fid of ev.forms) {
    const f = design.forms[fid];
    f.items.forEach((it, i) => rows.push([ev.id, f.id, f.name, f.group, i + 1, it.id, it.out || '', it.label, it.type, it.dec ?? '', it.unit || '', it.min ?? '', it.max ?? '', it.cl || '', it.req ? 'Yes' : 'No',
      visText(it), oneLine(emitVis(design, f, it)), oneLine(emitCalc(design, f, it)), it.cdash || '', it.sts ? it.sts.name : '', it.sts ? it.sts.match : '', f.fromLibrary ? 'library' : 'study-specific']));
  }
  return csv(['Event ID', 'Form ID', 'Form name', 'Item group ID', 'Order', 'Item ID', 'Output Field ID', 'Label', 'Type', 'Decimal digits', 'Unit', 'Min', 'Max', 'Code list', 'Required',
    'Visibility', 'Visibility JavaScript', 'Function logic (JavaScript)', 'CDASH variable', 'STS ACSD v4.20.1 short name', 'STS match', 'Source'], rows);
}
export function checksCsv(design) {
  const rows = [];
  for (const ev of design.events) for (const fid of ev.forms) {
    const f = design.forms[fid];
    for (const c of f.checks) rows.push([ev.id, f.id, c.id, c.item, oneLine(emitCheckFor(design, f, c)), c.msg, 'No']);
  }
  return csv(['Event ID', 'Form ID', 'Check ID', 'On item', 'True constraint expression (JavaScript)', 'Query message when false', 'Prevent form save'], rows);
}
export function codelistsCsv() {
  const rows = [];
  for (const [id, cl] of Object.entries(CODELISTS)) cl.items.forEach((c, i) => rows.push([id, cl.name, i + 1, c.code, c.label, c.sub || '', cl.ct || '']));
  return csv(['Code list', 'Name', 'Order', 'Code', 'Label', 'CDISC submission value', 'CDISC CT code'], rows);
}
export function stsCsv() {
  const rows = [];
  for (const m of MODULES) for (const it of m.items) if (it.sts) rows.push([m.id, it.id, it.label, it.sts.name, it.sts.seq ?? '', it.sts.match, it.sts.note || '']);
  return csv(['Form ID', 'Item ID', 'Label', 'STS short name', 'STS SeqNo', 'Match', 'Note'], rows);
}
export function jsListing(design) {
  const out = [`// ${design.title}, design version ${design.version}`, '// Viedoc-style JavaScript for every data check, visibility condition and function in this design.', '// Generated from the library; run against the UAT rows in uat_' + design.id + '.csv.', ''];
  for (const ev of design.events) for (const fid of ev.forms) {
    const f = design.forms[fid];
    for (const it of f.items) {
      if (it.vis && !it.vis.simple) out.push(`// ${ev.id}.${f.id}.${it.id} visibility (show when true)`, emitVis(design, f, it), '');
      if (it.calc) out.push(`// ${ev.id}.${f.id}.${it.id} function logic`, emitCalc(design, f, it), '');
    }
    for (const c of f.checks) out.push(`// ${ev.id}.${f.id} data check ${c.id} on ${c.item}: "${c.msg}"`, emitCheckFor(design, f, c), '');
  }
  return out.join('\n');
}
export function inputsText(design, c) {
  const form = design.forms[c.form];
  const owner = c.kind === 'check' ? form.checks.find((x) => x.id === c.target) : form.items.find((x) => x.id === c.target);
  const at = c.kind === 'check' ? owner.at : c.kind === 'vis' ? owner.vis.at : owner.calc.at;
  return Object.entries(c.inputs).map(([p, v]) => { const r = at[p]; const n = r ? (r.form === form.id ? r.item : `${r.event}.${r.form}.${r.item}`) : p; return `${n} = ${v == null ? '(empty)' : v}`; }).join('; ');
}
export function uatCsv(design, cases) {
  const exp = (c) => (c.kind === 'check' ? (c.expect === 'fires' ? 'query raised' : 'no query') : c.kind === 'vis' ? c.expect : c.expect == null ? '(empty)' : String(c.expect));
  const act = (c) => (c.kind === 'check' ? (c.actual === 'fires' ? 'query raised' : 'no query') : c.kind === 'vis' ? c.actual : c.actual == null ? '(empty)' : String(c.actual));
  return csv(['Case', 'Event ID', 'Form ID', 'Type', 'Check / item', 'Enter', 'Expected (from the specification)', 'Actual (generated JavaScript, Node)', 'Result'],
    cases.map((c) => [c.id, c.event, c.form, c.kind === 'check' ? 'data check' : c.kind === 'vis' ? 'visibility' : 'function', c.target, inputsText(design, c), exp(c), act(c), c.ok ? 'pass' : 'FAIL']));
}
export function uatManualCsv(manual) {
  return csv(['Study', 'Form ID', 'Item ID', 'Enter', 'Expected in Viedoc'], manual.map((m) => [m.study, m.form, m.item, m.input, m.expect]));
}
