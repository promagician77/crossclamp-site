// Three study designs assembled from one library. The library stores references as FORM.ITEM; assembly resolves
// each one to the event where that form lives in this design, so the same check is written
// "ADM.INTRAOP.SURGDAT" in a chart review and "SURG.INTRAOP.SURGDAT" in the prospective study.
import { MODULES, STUDY_FORMS, CODELISTS, LIB_VERSION } from './library.mjs';
import { refsOf, eq } from './expr.mjs';
import { ES2_INPUTS } from './euroscore.mjs';

export const STUDIES = [
  {
    id: 'R01', title: 'R-01 Acute kidney injury after cardiac surgery with bypass', kind: 'retrospective',
    summary: 'Chart review of adult cardiac operations with bypass, 2019 to 2024. One event per patient: the index admission.',
    events: [{ id: 'ADM', name: 'Index admission (chart review)', type: 'Scheduled', forms: ['DM', 'PREOP', 'INTRAOP', 'POSTOP', 'FU30'] }],
    omit: { DM: ['BRTHDAT'] },
    production: '1.0', draft: '1.1',
    draftChanges: [{ form: 'INTRAOP', addItem: { id: 'TXPLT', label: 'Platelet units transfused in theatre', type: 'number', dec: 0, unit: 'units', min: 0, max: 40, req: false } }],
  },
  {
    id: 'R02', title: 'R-02 Outcomes after thoracic aortic surgery', kind: 'retrospective',
    summary: 'Chart review of root, ascending and arch operations, with one study-specific form for the aortic disease details.',
    events: [{ id: 'ADM', name: 'Index admission (chart review)', type: 'Scheduled', forms: ['DM', 'PREOP', 'INTRAOP', 'AORTDX', 'POSTOP', 'FU30'] }],
    omit: { DM: ['BRTHDAT'] },
    draft: '1.0',
  },
  {
    id: 'P01', title: 'P-01 Prospective device study with 30-day follow-up', kind: 'prospective',
    summary: 'Industry-style prospective study (fictional sponsor): screening, surgery, discharge, a 30-day visit, an adverse event log and end of study. Investigator signs each casebook.',
    events: [
      { id: 'SCR', name: 'Screening and baseline', type: 'Scheduled', forms: ['DM', 'ELIG', 'PREOP'] },
      { id: 'SURG', name: 'Day of surgery', type: 'Scheduled', forms: ['INTRAOP'] },
      { id: 'DSCH', name: 'Hospital discharge', type: 'Scheduled', forms: ['POSTOP'] },
      { id: 'D30', name: '30-day visit', type: 'Scheduled', forms: ['FU30'] },
      { id: 'AELOG', name: 'Adverse event log', type: 'Common', forms: ['AE'] },
      { id: 'EOS', name: 'End of study', type: 'Scheduled', forms: ['DS'] },
    ],
    omit: {},
    draft: '1.0',
  },
];

export const CALC_INPUTS = {
  crcl: { DMAGE: 'DM.DMAGE', WEIGHT: 'WEIGHT', CREAT: 'CREAT', SEX: 'DM.SEX' },
  es2: Object.fromEntries(ES2_INPUTS.map((k) => [k, k === 'DMAGE' || k === 'SEX' ? `DM.${k}` : k])),
};

const clone = (x) => JSON.parse(JSON.stringify(x));
export const formSource = (id) => MODULES.find((m) => m.id === id) || STUDY_FORMS[id];

// paths used by a check / visibility / calc
export function pathsOfCalc(calc) {
  if (calc.kind === 'ast') return refsOf(calc.ast);
  return Object.values(CALC_INPUTS[calc.kind]);
}

export function resolveIn(design, formId, path) {
  const [f, i] = path.includes('.') ? path.split('.') : [formId, path];
  const ev = design.events.find((e) => e.forms.includes(f));
  return { event: ev ? ev.id : null, form: f, item: i };
}

// Re-resolve every reference in a design (used after assembly and after a plant edits a design).
export function resolveAll(design) {
  for (const form of Object.values(design.forms)) {
    const res = (p) => resolveIn(design, form.id, p);
    for (const c of form.checks) { c.at = c.at || {}; for (const p of c.refs) if (!c.pinned?.includes(p)) c.at[p] = res(p); }
    for (const it of form.items) {
      if (it.vis) { it.vis.at = it.vis.at || {}; for (const p of it.vis.refs) if (!it.vis.pinned?.includes(p)) it.vis.at[p] = res(p); }
      if (it.calc) { it.calc.at = it.calc.at || {}; for (const p of it.calc.refs) if (!it.calc.pinned?.includes(p)) it.calc.at[p] = res(p); }
    }
  }
  return design;
}

export function assemble(study, { version = study.draft, applyDraftChanges = version === study.draft && version !== study.production } = {}) {
  const design = { id: study.id, title: study.title, kind: study.kind, summary: study.summary, version, libVersion: LIB_VERSION,
    events: clone(study.events), forms: {}, codelists: {} };
  for (const ev of design.events) {
    for (const fid of ev.forms) {
      const src = formSource(fid);
      const omit = study.omit?.[fid] || [];
      const form = { id: src.id, name: src.name, domain: src.domain, group: src.group, repeating: !!src.repeating, fromLibrary: !STUDY_FORMS[fid], note: src.note || '',
        items: clone(src.items.filter((it) => !omit.includes(it.id))), omitted: omit.slice(), checks: [] };
      const have = new Set(form.items.map((i) => i.id));
      for (const c of src.checks || []) {
        if (c.onlyWith && !have.has(c.onlyWith)) continue;
        const cc = clone(c); cc.refs = refsOf(c.ast); cc.needs = c.needs ? c.needs.slice() : cc.refs.slice(); cc.kind = 'ast';
        form.checks.push(cc);
      }
      for (const it of form.items) {
        if (it.vis) { if (it.vis.simple) it.vis.ast = eq(it.vis.simple.item, it.vis.simple.is); it.vis.refs = refsOf(it.vis.ast); }
        if (it.calc) it.calc.refs = pathsOfCalc(it.calc);
        if (it.cl && !design.codelists[it.cl]) design.codelists[it.cl] = clone(CODELISTS[it.cl]);
      }
      design.forms[fid] = form;
    }
  }
  if (applyDraftChanges) for (const ch of study.draftChanges || []) if (ch.addItem) design.forms[ch.form].items.push(clone(ch.addItem));
  return resolveAll(design);
}

export function assembleAll() {
  const out = {};
  for (const s of STUDIES) out[s.id] = { study: s, draft: assemble(s), production: s.production ? assemble(s, { version: s.production }) : null };
  return out;
}

// Library reuse per study: items taken unchanged from library modules, items left out, study-specific items.
export function reuse(design) {
  let lib = 0, own = 0, omitted = 0, added = 0;
  for (const f of Object.values(design.forms)) {
    const src = formSource(f.id);
    const srcIds = new Set(src.items.map((i) => i.id));
    for (const it of f.items) { if (!f.fromLibrary) own++; else if (srcIds.has(it.id)) lib++; else added++; }
    omitted += f.omitted.length;
  }
  return { library: lib, studySpecific: own + added, omitted, total: lib + own + added, pct: Math.round((lib / (lib + own + added)) * 1000) / 10 };
}
