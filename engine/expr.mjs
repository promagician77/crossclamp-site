// Expression trees for data checks, visibility conditions and calculated items.
// One tree, two readers: an interpreter (used by the UAT runner, the migration importer and the page)
// and an emitter that writes the Viedoc-style JavaScript a builder pastes into Viedoc Designer.
// Values handed to the interpreter: numbers as numbers, dates as day numbers (days since 1970-01-01),
// coded answers and text as strings, missing as null.

export const R = (path) => ({ ref: path });
export const L = (v) => ({ lit: v });
export const op = (o, ...args) => ({ op: o, args });
export const fn = (name, ...args) => ({ fn: name, args });
export const eq = (path, v) => op('==', R(path), L(v));
export const isIn = (path, vals) => fn('in', R(path), L(vals));

// ---------- dates ----------
export function dayNum(iso) {
  if (iso == null || iso === '') return null;
  const [y, m, d] = String(iso).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}
export function isoOf(n) {
  if (n == null) return null;
  const t = new Date(n * 86400000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}
export function ageYears(dobDay, atDay) {
  const a = new Date(dobDay * 86400000), b = new Date(atDay * 86400000);
  let y = b.getUTCFullYear() - a.getUTCFullYear();
  if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) y--;
  return y;
}

// ---------- refs ----------
export function refsOf(ast, out = []) {
  if (!ast) return out;
  if (ast.ref) { if (!out.includes(ast.ref)) out.push(ast.ref); return out; }
  for (const a of ast.args || []) refsOf(a, out);
  return out;
}

// ---------- interpreter ----------
const same = (a, b) => (a == null || b == null ? a === b : String(a) === String(b));
export function evalAst(ast, get) {
  if (ast.lit !== undefined) return ast.lit;
  if (ast.ref) return get(ast.ref);
  const A = (i) => evalAst(ast.args[i], get);
  if (ast.fn) {
    switch (ast.fn) {
      case 'days': { const a = A(0), b = A(1); return a == null || b == null ? null : b - a; }
      case 'ageYears': { const a = A(0), b = A(1); return a == null || b == null ? null : ageYears(a, b); }
      case 'isNull': return A(0) == null;
      case 'in': { const v = A(0); return v != null && ast.args[1].lit.map(String).includes(String(v)); }
      case 'round1': { const v = A(0); return v == null ? null : Math.round(v * 10) / 10; }
      default: throw new Error(`unknown fn ${ast.fn}`);
    }
  }
  switch (ast.op) {
    case '&&': return ast.args.every((_, i) => A(i));
    case '||': return ast.args.some((_, i) => A(i));
    case '!': return !A(0);
    case '==': return same(A(0), A(1));
    case '!=': return !same(A(0), A(1));
    case '<': return A(0) < A(1);
    case '<=': return A(0) <= A(1);
    case '>': return A(0) > A(1);
    case '>=': return A(0) >= A(1);
    case '+': return A(0) + A(1);
    case '-': return A(0) - A(1);
    case '*': return A(0) * A(1);
    case '/': return A(0) / A(1);
    case '->': return !A(0) || A(1); // implies
    default: throw new Error(`unknown op ${ast.op}`);
  }
}

// A data check passes (no query) when any of its needed items is empty, or when its assertion holds.
export function checkPasses(check, get) {
  if (check.ast == null) return null; // raw JavaScript: not interpretable here
  for (const p of check.needs) if (get(p) == null) return true;
  return !!evalAst(check.ast, get);
}

// ---------- emitter (Viedoc-style JavaScript) ----------
// ctx.name(path) -> identifier as written in Viedoc ("CPBTIME" or "SCR.DM.SEX"); ctx.type(path) -> item type
export function emitAst(ast, ctx) {
  if (ast.lit !== undefined) return typeof ast.lit === 'string' ? `'${ast.lit}'` : JSON.stringify(ast.lit);
  if (ast.ref) return ctx.type(ast.ref) === 'date' ? `+${ctx.name(ast.ref)}` : ctx.name(ast.ref);
  const E = (i) => emitAst(ast.args[i], ctx);
  const raw = (i) => (ast.args[i].ref ? ctx.name(ast.args[i].ref) : E(i));
  if (ast.fn) {
    switch (ast.fn) {
      case 'days': return `Math.round((${E(1)} - ${E(0)}) / 86400000)`;
      case 'ageYears': return `ageAt(${raw(0)}, ${raw(1)})`;
      case 'isNull': return `${raw(0)} == null`;
      case 'in': return `[${ast.args[1].lit.map((v) => `'${v}'`).join(', ')}].indexOf(String(${E(0)})) >= 0`;
      case 'round1': return `Math.round(${E(0)} * 10) / 10`;
      default: throw new Error(`unknown fn ${ast.fn}`);
    }
  }
  if (ast.op === '!') return `!(${E(0)})`;
  if (ast.op === '->') return `(!(${E(0)}) || (${E(1)}))`;
  if (ast.op === '&&' || ast.op === '||') return `(${ast.args.map((_, i) => E(i)).join(` ${ast.op} `)})`;
  return `(${E(0)} ${ast.op} ${E(1)})`;
}
export const AGE_HELPER = 'function ageAt(b, d) { var a = d.getFullYear() - b.getFullYear(); if (d.getMonth() < b.getMonth() || (d.getMonth() == b.getMonth() && d.getDate() < b.getDate())) a--; return a; }';

export function emitCheck(check, ctx) {
  if (check.ast == null) return check.js;
  const guard = check.needs.map((p) => `${ctx.name(p)} == null`).join(' || ');
  const body = emitAst(check.ast, ctx);
  const usesAge = JSON.stringify(check.ast).includes('"ageYears"');
  const expr = guard ? `${guard} || ${body}` : body;
  return usesAge ? `(function () { ${AGE_HELPER} return ${expr}; })()` : expr;
}
