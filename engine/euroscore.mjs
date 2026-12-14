// EuroSCORE II (Nashef et al., Eur J Cardiothorac Surg 2012; coefficients from Table 6 as published on euroscore.org).
// Cockcroft-Gault creatinine clearance in mL/min, creatinine in mg/dL.
// Boundary choices where the paper's text and table disagree (noted on the page):
//   creatinine clearance <= 50 is the severe band, 50 < CrCl <= 85 moderate;
//   PA systolic pressure is entered as a band (PHTN): MOD = 31-55 mmHg, SEV = above 55 mmHg.

export const ES2 = {
  b0: -5.324537, age: 0.0285181, female: 0.2196434,
  dialysis: 0.6421508, cc50: 0.8592256, cc85: 0.303553,
  eca: 0.5360268, mobility: 0.2407181, redo: 1.118599, cld: 0.1886564, endo: 0.6194522, critical: 1.086517,
  insulin: 0.3542749, nyha: { 2: 0.1070545, 3: 0.2958358, 4: 0.5597929 }, ccs4: 0.2226147,
  lv: { moderate: 0.3150652, poor: 0.8084096, verypoor: 0.9346919 }, recentMI: 0.1528943,
  ph: { MOD: 0.1788899, SEV: 0.3491475 },
  urgency: { URGENT: 0.3174673, EMERG: 0.7039121, SALV: 1.362947 },
  weight: { ONENON: 0.0062118, TWO: 0.5521478, THREEPL: 0.9724533 },
  aorta: 0.6527205,
};
export const ES2_INPUTS = ['DMAGE', 'SEX', 'DIALYS', 'CRCL', 'ECA', 'POORMOB', 'PRVCSURG', 'CLD', 'ACTENDO', 'CRITPRE', 'DIABETES', 'NYHA', 'CCS4', 'LVEF', 'RECMI', 'PHTN', 'URGENCY', 'WEIGHTINT', 'AORTA'];

export function crcl(age, weightKg, creat, sex) {
  if ([age, weightKg, creat, sex].some((v) => v == null) || creat <= 0) return null;
  return Math.round((((140 - age) * weightKg * (sex === 'F' ? 0.85 : 1)) / (72 * creat)) * 10) / 10;
}

export function es2LinearPredictor(x) {
  let lp = ES2.b0;
  lp += ES2.age * (x.DMAGE <= 60 ? 1 : x.DMAGE - 59);
  if (x.SEX === 'F') lp += ES2.female;
  if (x.DIALYS === 'Y') lp += ES2.dialysis; else if (x.CRCL <= 50) lp += ES2.cc50; else if (x.CRCL <= 85) lp += ES2.cc85;
  if (x.ECA === 'Y') lp += ES2.eca;
  if (x.POORMOB === 'Y') lp += ES2.mobility;
  if (x.PRVCSURG === 'Y') lp += ES2.redo;
  if (x.CLD === 'Y') lp += ES2.cld;
  if (x.ACTENDO === 'Y') lp += ES2.endo;
  if (x.CRITPRE === 'Y') lp += ES2.critical;
  if (x.DIABETES === 'INSULIN') lp += ES2.insulin;
  lp += ES2.nyha[String(x.NYHA)] || 0;
  if (x.CCS4 === 'Y') lp += ES2.ccs4;
  if (x.LVEF <= 20) lp += ES2.lv.verypoor; else if (x.LVEF <= 30) lp += ES2.lv.poor; else if (x.LVEF <= 50) lp += ES2.lv.moderate;
  if (x.RECMI === 'Y') lp += ES2.recentMI;
  lp += ES2.ph[x.PHTN] || 0;
  lp += ES2.urgency[x.URGENCY] || 0;
  lp += ES2.weight[x.WEIGHTINT] || 0;
  if (x.AORTA === 'Y') lp += ES2.aorta;
  return lp;
}
export function es2Percent(x) {
  for (const k of ES2_INPUTS) if (x[k] == null || x[k] === '') return null;
  return Math.round(10000 / (1 + Math.exp(-es2LinearPredictor(x)))) / 100;
}

// Viedoc "Function logic (JavaScript)" for the ES2 item. name(k) gives the identifier for input k in this design.
export function es2Js(name) {
  const n = (k) => name(k);
  return [
    `if (${ES2_INPUTS.map((k) => `${n(k)} == null`).join(' || ')}) return null;`,
    `var lp = ${ES2.b0};`,
    `lp += ${ES2.age} * (${n('DMAGE')} <= 60 ? 1 : ${n('DMAGE')} - 59);`,
    `if (${n('SEX')} == 'F') lp += ${ES2.female};`,
    `if (${n('DIALYS')} == 'Y') lp += ${ES2.dialysis}; else if (${n('CRCL')} <= 50) lp += ${ES2.cc50}; else if (${n('CRCL')} <= 85) lp += ${ES2.cc85};`,
    `if (${n('ECA')} == 'Y') lp += ${ES2.eca};`,
    `if (${n('POORMOB')} == 'Y') lp += ${ES2.mobility};`,
    `if (${n('PRVCSURG')} == 'Y') lp += ${ES2.redo};`,
    `if (${n('CLD')} == 'Y') lp += ${ES2.cld};`,
    `if (${n('ACTENDO')} == 'Y') lp += ${ES2.endo};`,
    `if (${n('CRITPRE')} == 'Y') lp += ${ES2.critical};`,
    `if (${n('DIABETES')} == 'INSULIN') lp += ${ES2.insulin};`,
    `if (${n('NYHA')} == '2') lp += ${ES2.nyha[2]}; else if (${n('NYHA')} == '3') lp += ${ES2.nyha[3]}; else if (${n('NYHA')} == '4') lp += ${ES2.nyha[4]};`,
    `if (${n('CCS4')} == 'Y') lp += ${ES2.ccs4};`,
    `if (${n('LVEF')} <= 20) lp += ${ES2.lv.verypoor}; else if (${n('LVEF')} <= 30) lp += ${ES2.lv.poor}; else if (${n('LVEF')} <= 50) lp += ${ES2.lv.moderate};`,
    `if (${n('RECMI')} == 'Y') lp += ${ES2.recentMI};`,
    `if (${n('PHTN')} == 'MOD') lp += ${ES2.ph.MOD}; else if (${n('PHTN')} == 'SEV') lp += ${ES2.ph.SEV};`,
    `if (${n('URGENCY')} == 'URGENT') lp += ${ES2.urgency.URGENT}; else if (${n('URGENCY')} == 'EMERG') lp += ${ES2.urgency.EMERG}; else if (${n('URGENCY')} == 'SALV') lp += ${ES2.urgency.SALV};`,
    `if (${n('WEIGHTINT')} == 'ONENON') lp += ${ES2.weight.ONENON}; else if (${n('WEIGHTINT')} == 'TWO') lp += ${ES2.weight.TWO}; else if (${n('WEIGHTINT')} == 'THREEPL') lp += ${ES2.weight.THREEPL};`,
    `if (${n('AORTA')} == 'Y') lp += ${ES2.aorta};`,
    'return Math.round(10000 / (1 + Math.exp(-lp))) / 100;',
  ].join('\n');
}
export function crclJs(name) {
  return [
    `if (${['DMAGE', 'WEIGHT', 'CREAT', 'SEX'].map((k) => `${name(k)} == null`).join(' || ')} || ${name('CREAT')} <= 0) return null;`,
    `return Math.round((140 - ${name('DMAGE')}) * ${name('WEIGHT')} * (${name('SEX')} == 'F' ? 0.85 : 1) / (72 * ${name('CREAT')}) * 10) / 10;`,
  ].join('\n');
}
