// Writes the Viedoc-style JavaScript for every data check, visibility condition and calculated item of a design.
// Same-form items are written by ID; other forms as EventID.FormID.ItemID (the cross-form pattern in the
// Viedoc Designer guide, e.g. E01_SCR.VS.ORRES_HEIGHT).
import { emitAst, emitCheck } from './expr.mjs';
import { es2Js, crclJs } from './euroscore.mjs';
import { CALC_INPUTS } from './studies.mjs';

export function itemAt(design, r) {
  const f = r && design.forms[r.form];
  return f ? f.items.find((i) => i.id === r.item) || null : null;
}
export function ctxFor(design, form, at) {
  return {
    name: (p) => { const r = at[p]; if (!r) return p; return r.form === form.id ? r.item : `${r.event}.${r.form}.${r.item}`; },
    type: (p) => { const it = itemAt(design, at[p]); return it ? it.type : 'text'; },
  };
}
export function emitCheckFor(design, form, check) {
  if (check.kind === 'js') return check.js;
  return emitCheck(check, ctxFor(design, form, check.at));
}
export function emitVis(design, form, item) {
  if (!item.vis) return null;
  return emitAst(item.vis.ast, ctxFor(design, form, item.vis.at));
}
export function visText(item) {
  if (!item.vis) return 'always';
  if (item.vis.simple) return `simple: ${item.vis.simple.item} is ${item.vis.simple.is}`;
  return 'advanced (JavaScript)';
}
export function emitCalc(design, form, item) {
  const c = item.calc; if (!c) return null;
  const ctx = ctxFor(design, form, c.at);
  if (c.kind === 'ast') {
    const guard = c.refs.map((p) => `${ctx.name(p)} == null`).join(' || ');
    return `if (${guard}) return null;\nreturn ${emitAst(c.ast, ctx)};`;
  }
  const map = CALC_INPUTS[c.kind];
  const name = (k) => ctx.name(map[k]);
  return c.kind === 'es2' ? es2Js(name) : crclJs(name);
}
