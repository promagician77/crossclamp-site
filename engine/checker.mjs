// Build checker: runs every rule in viedoc.mjs over a study design (and its production version, if any)
// and returns findings. The same code runs in the page, in the tests and on a trainee's build.
import { FN_WORDS, ITEM_RESERVED, OID_RESERVED, FORM_RESERVED, JS_KEYWORDS, FORM_ID_MAX, EVENT_ID_MAX, CT, RULES } from './viedoc.mjs';
import { buildUat } from './uat.mjs';
import { itemAt } from './emit.mjs';

const CODED = ['radio', 'checkbox', 'dropdown'];
const SIX = ['AESDTH', 'AESLIFE', 'AESHOSP', 'AESDISAB', 'AESCONG', 'AESMIE'];
const lc = (s) => String(s).toLowerCase();
const inCI = (list, v) => list.some((w) => lc(w) === lc(v));
const SAS = /^[A-Za-z_][A-Za-z0-9_]{0,31}$/;
const DIRECT = /\b(MRN|MEDREC|PATNAME|PTNAME|FNAME|LNAME|FIRSTNAME|LASTNAME|SSN|PHONE|EMAIL|ADDRESS|STREET|ZIP)\b|\bname\b|medical record|social security|phone|e-?mail|street address/i;

// Every place a design references an item: [{kind, form, owner, path, at}]
export function referencesOf(design) {
  const out = [];
  for (const f of Object.values(design.forms)) {
    for (const c of f.checks) for (const p of c.refs || []) out.push({ kind: 'data check', form: f.id, owner: c.id, path: p, at: c.at[p] });
    for (const it of f.items) {
      if (it.vis) for (const p of it.vis.refs) out.push({ kind: 'visibility', form: f.id, owner: it.id, path: p, at: it.vis.at[p] });
      if (it.calc) for (const p of it.calc.refs) out.push({ kind: 'function', form: f.id, owner: it.id, path: p, at: it.calc.at[p] });
    }
  }
  return out;
}

export function checkDesign(design, { production = null } = {}) {
  const F = [];
  const add = (rule, sev, where, msg) => F.push({ rule, sev, study: design.id, where, msg });
  const forms = Object.values(design.forms);

  // events and forms
  const evIds = design.events.map((e) => e.id);
  for (const e of design.events) if (e.id.length > EVENT_ID_MAX) add('V-LENGTH', 'error', e.id, `Event ID has ${e.id.length} characters; Viedoc truncates at ${EVENT_ID_MAX}.`);
  const seenForm = {};
  for (const f of forms) {
    if (f.id.length > FORM_ID_MAX) add('V-LENGTH', 'error', f.id, `Form ID has ${f.id.length} characters; the limit is ${FORM_ID_MAX}.`);
    if (inCI(FORM_RESERVED, f.id)) add('V-RESERVED-FORM', 'error', f.id, `"${f.id}" is a reserved form ID (it names a sheet in Viedoc's export).`);
    if (inCI(FN_WORDS, f.id)) add('V-RESERVED-FN', 'error', f.id, `"${f.id}" is a Viedoc function name.`);
    const k = lc(f.id); if (seenForm[k] && seenForm[k] !== f.id) add('V-CASE-DUP', 'error', f.id, `Form IDs "${seenForm[k]}" and "${f.id}" differ only by case.`); seenForm[k] = f.id;
  }
  for (const [i, a] of evIds.entries()) for (const b of evIds.slice(i + 1)) if (a !== b && lc(a) === lc(b)) add('V-CASE-DUP', 'error', b, `Event IDs "${a}" and "${b}" differ only by case.`);

  // item groups
  const groups = {};
  for (const f of forms) (groups[f.group] = groups[f.group] || []).push(f.id);
  for (const [g, fs] of Object.entries(groups)) if (fs.length > 1) add('V-GROUP-DUP', 'error', fs.join(', '), `Item group ID "${g}" is used in ${fs.join(' and ')}; Viedoc will not save the second form.`);

  // items
  for (const f of forms) {
    const seen = {};
    const coded = new Set(f.items.filter((i) => CODED.includes(i.type)).map((i) => i.id));
    for (const it of f.items) {
      const w = `${f.id}.${it.id}`;
      if (inCI(FN_WORDS, it.id)) add('V-RESERVED-FN', 'error', w, `"${it.id}" is a Viedoc JavaScript function name; Viedoc treats IDs that differ only in case as the same ID.`);
      if (inCI(ITEM_RESERVED, it.id) || inCI(OID_RESERVED, it.id) || (it.out && inCI(OID_RESERVED, it.out))) add('V-RESERVED-ITEM', 'error', w, `"${it.out && inCI(OID_RESERVED, it.out) ? it.out : it.id}" is reserved by Viedoc.`);
      if (JS_KEYWORDS.includes(it.id)) add('V-JS-KEYWORD', 'error', w, `"${it.id}" is a JavaScript reserved word.`);
      if (lc(it.id) === 'watch' || lc(it.label || '') === 'watch') add('V-WATCH', 'warn', w, 'An ID or label that is just "watch" exports a blank CRF.');
      if (/CD$/.test(it.id)) {
        const base = it.id.slice(0, -2);
        if (coded.has(base)) add('V-CD-SUFFIX', 'error', w, `"${it.id}" collides with the code column Viedoc adds for coded item ${base} in Excel/CSV exports.`);
        else add('V-CD-SUFFIX', 'warn', w, `Avoid item IDs ending in CD: Viedoc appends CD to coded items in Excel/CSV exports.`);
      }
      const k = lc(it.id); if (seen[k] && seen[k] !== it.id) add('V-CASE-DUP', 'error', w, `Items "${seen[k]}" and "${it.id}" differ only by case.`); seen[k] = it.id;
      const exp = it.out || it.id;
      if (it.type !== 'static' && !SAS.test(exp)) add('S-SASNAME', 'error', w, `Export name "${exp}" is not a valid SAS name.`);
      if ((it.type === 'number' || it.type === 'calc') && !it.unit) add('C-UNITS', 'warn', w, `${it.label} has no unit.`);
      if (design.kind === 'retrospective' && (it.phi === 'direct' || DIRECT.test(it.id) || DIRECT.test(it.label || ''))) add('H-MINNEC', 'error', w, `${it.label}: direct identifier in a retrospective design. Keep the link to the chart in a separate key file at the site.`);
    }
    // AE seriousness
    if (f.items.some((i) => i.id === 'AESER')) {
      const missing = SIX.filter((k) => !f.items.some((i) => i.id === k));
      const chk = f.checks.find((c) => (c.refs || []).includes('AESER') && SIX.every((k) => (c.refs || []).includes(k)));
      if (missing.length || !chk) add('C-AE-SERIOUS', 'error', f.id, missing.length ? `Missing seriousness criteria: ${missing.join(', ')}.` : 'No check that a seriousness criterion is ticked when Serious is Yes.');
    }
  }

  // code lists (per design copy)
  const usedCl = new Set(forms.flatMap((f) => f.items.filter((i) => i.cl).map((i) => i.cl)));
  for (const clId of usedCl) {
    const cl = design.codelists[clId]; if (!cl) continue;
    const labels = {};
    for (const c of cl.items) {
      const w = `codelist ${clId}: ${c.code}`;
      const s = String(c.code);
      if (/^0\d/.test(s)) add('V-CODE-LEADZERO', 'error', w, `Code "${s}" has a leading zero.`);
      if (/^-/.test(s)) add('V-CODE-NEG', 'error', w, `Code "${s}" is negative.`);
      if (/[A-Za-z]/.test(s) && (/[^A-Za-z0-9_]/.test(s) || /[a-z]/.test(s))) add('V-CODE-ALPHA', 'error', w, `Code "${s}" has spaces, punctuation or lower case.`);
      else if (/[A-Za-z]/.test(s) && s.length >= 8) add('V-CODE-ALPHA', 'warn', w, `Code "${s}" is 8 characters or longer.`);
      if (s.includes(',')) add('V-CODE-ALPHA', 'error', w, `Code "${s}" contains a comma.`);
      if (!c.label || !String(c.label).trim()) add('V-CODE-LABEL', 'error', w, 'Blank label.');
      else if (labels[c.label]) add('V-CODE-LABEL', 'error', w, `Label "${c.label}" repeats.`); else labels[c.label] = 1;
      if (cl.ct && c.sub && CT[cl.ct] && !CT[cl.ct].includes(c.sub)) add('C-CT', 'error', w, `"${c.sub}" is not in CDISC code list ${cl.ct}.`);
    }
  }

  // references
  for (const r of referencesOf(design)) {
    const w = `${r.form}.${r.owner}`;
    if (!r.at || !r.at.event) { add('V-XREF', 'error', w, `${r.kind} refers to ${r.path}, but no event in this design holds form ${r.at?.form || r.path}.`); continue; }
    if (!evIds.includes(r.at.event)) { add('V-XREF', 'error', w, `${r.kind} refers to ${r.at.event}.${r.at.form}.${r.at.item}, but this design has no event ${r.at.event}.`); continue; }
    const ev = design.events.find((e) => e.id === r.at.event);
    if (!ev.forms.includes(r.at.form)) { add('V-XREF', 'error', w, `${r.kind} refers to ${r.at.event}.${r.at.form}.${r.at.item}, but form ${r.at.form} is not in event ${r.at.event}.`); continue; }
    if (!itemAt(design, r.at)) add('V-XREF', 'error', w, `${r.kind} refers to item ${r.at.item}, which is not in form ${r.at.form}.`);
  }

  // UAT coverage
  const uat = buildUat(design);
  for (const cv of Object.values(uat.coverage)) {
    const w = `${cv.form}.${cv.target}`;
    if (cv.kind === 'check') {
      if (cv.raw && cv.fires + cv.passes === 0) add('T-UAT', 'error', w, 'Hand-written JavaScript check with no recorded test case.');
      else if (cv.fires === 0) add('T-UAT', 'warn', w, 'No input makes this check fire: it can never raise a query.');
      else if (cv.passes === 0) add('T-UAT', 'error', w, 'No input lets this check pass: it always raises a query.');
    } else if (cv.kind === 'vis' && (!cv.shown || !cv.hidden)) add('T-UAT', 'warn', w, 'Visibility condition is always on or always off.');
    else if (cv.kind === 'calc' && !cv.vectors) add('T-UAT', 'error', w, 'Calculated item with no reference values to test against.');
  }

  // production vs new version
  if (production) {
    const prodRefs = referencesOf(production);
    for (const pf of Object.values(production.forms)) {
      const df = design.forms[pf.id]; if (!df) continue;
      for (const it of pf.items) {
        const now = df.items.find((x) => x.id === it.id);
        if (!now) {
          const deps = prodRefs.filter((r) => r.at && r.at.form === pf.id && r.at.item === it.id && !(r.form === pf.id && r.owner === it.id));
          add('R-RENAME', 'error', `${pf.id}.${it.id}`, `${it.id} is in production version ${production.version} but not in ${design.version}. ${deps.length} item reference${deps.length === 1 ? '' : 's'} would stop working: ${deps.map((d) => `${d.form}.${d.owner} (${d.kind})`).join(', ') || 'none'}. Change the Output Field ID instead.`);
        } else if (now.type !== it.type) add('R-TYPE', 'warn', `${pf.id}.${it.id}`, `${it.id} changed from ${it.type} to ${now.type} with production data already collected.`);
      }
    }
  }
  return F;
}

export const RULE_TITLE = Object.fromEntries(RULES.map((r) => [r.id, r.title]));
