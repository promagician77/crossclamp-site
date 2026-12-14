// Page logic. The engine modules in engine/ are the same files the Node tests run.
import { MODULES } from './engine/library.mjs';
import { assemble, assembleAll } from './engine/studies.mjs';
import { checkDesign } from './engine/checker.mjs';
import { PLANTS, withPlants } from './engine/plants.mjs';
import { emitCheckFor, emitVis, emitCalc, visText } from './engine/emit.mjs';
import { calcValue, typed } from './engine/uat.mjs';
import { checkPasses, evalAst } from './engine/expr.mjs';
import { RULES } from './engine/viedoc.mjs';
import { legacyRows, toCsv, parseCsv } from './engine/legacy.mjs';
import { importSheet, naiveImport, audit, COLMAP } from './engine/migrate.mjs';
import { inputsText } from './engine/spec.mjs';
import { SESSIONS } from './engine/training.mjs';

const $ = (s) => document.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const fmt = (n) => Number(n).toLocaleString('en-US');
const tag = (cls, text) => h('span', { class: `tag ${cls}`, text });

const [R, T, UAT] = await Promise.all(['data/results.json', 'data/tests.json', 'data/uat.json'].map((u) => fetch(u).then((r) => r.json())));
const S = assembleAll();
const LIBD = assemble({ id: 'LIB', title: 'Library preview', kind: 'prospective', summary: '', events: [{ id: 'ADM', name: 'Index admission', type: 'Scheduled', forms: MODULES.map((m) => m.id) }], omit: {}, draft: '1.0' });

// ---------------- tabs ----------------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function select(tab, focus = true) {
  for (const t of tabs) {
    const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (focus) tab.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (e) => {
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (k === undefined) return; e.preventDefault(); select(tabs[(k + tabs.length) % tabs.length]);
  });
});

// ---------------- library ----------------
const state = {};
const SAMPLE = {
  'DM.BRTHDAT': '1953-02-14', 'DM.DMAGE': '71', 'DM.SEX': 'F', 'DM.ETHNIC': 'NHISP', 'DM.RACE': ['WHITE'],
  'PREOP.ADMDAT': '2024-03-10', 'PREOP.HEIGHT': '163', 'PREOP.WEIGHT': '70.4', 'PREOP.CREAT': '1.12', 'PREOP.DIALYS': 'N', 'PREOP.DIABETES': 'ORAL', 'PREOP.ECA': 'N', 'PREOP.POORMOB': 'N', 'PREOP.PRVCSURG': 'N', 'PREOP.CLD': 'Y', 'PREOP.ACTENDO': 'N', 'PREOP.CRITPRE': 'N', 'PREOP.NYHA': '3', 'PREOP.CCS4': 'N', 'PREOP.LVEF': '45', 'PREOP.RECMI': 'N', 'PREOP.PASP': '38', 'PREOP.PHTN': 'MOD', 'PREOP.URGENCY': 'URGENT', 'PREOP.WEIGHTINT': 'TWO', 'PREOP.AORTA': 'N',
  'INTRAOP.SURGDAT': '2024-03-12', 'INTRAOP.PROC': ['CABG', 'AVR'], 'INTRAOP.NUMDIST': '3', 'INTRAOP.CPB': 'Y', 'INTRAOP.CPBTIME': '142', 'INTRAOP.XCLAMP': '151', 'INTRAOP.CIRCARR': 'N', 'INTRAOP.LOWTEMP': '34.2', 'INTRAOP.IABP': 'N', 'INTRAOP.TXRBC': '2',
  'POSTOP.DSCHDAT': '2024-03-19', 'POSTOP.DSCHSTAT': 'ALIVE', 'POSTOP.AKISTG': '1', 'POSTOP.NEWRRT': 'N', 'POSTOP.STROKE': 'N', 'POSTOP.REOPBLD': 'N', 'POSTOP.NEWAF': 'Y', 'POSTOP.DSWI': 'N', 'POSTOP.VENTHRS': '9.5', 'POSTOP.ICUHRS': '46',
  'FU30.MORT30': 'ALIVE', 'FU30.READM30': 'N', 'FU30.FUDAT': '2024-04-12',
  'AE.AETERM': 'Post-operative atrial fibrillation', 'AE.AESTDAT': '2024-03-14', 'AE.AEONGO': 'N', 'AE.AEENDAT': '2024-03-16', 'AE.AESEV': 'MOD', 'AE.AESER': 'N', 'AE.AEREL': 'POSS', 'AE.AEOUT': 'RECOV',
  'DS.DSDECOD': 'COMPL', 'DS.DSSTDAT': '2024-04-12',
};
const EXAMPLE = { 'DM.DMAGE': '65', 'DM.SEX': 'M', 'PREOP.HEIGHT': '178', 'PREOP.WEIGHT': '82', 'PREOP.CREAT': '0.9', 'PREOP.DIABETES': 'NONE', 'PREOP.NYHA': '2', 'PREOP.LVEF': '60', 'PREOP.PHTN': 'NO', 'PREOP.URGENCY': 'ELECT', 'PREOP.WEIGHTINT': 'CABG' };
for (const k of ['DIALYS', 'ECA', 'POORMOB', 'PRVCSURG', 'CLD', 'ACTENDO', 'CRITPRE', 'CCS4', 'RECMI', 'AORTA']) EXAMPLE[`PREOP.${k}`] = 'N';
Object.assign(state, SAMPLE);

const itemOf = (fid, iid) => LIBD.forms[fid]?.items.find((i) => i.id === iid);
function val(key) {
  const [f, i] = key.split('.'); const it = itemOf(f, i); let v = state[key];
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return null;
  if (it && (it.type === 'number')) { const n = Number(v); return Number.isFinite(n) ? n : null; }
  return v;
}
const getter = (at) => (p) => { const r = at[p]; return r ? typed(LIBD, at, p, val(`${r.form}.${r.item}`)) : null; };
function recompute() {
  for (const fid of Object.keys(LIBD.forms)) for (const it of LIBD.forms[fid].items) if (it.calc) {
    const v = calcValue(LIBD, it, getter(it.calc.at)); state[`${fid}.${it.id}`] = v == null ? null : String(v);
  }
}
let curMod = 'PREOP';
const rowRefs = {};
function renderModules() {
  const list = $('#modList'); list.replaceChildren();
  for (const m of MODULES) list.append(h('button', { type: 'button', 'aria-pressed': m.id === curMod, 'data-mod': m.id, onclick: () => { curMod = m.id; renderModules(); renderForm(); } },
    h('span', { text: `${m.name}` }), h('span', { class: 'cnt', text: `${m.items.length} items, ${m.checks.length} check${m.checks.length === 1 ? '' : 's'}` })));
}
function control(form, it) {
  const key = `${form.id}.${it.id}`, id = `f-${form.id}-${it.id}`;
  const set = (v) => { state[key] = v; recompute(); updateForm(); };
  if (it.type === 'calc') return h('div', { class: 'ctrl' }, h('output', { id, class: 'calcv', 'aria-label': it.label }), it.unit ? h('span', { class: 'unit', text: it.unit }) : null);
  if (it.type === 'radio' || it.type === 'checkbox') {
    const cl = LIBD.codelists[it.cl];
    const grp = h('div', { class: 'ctrl', role: it.type === 'radio' ? 'radiogroup' : 'group', 'aria-labelledby': `${id}-q` });
    for (const c of cl.items) {
      const inp = h('input', { type: it.type, name: id, value: c.code });
      const cur = state[key];
      inp.checked = it.type === 'radio' ? cur === c.code : Array.isArray(cur) && cur.includes(c.code);
      inp.addEventListener('change', () => {
        if (it.type === 'radio') set(c.code);
        else { const arr = new Set(Array.isArray(state[key]) ? state[key] : []); inp.checked ? arr.add(c.code) : arr.delete(c.code); set([...arr]); }
      });
      grp.append(h('label', { class: 'opt' }, inp, c.label));
    }
    return grp;
  }
  const type = it.type === 'date' ? 'date' : it.type === 'number' ? 'number' : 'text';
  const inp = h('input', { type, id, step: it.type === 'number' ? String(Math.pow(10, -(it.dec || 0))) : null, 'aria-labelledby': `${id}-q` });
  inp.value = state[key] ?? '';
  inp.addEventListener('change', () => set(inp.value));
  return h('div', { class: 'ctrl' }, inp, it.unit ? h('span', { class: 'unit', text: it.unit }) : null);
}
function renderForm() {
  const form = LIBD.forms[curMod], src = MODULES.find((m) => m.id === curMod);
  const sheet = $('#formSheet'); sheet.replaceChildren();
  sheet.append(h('div', { class: 'fhead' }, h('h3', { text: `${form.name}` }), h('span', { class: 'meta', text: `Form ID ${form.id}, item group ${form.group}, CDASH domain ${form.domain}${form.repeating ? ', repeating' : ''}` })));
  if (src.note) sheet.append(h('p', { class: 'small', text: src.note }));
  for (const k of Object.keys(rowRefs)) delete rowRefs[k];
  for (const it of form.items) {
    const id = `f-${form.id}-${it.id}`;
    const ann = h('div', { class: `ann${$('#annOn').checked ? '' : ' off'}` },
      h('span', {}, 'ID ', h('b', { text: it.id })),
      it.out && it.out !== it.id ? h('span', {}, 'exported as ', h('b', { text: it.out })) : null,
      it.cdash ? h('span', {}, 'CDASH ', h('b', { text: it.cdash })) : null,
      it.sts ? h('span', { class: `sts${$('#stsOn').checked ? '' : ' off'}` }, 'STS ', h('b', { text: it.sts.name }), it.sts.match === 'related' ? ' (related)' : '') : null,
      it.vis ? h('span', { text: `shown when ${it.vis.simple ? `${it.vis.simple.item} is ${it.vis.simple.is}` : 'condition'}` }) : null,
      it.calc ? h('span', { text: 'function' }) : null);
    const left = h('div', {}, h('div', { class: 'q', id: `${id}-q`, text: it.label + (it.req && it.type !== 'calc' ? '' : it.type === 'calc' ? '' : ' (optional)') }), it.help ? h('p', { class: 'help', text: it.help }) : null, ann);
    const hid = h('p', { class: 'hidnote', hidden: true });
    const right = h('div', {}, control(form, it), hid);
    const flags = h('div', { class: 'flags' });
    const row = h('div', { class: 'frow', 'data-item': it.id }, left, right, flags);
    sheet.append(row);
    rowRefs[it.id] = { row, flags, hid, right };
  }
  updateForm();
  renderCode();
}
function updateForm() {
  const form = LIBD.forms[curMod];
  for (const it of form.items) {
    const ref = rowRefs[it.id]; if (!ref) continue;
    let shown = true;
    if (it.vis) shown = !!evalAst(it.vis.ast, getter(it.vis.at));
    ref.row.classList.toggle('hidden-item', !shown);
    ref.hid.hidden = shown; ref.hid.textContent = shown ? '' : it.vis.simple ? `Hidden until ${it.vis.simple.item} is ${it.vis.simple.is}` : 'Hidden until its condition holds';
    ref.right.firstChild.hidden = !shown;
    if (it.type === 'calc') {
      const out = ref.right.querySelector('output'); const v = state[`${form.id}.${it.id}`];
      out.textContent = v == null ? (it.calc.kind === 'es2' ? 'Waiting for every input' : 'Waiting for inputs') : v;
      out.classList.toggle('empty', v == null);
    }
    ref.flags.replaceChildren();
    const v = val(`${form.id}.${it.id}`);
    if (shown && it.type === 'number' && v != null && ((it.min != null && v < it.min) || (it.max != null && v > it.max))) ref.flags.append(h('p', { class: 'qflag', text: `Range: ${v} is outside ${it.min} to ${it.max} ${it.unit || ''}.${it.id === 'CREAT' ? ' Looks like umol/L: divide by 88.4.' : ''}` }));
  }
  for (const c of form.checks) {
    const ref = rowRefs[c.item];
    if (!ref || ref.row.classList.contains('hidden-item')) continue; // no query on an item that is not shown
    if (checkPasses(c, getter(c.at)) === false) ref.flags.append(h('p', { class: 'qflag', text: `Query ${c.id}: ${c.msg}` }));
  }
}
function renderCode() {
  const host = $('#formCode'); host.replaceChildren();
  const d = S.R01.draft.forms[curMod] ? S.R01.draft : S.P01.draft;
  const form = d.forms[curMod];
  if (d.id !== 'R01') host.append(h('p', { class: 'small', text: `${form.name} is not in R-01; shown as written for P-01.` }));
  for (const it of form.items) {
    if (it.calc) host.append(h('div', { class: 'codeblk' }, h('p', { class: 'lbl', text: `${it.id}: function logic` }), h('pre', { class: 'code', tabindex: '0', 'aria-label': `${it.id} function logic`, text: emitCalc(d, form, it) })));
    if (it.vis && !it.vis.simple) host.append(h('div', { class: 'codeblk' }, h('p', { class: 'lbl', text: `${it.id}: visibility` }), h('pre', { class: 'code', tabindex: '0', text: emitVis(d, form, it) })));
  }
  for (const c of form.checks) host.append(h('div', { class: 'codeblk' }, h('p', { class: 'lbl', text: `${c.id} on ${c.item}: "${c.msg}"` }), h('pre', { class: 'code', tabindex: '0', 'aria-label': `${c.id} check expression`, text: emitCheckFor(d, form, c) })));
  if (!host.children.length) host.append(h('p', { class: 'small', text: 'No data checks or functions on this form.' }));
}
$('#annOn').addEventListener('change', () => document.querySelectorAll('.ann').forEach((a) => a.classList.toggle('off', !$('#annOn').checked)));
$('#stsOn').addEventListener('change', () => document.querySelectorAll('.ann .sts').forEach((a) => a.classList.toggle('off', !$('#stsOn').checked)));
$('#loadExample').addEventListener('click', () => { for (const k of Object.keys(state)) if (k.startsWith('PREOP.') || k.startsWith('DM.')) delete state[k]; Object.assign(state, EXAMPLE); recompute(); curMod = 'PREOP'; renderModules(); renderForm(); });
$('#loadPatient').addEventListener('click', () => { for (const k of Object.keys(state)) delete state[k]; Object.assign(state, SAMPLE); recompute(); renderForm(); });
$('#clearForm').addEventListener('click', () => { for (const k of Object.keys(state)) delete state[k]; recompute(); renderForm(); });
recompute(); renderModules(); renderForm();

// ---------------- studies ----------------
{
  const order = ['DM', 'PREOP', 'INTRAOP', 'POSTOP', 'FU30', 'AE', 'DS', 'AORTDX', 'ELIG'];
  const names = { AORTDX: 'Aortic Disease Details (study-specific)', ELIG: 'Eligibility (study-specific)' };
  const t = $('#matrix');
  t.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Form' }), ...R.studies.map((s) => h('th', { scope: 'col', text: s.id.replace(/(\D)(\d)/, '$1-$2') })))));
  const tb = h('tbody');
  for (const fid of order) {
    const nm = names[fid] || MODULES.find((m) => m.id === fid).name;
    tb.append(h('tr', {}, h('th', { scope: 'row' }, nm, ' ', h('code', { text: fid })), ...R.studies.map((s) => {
      const ev = s.events.find((e) => e.forms.includes(fid)); const f = s.forms.find((x) => x.id === fid);
      return h('td', { class: ev ? '' : 'dim' }, ev ? [h('code', { text: ev.id }), f.omitted.length ? ` (no ${f.omitted.join(', ')})` : ''] : 'not used');
    })));
  }
  t.append(tb);
  const cards = $('#studyCards');
  for (const s of R.studies) {
    const u = R.uat.studies[s.id];
    cards.append(h('article', { class: 'study' }, h('h3', { text: s.title }), h('p', { class: 'kind', text: `${s.kind === 'retrospective' ? 'Retrospective chart review' : 'Prospective study'}, design version ${s.version}${s.production ? ` (production ${s.production})` : ''}` }),
      h('p', { class: 'small', text: s.summary }),
      h('ul', { class: 'events', 'aria-label': `Events of ${s.id}` }, s.events.map((e) => h('li', { class: e.type === 'Common' ? 'common' : '' }, h('b', { text: e.id }), e.name))),
      h('ul', { class: 'facts' },
        h('li', { text: `${s.reuse.pct}% of items unchanged from the library (${s.reuse.library} of ${s.reuse.total}); ${s.reuse.studySpecific} study-specific` }),
        h('li', { text: `Build check: ${s.findings} findings` }),
        h('li', { text: `UAT rows: ${u.pass} of ${u.cases} agree; ${u.manual} range and required rows for Viedoc` }))));
  }
  const groups = new Map();
  for (const s of R.studies) for (const x of s.crossForm) { const k = `${x.owner}|${x.path}`; if (!groups.has(k)) groups.set(k, { owner: x.owner, path: x.path, kind: x.kind, by: {} }); groups.get(k).by[s.id] = x.written; }
  const xt = $('#xrefTable');
  xt.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Check or function' }), h('th', { scope: 'col', text: 'Library reference' }), ...R.studies.map((s) => h('th', { scope: 'col', text: `As written in ${s.id.replace(/(\D)(\d)/, '$1-$2')}` })))));
  const xb = h('tbody');
  for (const g of groups.values()) xb.append(h('tr', {}, h('td', {}, h('code', { text: g.owner }), ` ${g.kind}`), h('td', { class: 'mono', text: g.path }), ...R.studies.map((s) => h('td', { class: g.by[s.id] ? 'mono' : 'dim', text: g.by[s.id] || 'not in design' }))));
  xt.append(xb);
}

// ---------------- build check ----------------
{
  const box = $('#plantBoxes');
  for (const st of ['R01', 'R02', 'P01']) {
    box.append(h('p', { class: 'pgroup', text: `In ${st.replace(/(\D)(\d)/, '$1-$2')}` }));
    for (const p of PLANTS.filter((x) => x.study === st)) box.append(h('label', { class: 'pbox' }, h('input', { type: 'checkbox', value: p.id, checked: true }), h('code', { text: p.id }), h('span', { text: p.title })));
  }
  const run = () => {
    const ids = [...box.querySelectorAll('input:checked')].map((i) => i.value);
    const set = withPlants(S, ids);
    const F = Object.values(set).flatMap((s) => checkDesign(s.draft, { production: s.production }));
    const rules = new Set(F.map((f) => f.rule));
    const caught = PLANTS.filter((p) => ids.includes(p.id) && rules.has(p.rule)).length;
    const sum = $('#checkSummary');
    sum.textContent = ids.length ? `${F.length} findings from ${rules.size} rules; ${caught} of ${ids.length} ticked mistakes caught.` : `No mistakes ticked: ${F.length} findings on the clean designs.`;
    sum.dataset.findings = F.length; sum.dataset.caught = caught; sum.dataset.ticked = ids.length;
    const ol = $('#findings'); ol.replaceChildren();
    for (const f of F) ol.append(h('li', {}, h('div', { class: 'fr' }, tag(f.sev === 'error' ? 'error' : 'warn', f.sev === 'error' ? 'error' : 'warning'), h('code', { text: f.rule }), h('span', { class: 'where', text: `${f.study} ${f.where}` })), h('p', { text: f.msg })));
  };
  $('#plantForm').addEventListener('submit', (e) => { e.preventDefault(); run(); });
  $('#plantsNone').addEventListener('click', () => { box.querySelectorAll('input').forEach((i) => { i.checked = false; }); run(); });
  $('#plantsAll').addEventListener('click', () => { box.querySelectorAll('input').forEach((i) => { i.checked = true; }); run(); });
  run();
  const ul = $('#renameDeps'); for (const d of R.rename.deps) ul.append(h('li', { text: d }));
  const rt = $('#rulesTable');
  rt.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Rule' }), h('th', { scope: 'col', text: 'What it catches' }), h('th', { scope: 'col', text: 'Source' }), h('th', { scope: 'col', text: 'Planted mistake' }))));
  const rb = h('tbody');
  for (const r of RULES) { const p = PLANTS.find((x) => x.rule === r.id); rb.append(h('tr', {}, h('td', {}, h('code', { text: r.id })), h('td', { text: r.title }), h('td', { class: 'small', text: r.source }), h('td', { text: p ? p.id : 'tested on a fixture' }))); }
  rt.append(rb);
}

// ---------------- UAT ----------------
{
  const u = R.uat;
  const ul = $('#uatSummary');
  ul.append(h('li', {}, h('strong', { text: `${u.pass} of ${u.cases}` }), ` generated rows agree: ${u.byKind.check} for data checks, ${u.byKind.vis} for visibility, ${u.byKind.calc} for calculations.`));
  ul.append(h('li', {}, h('strong', { text: `${u.checksCovered} of ${u.checksTotal}` }), ' data checks have a row that raises the query and a row that does not.'));
  ul.append(h('li', {}, h('strong', { text: fmt(T.fuzz) }), ' random inputs: the generated JavaScript and the specification agree on every one.'));
  ul.append(h('li', {}, 'EuroSCORE II published example: ', h('strong', { text: `${u.es2Published.got}%` }), `; Python and JavaScript agree on ${T.es2.n} patients.`));
  ul.append(h('li', {}, h('strong', { text: fmt(u.manual) }), ' range and required rows, listed for testing in Viedoc (they are Viedoc settings, not scripts).'));
  const ss = $('#uatStudy'), fs = $('#uatForm');
  for (const s of R.studies) ss.append(h('option', { value: s.id, text: s.title }));
  const fill = () => { fs.replaceChildren(h('option', { value: '', text: 'All forms' })); for (const f of S[ss.value].draft.events.flatMap((e) => e.forms)) fs.append(h('option', { value: f, text: f })); };
  const show = () => {
    const d = S[ss.value].draft; const rows = UAT[ss.value].filter((c) => !fs.value || c.form === fs.value);
    $('#uatCount').textContent = `${rows.length} rows, ${rows.filter((c) => c.ok).length} pass`;
    const t = $('#uatTable'); t.replaceChildren();
    t.append(h('thead', {}, h('tr', {}, ['Case', 'Type', 'Enter', 'Expected', 'Actual (Node)', 'Result'].map((x) => h('th', { scope: 'col', text: x })))));
    const tb = h('tbody');
    const word = (c, v) => (c.kind === 'check' ? (v === 'fires' ? 'query raised' : 'no query') : c.kind === 'vis' ? v : v == null ? '(empty)' : String(v));
    for (const c of rows) {
      const tr = h('tr', {}, h('td', {}, h('button', { type: 'button', class: 'rowbtn', text: c.id, onclick: () => { t.querySelectorAll('tr.sel').forEach((x) => x.classList.remove('sel')); tr.classList.add('sel'); code(d, c); } })),
        h('td', { text: c.kind === 'check' ? 'data check' : c.kind === 'vis' ? 'visibility' : 'function' }), h('td', { class: 'mono', text: inputsText(d, c) }),
        h('td', { text: word(c, c.expect) }), h('td', { text: word(c, c.actual) }), h('td', {}, tag(c.ok ? 'pass' : 'fail', c.ok ? 'pass' : 'fail')));
      tb.append(tr);
    }
    t.append(tb);
    if (rows[0]) code(d, rows[0]);
  };
  const code = (d, c) => {
    const f = d.forms[c.form];
    const txt = c.kind === 'check' ? emitCheckFor(d, f, f.checks.find((x) => x.id === c.target)) : c.kind === 'vis' ? emitVis(d, f, f.items.find((x) => x.id === c.target)) : emitCalc(d, f, f.items.find((x) => x.id === c.target));
    $('#uatCode').textContent = `// ${c.id}\n${txt}`;
  };
  ss.addEventListener('change', () => { fill(); show(); }); fs.addEventListener('change', show);
  fill(); show();
}

// ---------------- spreadsheet ----------------
{
  const M = R.migration, I = M.importer, N = M.naive;
  const rows = [
    ['Values compared', I.compared, N.compared], ['Correct', I.correct, N.correct], ['Held back as a query', I.queried, 0], ['Wrong', I.wrong, N.wrong], ['Lost (blank, no query)', I.lost, N.lost],
    ['Duplicate subjects created', I.extraSubjects, N.extraSubjects], ['Identifier cells carried into the import', I.log.phiCellsCarried, N.phiCarried], ['EuroSCORE II off by more than 0.1 point', I.es2Off, N.es2Off],
  ];
  const t = $('#migTable');
  t.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: `Against the hidden truth (${M.cases} operations, ${M.fieldsCompared} sheet columns each)` }), h('th', { scope: 'col', text: 'Library importer' }), h('th', { scope: 'col', text: 'First-draft script' }))));
  const tb = h('tbody');
  for (const [label, a, b] of rows) {
    const mx = Math.max(a, b, 1);
    const cell = (v) => h('td', {}, h('div', { class: 'bar' }, h('i', { 'data-w': String(Math.round((v / mx) * 100)) }), h('span', { text: fmt(v) })));
    tb.append(h('tr', {}, h('th', { scope: 'row', text: label }), cell(a), cell(b)));
  }
  t.append(tb);
  const WORDS = { BLANK: 'Blank where a value is required', XCL_LE_CPB: 'Cross-clamp longer than bypass (check XCL_LE_CPB)', RANGE: 'Outside the item range', DUPLICATE: 'Row pasted twice', M30_INHOSP: 'Died in hospital, 30-day status not Dead', RRT_AKI3: 'New dialysis without AKI stage 3', BMI_PLAUS: 'BMI outside 13 to 70', DSCH_GE_SURG: 'Discharge before surgery', CODE: 'Unrecognised answer', FORMAT: 'Unreadable value' };
  const qt = $('#qTable');
  qt.append(h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Reason' }), h('th', { scope: 'col', class: 'num', text: 'Queries' }))));
  const qb = h('tbody');
  for (const [k, v] of Object.entries(I.queriesByRule).sort((a, b) => b[1] - a[1])) qb.append(h('tr', {}, h('td', { text: WORDS[k] || k }), h('td', { class: 'num', text: fmt(v) })));
  qt.append(qb);
  $('#xNote').textContent = `${fmt(I.log.blankInXStyleRows)} of the ${fmt(I.queriesByRule.BLANK)} blank queries come from ${I.log.xStyleRows} rows written with x for Yes and nothing for No. One decision from the PI (in those rows, blank means No) clears them; the importer does not make that call on its own.`;
  const ef = I.wrongTypes['typo-ef'] || 0, lb = I.wrongTypes['pounds-no-unit'] || 0;
  $('#undetNote').textContent = `${I.wrong} values: ${ef} ejection fractions typed 10 points off and ${lb} weights typed in pounds with no unit where the BMI still looked plausible. Both pipelines carry them; only checking the source finds them. They move EuroSCORE II by more than 0.1 point in ${I.es2Off} records.`;
  $('#runImport').addEventListener('click', () => {
    const L = legacyRows(); const sheet = parseCsv(toCsv(L.rows));
    const imp = importSheet(sheet, S.R01.draft), nai = naiveImport(sheet, S.R01.draft), a = audit(L.truths, sheet, imp, nai);
    const same = a.importer.correct === I.correct && a.importer.queried === I.queried && a.importer.wrong === I.wrong && a.importer.lost === I.lost && a.naive.wrong === N.wrong;
    const out = $('#importOut');
    out.textContent = `${sheet.length} rows imported here: ${fmt(a.importer.correct)} correct, ${fmt(a.importer.queried)} queried, ${a.importer.wrong} wrong, ${a.importer.lost} lost. ${same ? 'Same as the Node run.' : 'Differs from the Node run.'}`;
    out.dataset.same = same ? '1' : '0';
  });
  const TYPE = { 'excel-serial': 'Excel serial date', blank: 'blank cell', 'cpb-xc-swapped': 'bypass and clamp times swapped', 'phi-in-notes': 'name or MRN in the notes', 'dc-year-typo': 'discharge year typed wrong', 'duplicate-row': 'row pasted twice', 'percent-sign': 'EF with a % sign', 'rrt-aki-mismatch': 'new dialysis with AKI stage 2', 'pounds-with-unit': 'weight in pounds', 'creatinine-umol': 'creatinine in umol/L', 'typo-ef': 'EF typed 10 points off', 'ef-range': 'EF written as a range', 'm30-contradiction': 'died in hospital, 30-day status alive', 'pounds-no-unit': 'pounds with no unit', 'typo-age': 'age typed 10 years off', 'x-blank-style': 'x for Yes, nothing for No' };
  const COLS = { 'pounds-with-unit': ['Wt'], 'pounds-no-unit': ['Wt'], 'creatinine-umol': ['Creat'], 'percent-sign': ['EF'], 'ef-range': ['EF'], 'typo-ef': ['EF'], 'typo-age': ['Age'], 'cpb-xc-swapped': ['CPB min', 'XC min'], 'dc-year-typo': ['Surg Date', 'D/C Date'], 'rrt-aki-mismatch': ['New HD', 'AKI stage'], 'm30-contradiction': ['D/C status', '30d status'], 'phi-in-notes': ['Notes'], 'duplicate-row': [] };
  const mask = (s) => String(s).replace(/\d{5,}/g, (m) => m.slice(0, 2) + '*'.repeat(m.length - 2)).replace(/\b([A-Z])[a-z]+/g, (m, a) => (['Pt', 'MRN', 'Dr'].includes(m) ? m : a + '*'.repeat(m.length - 1)));
  const host = $('#sampleRows');
  for (const s of M.sample) {
    const cols = [...new Set(s.mess.flatMap((m) => COLS[m.type] || (m.col && m.col !== 'all' && m.col !== 'yes/no columns' ? [m.col] : [])))];
    const dl = h('dl');
    for (const col of cols) {
      const map = COLMAP[col]; const path = map ? `${map[0]}.${map[1]}` : null;
      const raw = col === 'Notes' ? mask(s.raw[col]) : s.raw[col];
      dl.append(h('dt', { text: `${col} in the sheet` }), h('dd', { class: 'mono', text: raw === '' ? '(blank)' : raw }));
      if (path) {
        const q = s.queries.find((x) => x.field === path);
        dl.append(h('dt', { text: 'Importer' }), h('dd', { text: s.imported == null ? 'not imported (duplicate)' : q ? `held, query: ${q.msg}` : String(s.imported[path] ?? '(empty)') }));
        dl.append(h('dt', { text: 'First draft' }), h('dd', { text: String(s.naive[path] ?? '(empty)') }));
      } else if (col === 'Notes') dl.append(h('dt', { text: 'Importer' }), h('dd', { text: 'not imported: notes are not in the design' }), h('dt', { text: 'First draft' }), h('dd', { text: 'carried into the import' }));
    }
    if (s.types.includes('duplicate-row')) dl.append(h('dt', { text: 'MRN and surgery date' }), h('dd', { text: 'same as the row above' }), h('dt', { text: 'Importer' }), h('dd', { text: s.queries[0]?.msg || 'second copy not imported' }), h('dt', { text: 'First draft' }), h('dd', { text: 'imported twice, as two subjects' }));
    host.append(h('article', { class: 'sample' }, h('h4', { text: `Sheet line ${s.line}: ${[...new Set(s.mess.map((m) => m.type))].map((t) => TYPE[t] || t).join(', ')}` }), dl));
  }
}

// ---------------- training ----------------
{
  const ol = $('#sessions');
  const sel = $('#exSel');
  for (const p of PLANTS) sel.append(h('option', { value: p.id, text: `${p.id}: ${p.title}` }));
  const showEx = (id) => {
    const p = PLANTS.find((x) => x.id === id); sel.value = id;
    const r = RULES.find((x) => x.id === p.rule);
    $('#exBody').replaceChildren(h('dl', {}, h('dt', { text: 'What happened' }), h('dd', { text: p.story }), h('dt', { text: 'Study' }), h('dd', { text: p.study.replace(/(\D)(\d)/, '$1-$2') }),
      h('dt', { text: 'Rule that catches it' }), h('dd', {}, h('code', { text: p.rule }), ` ${r.title}`), h('dt', { text: 'Fix' }), h('dd', { text: p.fix })));
    $('#exOut').textContent = '';
  };
  for (const s of SESSIONS) {
    ol.append(h('li', {}, h('h3', { text: `Session ${s.n}: ${s.title}` }), h('p', { class: 'topic', text: `Viedoc certification topic: ${s.topic}` }), h('p', { text: s.together }),
      h('div', { class: 'ex' }, h('span', { class: 'small', text: 'Exercises:' }), s.exercises.map((id) => h('button', { type: 'button', class: 'btn quiet', text: id, 'aria-label': `Open exercise ${id}`, onclick: () => showEx(id) }))),
      h('p', { class: 'small', text: `Done when: ${s.done}` })));
  }
  sel.addEventListener('change', () => showEx(sel.value));
  const runEx = (broken) => {
    const p = PLANTS.find((x) => x.id === sel.value);
    const set = broken ? withPlants(S, [p.id]) : S;
    const F = checkDesign(set[p.study].draft, { production: set[p.study].production });
    const out = $('#exOut');
    out.textContent = broken ? `${F.length} finding${F.length === 1 ? '' : 's'}: ${F[0] ? `${F[0].rule}, ${F[0].msg}` : 'none'}` : `Fixed build of ${p.study.replace(/(\D)(\d)/, '$1-$2')}: ${F.length} findings.`;
    out.dataset.findings = F.length;
  };
  $('#exBreak').addEventListener('click', () => runEx(true));
  $('#exFix').addEventListener('click', () => runEx(false));
  showEx('P11');
}

// ---------------- files ----------------
{
  const G = [
    ['Build specs (what to configure in Viedoc Designer)', [['build_spec_R01.csv', 'R-01 items, events, visibility, functions, CDASH and STS names'], ['build_spec_R02.csv', 'R-02'], ['build_spec_P01.csv', 'P-01'], ['codelists.csv', 'All code lists with CDISC submission values'], ['sts_crosswalk.csv', 'STS Adult Cardiac v4.20.1 crosswalk']]],
    ['Checks and JavaScript', [['edit_checks_R01.csv', 'R-01 data checks: expression and query text'], ['edit_checks_R02.csv', 'R-02'], ['edit_checks_P01.csv', 'P-01'], ['viedoc_js_R01.txt', 'R-01 every check and function, ready to paste'], ['viedoc_js_R02.txt', 'R-02'], ['viedoc_js_P01.txt', 'P-01']]],
    ['UAT scripts', [['uat_R01.csv', 'R-01 generated rows with expected and actual'], ['uat_R02.csv', 'R-02'], ['uat_P01.csv', 'P-01'], ['uat_manual_R01.csv', 'R-01 range and required rows for Viedoc'], ['uat_manual_R02.csv', 'R-02'], ['uat_manual_P01.csv', 'P-01']]],
    ['Standards exports', [['odm_R01.xml', 'R-01 as CDISC ODM 1.3.2 (validates against the schema)'], ['odm_R02.xml', 'R-02'], ['odm_P01.xml', 'P-01']]],
    ['Build check and training', [['build_rules.csv', 'All rules with their sources'], ['trainee_build_report.txt', 'Checker output on the trainee build'], ['training_plan.md', 'Seven sessions and their exercises']]],
    ['Spreadsheet move (synthetic)', [['R01_legacy_sheet_SYNTHETIC.csv', 'The invented legacy sheet'], ['R01_import_ready.csv', 'Importer output in library item IDs'], ['R01_queries.csv', 'Every query with its reason']]],
  ];
  const host = $('#fileList');
  for (const [title, files] of G) host.append(h('h3', { text: title }), h('ul', { class: 'plain' }, files.map(([f, d]) => h('li', {}, h('a', { href: `files/${f}`, download: f, text: f }), ` ${d}`))));
}

document.documentElement.dataset.ready = '1';
