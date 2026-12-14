// Sixteen mistakes a new study builder makes, each written as one edit to an assembled design.
// They double as the training exercises: each must be caught by exactly one rule, alone and together.
import { resolveAll } from './studies.mjs';

const form = (d, id) => d.forms[id];
const item = (d, f, id) => form(d, f).items.find((i) => i.id === id);

export const PLANTS = [
  { id: 'P01', study: 'P01', rule: 'V-RESERVED-FN', title: 'Age at consent added as item "age"',
    story: 'A trainee adds age at consent to the eligibility form and calls the item age.',
    fix: 'Rename to a non-reserved ID (CONSAGE) before the first save; export it as AGE through the Output Field ID if needed.',
    apply: (S) => { form(S.P01.draft, 'ELIG').items.push({ id: 'age', label: 'Age at consent', type: 'number', dec: 0, unit: 'years', min: 18, max: 110, req: true }); } },
  { id: 'P02', study: 'P01', rule: 'V-CD-SUFFIX', title: 'LBTESTCD next to coded item LBTEST',
    story: 'Copying SDTM habits, a lab test picker LBTEST gets a companion text item LBTESTCD.',
    fix: 'Drop LBTESTCD: Viedoc already exports the code of LBTEST as LBTESTCD.',
    apply: (S) => { const f = form(S.P01.draft, 'PREOP'); S.P01.draft.codelists.LBT = { name: 'Lab test', dataType: 'text', items: [{ code: 'CREAT', label: 'Creatinine' }, { code: 'HGB', label: 'Haemoglobin' }] };
      f.items.push({ id: 'LBTEST', label: 'Lab test', type: 'dropdown', cl: 'LBT', req: false }, { id: 'LBTESTCD', label: 'Lab test code', type: 'text', len: 8, req: false }); } },
  { id: 'P03', study: 'P01', rule: 'V-RESERVED-FORM', title: 'Site instructions form named README',
    story: 'A form of static instructions for site staff is given the ID README.',
    fix: 'Use SITEINFO. README is one of the sheets in a Viedoc export.',
    apply: (S) => { const d = S.P01.draft; d.forms.README = { id: 'README', name: 'Instructions', domain: 'XX', group: 'READMEG', repeating: false, fromLibrary: false, items: [{ id: 'INSTR', label: 'Read before entering data', type: 'static' }], omitted: [], checks: [] }; d.events.find((e) => e.id === 'SCR').forms.push('README'); } },
  { id: 'P04', study: 'R01', rule: 'V-CODE-LEADZERO', title: 'AKI stage codes typed 00 to 03',
    story: 'The AKI stage code list is typed with leading zeros to sort nicely.',
    fix: 'Use 0, 1, 2, 3. Viedoc code lists should not have leading zeros.',
    apply: (S) => { S.R01.draft.codelists.AKI.items.forEach((c) => { c.code = c.code.padStart(2, '0'); }); } },
  { id: 'P05', study: 'R01', rule: 'V-CODE-ALPHA', title: 'Ethnicity code "Not reported"',
    story: 'One ethnicity option is given the code "Not reported" instead of a short code.',
    fix: 'Code NR, label "Not reported", submission value NOT REPORTED.',
    apply: (S) => { S.R01.draft.codelists.ETHNIC.items.find((c) => c.code === 'NR').code = 'Not reported'; } },
  { id: 'P06', study: 'R02', rule: 'V-CODE-NEG', title: 'Checkbox option "None" coded -1',
    story: 'A "none of these" option is added to the procedures checkbox with code -1.',
    fix: 'Use a separate No/Yes question, or a positive code. Checkbox codes become SAS variable names.',
    apply: (S) => { S.R02.draft.codelists.PROC.items.push({ code: '-1', label: 'None of these' }); } },
  { id: 'P07', study: 'P01', rule: 'V-XREF', title: 'Creatinine clearance copied from R-01 with ADM.DM.SEX',
    story: 'The CrCl function is copied from the chart review, where demographics live in event ADM. In P-01 they live in SCR.',
    fix: 'Point the reference at SCR.DM.SEX, or build from the library so references resolve per design.',
    apply: (S) => { const c = item(S.P01.draft, 'PREOP', 'CRCL').calc; c.at['DM.SEX'] = { event: 'ADM', form: 'DM', item: 'SEX' }; c.pinned = ['DM.SEX']; } },
  { id: 'P08', study: 'P01', rule: 'V-GROUP-DUP', title: 'Study completion form reuses item group AEG',
    story: 'The completion form is cloned from the AE form and keeps its item group ID.',
    fix: 'Give each form its own item group ID (DSG).',
    apply: (S) => { form(S.P01.draft, 'DS').group = 'AEG'; } },
  { id: 'P09', study: 'P01', rule: 'C-AE-SERIOUS', title: 'AE form without "other medically important event"',
    story: 'To shorten the AE form, AESMIE is removed and taken out of the seriousness check.',
    fix: 'Keep all six ICH E2A criteria; a serious event may meet only that one.',
    apply: (S) => { const f = form(S.P01.draft, 'AE'); f.items = f.items.filter((i) => i.id !== 'AESMIE'); const c = f.checks.find((x) => x.id === 'AE_SER_CRIT');
      c.ast.args[1].args = c.ast.args[1].args.filter((a) => a.args[0].ref !== 'AESMIE'); c.refs = c.refs.filter((p) => p !== 'AESMIE'); delete c.at.AESMIE; } },
  { id: 'P10', study: 'P01', rule: 'T-UAT', title: 'Hand-written check with no test case',
    story: 'A check "ventilation hours cannot exceed ICU hours" is typed straight into Viedoc as JavaScript, with no test recorded.',
    fix: 'Write the check in the library format so the UAT rows are generated, or record a firing and a passing case.',
    apply: (S) => { form(S.P01.draft, 'POSTOP').checks.push({ id: 'VENT_ICU', item: 'VENTHRS', kind: 'js', js: 'VENTHRS == null || ICUHRS == null || VENTHRS <= ICUHRS', refs: ['VENTHRS', 'ICUHRS'], needs: [], at: {}, msg: 'Ventilation longer than ICU stay.' }); resolveAll(S.P01.draft); } },
  { id: 'P11', study: 'R01', rule: 'R-RENAME', title: 'SURGDAT renamed to PRSTDAT in version 1.1',
    story: 'After go-live, the surgery date is renamed to its CDASH name PRSTDAT in the new design version, and the references are updated.',
    fix: 'Keep the ID SURGDAT; the library already exports it as PRSTDAT through the Output Field ID.',
    apply: (S) => { const d = S.R01.draft; item(d, 'INTRAOP', 'SURGDAT').id = 'PRSTDAT';
      for (const f of Object.values(d.forms)) {
        const fix = (o) => { if (!o) return; o.refs = o.refs.map((p) => (p === 'INTRAOP.SURGDAT' ? 'INTRAOP.PRSTDAT' : p === 'SURGDAT' && f.id === 'INTRAOP' ? 'PRSTDAT' : p));
          const swap = (a) => { if (!a) return; if (a.ref === 'INTRAOP.SURGDAT') a.ref = 'INTRAOP.PRSTDAT'; (a.args || []).forEach(swap); }; swap(o.ast); if (o.needs) o.needs = o.needs.map((p) => (p === 'INTRAOP.SURGDAT' ? 'INTRAOP.PRSTDAT' : p)); o.at = {}; };
        f.checks.forEach(fix); f.items.forEach((it) => { fix(it.vis); fix(it.calc); });
      }
      resolveAll(d); } },
  { id: 'P12', study: 'R01', rule: 'H-MINNEC', title: 'Medical record number added to the chart review',
    story: 'To make source verification easier, the MRN is added to the pre-op form of the chart review.',
    fix: 'Keep MRN-to-subject links in a key file at the site, outside the EDC.',
    apply: (S) => { form(S.R01.draft, 'PREOP').items.unshift({ id: 'MRN', label: 'Medical record number', type: 'text', len: 12, req: true }); } },
  { id: 'P13', study: 'R01', rule: 'V-CASE-DUP', title: 'XClamp added next to XCLAMP',
    story: 'A second cross-clamp item is added for a second clamp period and named XClamp.',
    fix: 'Use XCLAMP2. Viedoc treats XClamp and XCLAMP as the same ID.',
    apply: (S) => { form(S.R01.draft, 'INTRAOP').items.push({ id: 'XClamp', label: 'Second cross-clamp period', type: 'number', dec: 0, unit: 'min', min: 0, max: 600, req: false }); } },
  { id: 'P14', study: 'R02', rule: 'C-UNITS', title: 'Bypass time with no unit',
    story: 'The unit of bypass time is cleared while editing the label.',
    fix: 'Minutes. Without the unit, exports and annotated CRFs lose it too.',
    apply: (S) => { delete item(S.R02.draft, 'INTRAOP', 'CPBTIME').unit; } },
  { id: 'P15', study: 'R02', rule: 'S-SASNAME', title: '30-day status exported as 30DSTAT',
    story: 'The Output Field ID of 30-day status is set to 30DSTAT.',
    fix: 'MORT30 or DSSTAT30: SAS names cannot start with a digit.',
    apply: (S) => { item(S.R02.draft, 'FU30', 'MORT30').out = '30DSTAT'; } },
  { id: 'P16', study: 'R02', rule: 'V-LENGTH', title: 'Form ID AORTIC_DISSECTION_DETAILS_FORM_V02',
    story: 'The aortic details form is renamed with a long descriptive ID.',
    fix: 'AORTDX. Form IDs are limited to 33 characters and become dataset names.',
    apply: (S) => { const d = S.R02.draft; const f = d.forms.AORTDX; const nid = 'AORTIC_DISSECTION_DETAILS_FORM_V02'; f.id = nid; d.forms[nid] = f; delete d.forms.AORTDX;
      d.events.forEach((e) => { e.forms = e.forms.map((x) => (x === 'AORTDX' ? nid : x)); }); resolveAll(d); } },
];

const clone = (x) => JSON.parse(JSON.stringify(x));
export function withPlants(base, ids) {
  const S = clone(base);
  for (const p of PLANTS) if (ids.includes(p.id)) p.apply(S);
  return S;
}
