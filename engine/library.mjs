// The cardiac surgery eCRF library: code lists and seven modules (forms), written once and assembled into
// study designs by studies.mjs. Item IDs follow CDASH where Viedoc allows it; where a CDASH name would clash
// with a Viedoc reserved word (age, bmi) the item gets a safe internal ID and carries the CDASH name as its
// Output Field ID, which is what the export uses.
// STS crosswalk: short names and sequence numbers from the public STS Adult Cardiac Surgery Database
// Data Specifications v4.20.1. "related" means the concept overlaps but the definition or codes differ.
import { R, L, op, fn, eq, isIn } from './expr.mjs';

export const LIB_VERSION = '1.0';

export const CODELISTS = {
  NY: { name: 'No / Yes', dataType: 'text', ct: 'C66742', items: [
    { code: 'N', label: 'No', sub: 'N', syn: ['n', 'no', '0', 'false', '-'] },
    { code: 'Y', label: 'Yes', sub: 'Y', syn: ['y', 'yes', '1', 'true', 'x', '+'] }] },
  SEX: { name: 'Sex', dataType: 'text', ct: 'C66731', items: [
    { code: 'F', label: 'Female', sub: 'F', syn: ['f', 'female', 'fem'] },
    { code: 'M', label: 'Male', sub: 'M', syn: ['m', 'male'] },
    { code: 'U', label: 'Unknown', sub: 'U', syn: ['u', 'unknown', 'unk'] }] },
  ETHNIC: { name: 'Ethnicity', dataType: 'text', ct: 'C66790', items: [
    { code: 'HISP', label: 'Hispanic or Latino', sub: 'HISPANIC OR LATINO' },
    { code: 'NHISP', label: 'Not Hispanic or Latino', sub: 'NOT HISPANIC OR LATINO' },
    { code: 'NR', label: 'Not reported', sub: 'NOT REPORTED' },
    { code: 'UNK', label: 'Unknown', sub: 'UNKNOWN' }] },
  RACE: { name: 'Race', dataType: 'text', ct: 'C74457', items: [
    { code: 'AIAN', label: 'American Indian or Alaska Native', sub: 'AMERICAN INDIAN OR ALASKA NATIVE' },
    { code: 'ASIAN', label: 'Asian', sub: 'ASIAN' },
    { code: 'BLACK', label: 'Black or African American', sub: 'BLACK OR AFRICAN AMERICAN' },
    { code: 'NHPI', label: 'Native Hawaiian or Other Pacific Islander', sub: 'NATIVE HAWAIIAN OR OTHER PACIFIC ISLANDER' },
    { code: 'WHITE', label: 'White', sub: 'WHITE' },
    { code: 'NR', label: 'Not reported', sub: 'NOT REPORTED' },
    { code: 'UNK', label: 'Unknown', sub: 'UNKNOWN' }] },
  DIAB: { name: 'Diabetes treatment', dataType: 'text', items: [
    { code: 'NONE', label: 'No diabetes', syn: ['none', 'no', 'n', '0'] },
    { code: 'DIET', label: 'Diet only', syn: ['diet', 'diet only', 'diet controlled'] },
    { code: 'ORAL', label: 'Oral or non-insulin injectable', syn: ['oral', 'oha', 'tablets', 'po', 'metformin'] },
    { code: 'INSULIN', label: 'Insulin', syn: ['insulin', 'iddm', 'ins'] }] },
  NYHA: { name: 'NYHA class', dataType: 'integer', items: [
    { code: '1', label: 'I: no symptoms on moderate exertion', syn: ['1', 'i', 'class 1', 'class i', 'nyha i', 'nyha 1'] },
    { code: '2', label: 'II: symptoms on moderate exertion', syn: ['2', 'ii', 'class 2', 'class ii', 'nyha ii', 'nyha 2'] },
    { code: '3', label: 'III: symptoms on light exertion', syn: ['3', 'iii', 'class 3', 'class iii', 'nyha iii', 'nyha 3'] },
    { code: '4', label: 'IV: symptoms at rest', syn: ['4', 'iv', 'class 4', 'class iv', 'nyha iv', 'nyha 4'] }] },
  PHT: { name: 'PA systolic pressure band', dataType: 'text', items: [
    { code: 'NO', label: 'Below 31 mmHg or not elevated', syn: ['no', 'none', 'normal'] },
    { code: 'MOD', label: '31 to 55 mmHg', syn: ['mod', 'moderate'] },
    { code: 'SEV', label: 'Above 55 mmHg', syn: ['sev', 'severe'] }] },
  URG: { name: 'Urgency', dataType: 'text', items: [
    { code: 'ELECT', label: 'Elective', syn: ['elective', 'elect', 'e'] },
    { code: 'URGENT', label: 'Urgent (same admission)', syn: ['urgent', 'u'] },
    { code: 'EMERG', label: 'Emergency (before next working day)', syn: ['emergent', 'emergency', 'emerg'] },
    { code: 'SALV', label: 'Salvage', syn: ['salvage', 'salv'] }] },
  WOI: { name: 'Weight of intervention', dataType: 'text', items: [
    { code: 'CABG', label: 'Isolated CABG', syn: ['isolated cabg', 'cabg', 'cabg only'] },
    { code: 'ONENON', label: 'Single non-CABG major procedure', syn: ['single non-cabg', '1 non-cabg', 'single non cabg'] },
    { code: 'TWO', label: 'Two major procedures', syn: ['2 procedures', 'two', '2'] },
    { code: 'THREEPL', label: 'Three or more major procedures', syn: ['3+', '3 or more', 'three or more'] }] },
  PROC: { name: 'Procedures performed', dataType: 'text', items: [
    { code: 'CABG', label: 'Coronary bypass' }, { code: 'AVR', label: 'Aortic valve replacement' },
    { code: 'AVREP', label: 'Aortic valve repair' }, { code: 'MVR', label: 'Mitral valve replacement' },
    { code: 'MVREP', label: 'Mitral valve repair' }, { code: 'TVSURG', label: 'Tricuspid valve surgery' },
    { code: 'ROOT', label: 'Aortic root' }, { code: 'ASCAO', label: 'Ascending aorta' },
    { code: 'ARCH', label: 'Aortic arch' }, { code: 'OTHER', label: 'Other cardiac procedure' }] },
  AKI: { name: 'AKI stage (KDIGO)', dataType: 'integer', items: [
    { code: '0', label: 'No AKI', syn: ['0', 'none', 'no aki', 'no'] },
    { code: '1', label: 'Stage 1', syn: ['1', 'stage 1', 'i'] },
    { code: '2', label: 'Stage 2', syn: ['2', 'stage 2', 'ii'] },
    { code: '3', label: 'Stage 3 (includes new dialysis)', syn: ['3', 'stage 3', 'iii'] }] },
  DSTAT: { name: 'Status at discharge', dataType: 'text', items: [
    { code: 'ALIVE', label: 'Alive', syn: ['alive', 'a', 'discharged', 'home'] },
    { code: 'DEAD', label: 'Dead', syn: ['dead', 'died', 'expired', 'd'] }] },
  M30: { name: 'Status at 30 days', dataType: 'text', items: [
    { code: 'ALIVE', label: 'Alive', syn: ['alive', 'a'] },
    { code: 'DEAD', label: 'Dead', syn: ['dead', 'died', 'expired', 'd'] },
    { code: 'UNK', label: 'Unknown', syn: ['unknown', 'unk', '?', 'lost'] }] },
  AESEV: { name: 'Severity', dataType: 'text', ct: 'C66769', items: [
    { code: 'MILD', label: 'Mild', sub: 'MILD' }, { code: 'MOD', label: 'Moderate', sub: 'MODERATE' },
    { code: 'SEV', label: 'Severe', sub: 'SEVERE' }] },
  AEREL: { name: 'Relationship to study procedure', dataType: 'text', items: [
    { code: 'NOT', label: 'Not related' }, { code: 'UNLIK', label: 'Unlikely' }, { code: 'POSS', label: 'Possible' },
    { code: 'PROB', label: 'Probable' }, { code: 'DEF', label: 'Definite' }] },
  AEOUT: { name: 'Outcome', dataType: 'text', ct: 'C66768', items: [
    { code: 'RECOV', label: 'Recovered or resolved', sub: 'RECOVERED/RESOLVED' },
    { code: 'RECSEQ', label: 'Recovered with sequelae', sub: 'RECOVERED/RESOLVED WITH SEQUELAE' },
    { code: 'RECING', label: 'Recovering or resolving', sub: 'RECOVERING/RESOLVING' },
    { code: 'NOTREC', label: 'Not recovered or not resolved', sub: 'NOT RECOVERED/NOT RESOLVED' },
    { code: 'FATAL', label: 'Fatal', sub: 'FATAL' }, { code: 'UNK', label: 'Unknown', sub: 'UNKNOWN' }] },
  NCOMPLT: { name: 'Completion status', dataType: 'text', ct: 'C66727', items: [
    { code: 'COMPL', label: 'Completed', sub: 'COMPLETED' }, { code: 'WDSUBJ', label: 'Withdrawal by subject', sub: 'WITHDRAWAL BY SUBJECT' },
    { code: 'DEATH', label: 'Death', sub: 'DEATH' }, { code: 'LOST', label: 'Lost to follow-up', sub: 'LOST TO FOLLOW-UP' },
    { code: 'OTHER', label: 'Other', sub: 'OTHER' }] },
  DISSECT: { name: 'Aortic dissection', dataType: 'text', items: [
    { code: 'NONE', label: 'No dissection' }, { code: 'TYPEA', label: 'Stanford type A' }, { code: 'TYPEB', label: 'Stanford type B' }] },
  EXTENT: { name: 'Extent of aortic repair', dataType: 'text', items: [
    { code: 'ROOT', label: 'Root' }, { code: 'ASC', label: 'Ascending only' }, { code: 'HEMI', label: 'Hemiarch' }, { code: 'TOTAL', label: 'Total arch' }] },
};

const yn = (id, label, extra = {}) => ({ id, label, type: 'radio', cl: 'NY', req: true, ...extra });
const crit = (id, label) => yn(id, label, { vis: { simple: { item: 'AESER', is: 'Y' } }, cdash: id });

export const MODULES = [
  {
    id: 'DM', name: 'Demographics', domain: 'DM', group: 'DMG',
    items: [
      { id: 'BRTHDAT', label: 'Date of birth', type: 'date', req: true, cdash: 'BRTHDAT', sts: { name: 'DOB', seq: 65, match: 'same' }, phi: 'date', help: 'Prospective studies only. Retrospective designs collect age at surgery instead.' },
      { id: 'DMAGE', label: 'Age at surgery', type: 'number', dec: 0, unit: 'years', min: 18, max: 110, req: true, out: 'AGE', cdash: 'AGE', sts: { name: 'Age', seq: 70, match: 'same' }, help: 'Internal ID DMAGE: "age" is a Viedoc function name. Exported as AGE.' },
      { id: 'SEX', label: 'Sex', type: 'radio', cl: 'SEX', req: true, cdash: 'SEX', sts: { name: 'Gender', seq: 75, match: 'related', note: 'same concept, STS uses numeric codes' } },
      { id: 'ETHNIC', label: 'Ethnicity', type: 'radio', cl: 'ETHNIC', req: true, cdash: 'ETHNIC' },
      { id: 'RACE', label: 'Race (tick all that apply)', type: 'checkbox', cl: 'RACE', req: true, cdash: 'RACE' },
    ],
    checks: [
      { id: 'AGE_DOB', item: 'DMAGE', onlyWith: 'BRTHDAT', ast: op('==', R('DMAGE'), fn('ageYears', R('BRTHDAT'), R('INTRAOP.SURGDAT'))),
        msg: 'Age does not match date of birth and date of surgery. Check both dates.' },
    ],
  },
  {
    id: 'PREOP', name: 'Pre-Op Risk Factors', domain: 'MH', group: 'PREOPG',
    note: 'Every EuroSCORE II input lives here, so the score is computed, not abstracted.',
    items: [
      { id: 'ADMDAT', label: 'Date of index admission', type: 'date', req: true, sts: { name: 'AdmitDt', seq: 305, match: 'same' }, phi: 'date' },
      { id: 'HEIGHT', label: 'Height', type: 'number', dec: 0, unit: 'cm', min: 120, max: 220, req: true, out: 'HEIGHT_VSORRES', cdash: 'VSORRES', sts: { name: 'HeightCm', seq: 330, match: 'same' } },
      { id: 'WEIGHT', label: 'Weight', type: 'number', dec: 1, unit: 'kg', min: 30, max: 250, req: true, out: 'WEIGHT_VSORRES', cdash: 'VSORRES', sts: { name: 'WeightKg', seq: 335, match: 'same' }, help: 'Kilograms. Pounds divided by 2.2046.' },
      { id: 'VSBMI', label: 'Body mass index (calculated)', type: 'calc', dec: 1, unit: 'kg/m2', out: 'BMI_VSORRES', cdash: 'VSORRES',
        calc: { kind: 'ast', ast: fn('round1', op('/', R('WEIGHT'), op('*', op('/', R('HEIGHT'), L(100)), op('/', R('HEIGHT'), L(100))))) },
        vectors: [{ in: { WEIGHT: 80, HEIGHT: 175 }, out: 26.1 }, { in: { WEIGHT: 62.5, HEIGHT: 160 }, out: 24.4 }, { in: { WEIGHT: 80, HEIGHT: null }, out: null }],
        help: 'Internal ID VSBMI: "bmi" is a Viedoc function name.' },
      { id: 'CREAT', label: 'Last serum creatinine before surgery', type: 'number', dec: 2, unit: 'mg/dL', min: 0.2, max: 15, req: true, out: 'CREAT_LBORRES', cdash: 'LBORRES', sts: { name: 'CreatLst', seq: 605, match: 'same' }, help: 'mg/dL. A value above 15 is usually umol/L: divide by 88.4.' },
      { id: 'CRCL', label: 'Creatinine clearance, Cockcroft-Gault (calculated)', type: 'calc', dec: 1, unit: 'mL/min', calc: { kind: 'crcl' },
        vectors: [{ in: { 'DM.DMAGE': 65, WEIGHT: 80, CREAT: 1.0, 'DM.SEX': 'M' }, out: 83.3 }, { in: { 'DM.DMAGE': 78, WEIGHT: 58, CREAT: 1.4, 'DM.SEX': 'F' }, out: 30.3 }, { in: { 'DM.DMAGE': 70, WEIGHT: 90, CREAT: null, 'DM.SEX': 'M' }, out: null }] },
      yn('DIALYS', 'On dialysis before surgery', { sts: { name: 'Dialysis', seq: 375, match: 'same' } }),
      { id: 'DIABETES', label: 'Diabetes', type: 'radio', cl: 'DIAB', req: true, sts: { name: 'Diabetes', seq: 360, match: 'related', note: 'STS splits presence (Diabetes) and control (DiabCtrl, seq 365)' } },
      yn('ECA', 'Extracardiac arteriopathy', { help: 'Claudication, carotid occlusion or more than 50% stenosis, amputation for arterial disease, or prior or planned intervention on the abdominal aorta, limb arteries or carotids.' }),
      yn('POORMOB', 'Poor mobility', { help: 'Severe impairment of mobility from musculoskeletal or neurological disease.' }),
      yn('PRVCSURG', 'Previous cardiac surgery', { help: 'One or more earlier major cardiac operations that opened the pericardium.', sts: { name: 'PrCVInt', seq: 665, match: 'related', note: 'STS counts any prior cardiovascular intervention, PCI included' } }),
      yn('CLD', 'Chronic lung disease'),
      yn('ACTENDO', 'Active endocarditis', { help: 'Still on antibiotics for endocarditis at the time of surgery.' }),
      yn('CRITPRE', 'Critical preoperative state', { help: 'Ventricular arrhythmia or aborted sudden death, cardiac massage, ventilation before anaesthesia, inotropes, balloon pump or VAD before anaesthesia, or acute renal failure.' }),
      { id: 'NYHA', label: 'NYHA class', type: 'radio', cl: 'NYHA', req: true, sts: { name: 'ClassNYH', seq: 915, match: 'same' } },
      yn('CCS4', 'CCS class 4 angina'),
      { id: 'LVEF', label: 'Left ventricular ejection fraction', type: 'number', dec: 0, unit: '%', min: 5, max: 80, req: true, sts: { name: 'HDEF', seq: 1545, match: 'same' } },
      yn('RECMI', 'Myocardial infarction within 90 days', { sts: { name: 'MIWhen', seq: 890, match: 'related', note: 'STS records timing bands after PrevMI (seq 885)' } }),
      { id: 'PASP', label: 'PA systolic pressure, if measured', type: 'number', dec: 0, unit: 'mmHg', min: 10, max: 120, req: false },
      { id: 'PHTN', label: 'Pulmonary hypertension band', type: 'radio', cl: 'PHT', req: true },
      { id: 'URGENCY', label: 'Urgency', type: 'radio', cl: 'URG', req: true, sts: { name: 'Status', seq: 1975, match: 'related', note: 'STS wording and salvage definition differ slightly' } },
      { id: 'WEIGHTINT', label: 'Weight of intervention', type: 'radio', cl: 'WOI', req: true },
      yn('AORTA', 'Surgery on the thoracic aorta'),
      { id: 'ES2', label: 'EuroSCORE II predicted mortality (calculated)', type: 'calc', dec: 2, unit: '%', calc: { kind: 'es2' }, help: 'Empty until every input is answered: a missing answer is never read as No.' },
    ],
    checks: [
      { id: 'ADM_LE_SURG', item: 'ADMDAT', ast: op('<=', R('ADMDAT'), R('INTRAOP.SURGDAT')), msg: 'Admission date is after the date of surgery.' },
      { id: 'BMI_PLAUS', item: 'WEIGHT', ast: op('&&', op('>=', R('VSBMI'), L(13)), op('<=', R('VSBMI'), L(70))), msg: 'BMI is outside 13 to 70. Check weight units (pounds entered as kg?) and height.' },
      { id: 'PHTN_PASP', item: 'PHTN', ast: op('||',
        op('&&', op('<', R('PASP'), L(31)), eq('PHTN', 'NO')),
        op('&&', op('>=', R('PASP'), L(31)), op('<=', R('PASP'), L(55)), eq('PHTN', 'MOD')),
        op('&&', op('>', R('PASP'), L(55)), eq('PHTN', 'SEV'))),
        msg: 'Pulmonary hypertension band does not match the measured PA systolic pressure.' },
    ],
  },
  {
    id: 'INTRAOP', name: 'Intra-Op Metrics', domain: 'PR', group: 'INTRAOPG',
    items: [
      { id: 'SURGDAT', label: 'Date of surgery', type: 'date', req: true, out: 'PRSTDAT', cdash: 'PRSTDAT', sts: { name: 'SurgDt', seq: 310, match: 'same' }, phi: 'date', help: 'Exported as the CDASH name PRSTDAT through the Output Field ID; the internal ID never changes.' },
      { id: 'PROC', label: 'Procedures performed', type: 'checkbox', cl: 'PROC', req: true, cdash: 'PRTRT' },
      { id: 'NUMDIST', label: 'Distal anastomoses', type: 'number', dec: 0, unit: 'anastomoses', min: 0, max: 8, req: false },
      yn('CPB', 'Cardiopulmonary bypass used'),
      { id: 'CPBTIME', label: 'Bypass time', type: 'number', dec: 0, unit: 'min', min: 0, max: 900, req: true, vis: { simple: { item: 'CPB', is: 'Y' } }, sts: { name: 'PerfusTm', seq: 2400, match: 'same' } },
      { id: 'XCLAMP', label: 'Aortic cross-clamp time', type: 'number', dec: 0, unit: 'min', min: 0, max: 600, req: true, vis: { simple: { item: 'CPB', is: 'Y' } }, sts: { name: 'XClampTm', seq: 2435, match: 'same' } },
      yn('CIRCARR', 'Circulatory arrest', { vis: { simple: { item: 'CPB', is: 'Y' } } }),
      { id: 'CIRCTIME', label: 'Circulatory arrest time', type: 'number', dec: 0, unit: 'min', min: 0, max: 180, req: true, vis: { simple: { item: 'CIRCARR', is: 'Y' } } },
      { id: 'LOWTEMP', label: 'Lowest core temperature', type: 'number', dec: 1, unit: '°C', min: 10, max: 37.5, req: false },
      yn('IABP', 'Balloon pump or other mechanical support started in theatre'),
      { id: 'TXRBC', label: 'Red cell units transfused in theatre', type: 'number', dec: 0, unit: 'units', min: 0, max: 60, req: false },
    ],
    checks: [
      { id: 'XCL_LE_CPB', item: 'XCLAMP', ast: op('<=', R('XCLAMP'), R('CPBTIME')), msg: 'Cross-clamp time is longer than bypass time. Check both times.' },
      { id: 'CIRC_LE_CPB', item: 'CIRCTIME', ast: op('<=', R('CIRCTIME'), R('CPBTIME')), msg: 'Circulatory arrest time is longer than bypass time.' },
    ],
  },
  {
    id: 'POSTOP', name: 'Post-Op Outcomes', domain: 'CE', group: 'POSTOPG',
    items: [
      { id: 'DSCHDAT', label: 'Hospital discharge date', type: 'date', req: true, sts: { name: 'DischDt', seq: 7006, match: 'same' }, phi: 'date' },
      { id: 'DSCHSTAT', label: 'Status at discharge', type: 'radio', cl: 'DSTAT', req: true, sts: { name: 'DischMortStat', seq: 7007, match: 'same' } },
      { id: 'DTHDAT', label: 'Date of death', type: 'date', req: true, vis: { simple: { item: 'DSCHSTAT', is: 'DEAD' } }, cdash: 'DTHDAT', phi: 'date' },
      { id: 'AKISTG', label: 'Highest AKI stage within 7 days (KDIGO)', type: 'radio', cl: 'AKI', req: true },
      yn('NEWRRT', 'New dialysis after surgery', { sts: { name: 'CRenDial', seq: null, match: 'related', note: 'STS post-op dialysis requirement' } }),
      yn('STROKE', 'Permanent stroke'),
      yn('REOPBLD', 'Re-operation for bleeding'),
      yn('NEWAF', 'New atrial fibrillation'),
      yn('DSWI', 'Deep sternal wound infection'),
      { id: 'VENTHRS', label: 'Total post-op ventilation', type: 'number', dec: 1, unit: 'hours', min: 0, max: 2000, req: true },
      { id: 'ICUHRS', label: 'ICU stay', type: 'number', dec: 0, unit: 'hours', min: 0, max: 5000, req: false },
      { id: 'LOSPO', label: 'Post-op length of stay (calculated)', type: 'calc', dec: 0, unit: 'days', calc: { kind: 'ast', ast: fn('days', R('INTRAOP.SURGDAT'), R('DSCHDAT')) },
        vectors: [{ in: { 'INTRAOP.SURGDAT': '2024-03-11', DSCHDAT: '2024-03-18' }, out: 7 }, { in: { 'INTRAOP.SURGDAT': '2024-02-27', DSCHDAT: '2024-03-02' }, out: 4 }, { in: { 'INTRAOP.SURGDAT': null, DSCHDAT: '2024-03-02' }, out: null }] },
    ],
    checks: [
      { id: 'DSCH_GE_SURG', item: 'DSCHDAT', ast: op('>=', R('DSCHDAT'), R('INTRAOP.SURGDAT')), msg: 'Discharge date is before the date of surgery.' },
      { id: 'DTH_EQ_DSCH', item: 'DTHDAT', ast: op('==', R('DTHDAT'), R('DSCHDAT')), msg: 'Died in hospital: date of death should equal the discharge date.' },
      { id: 'RRT_AKI3', item: 'AKISTG', ast: op('->', eq('NEWRRT', 'Y'), eq('AKISTG', '3')), msg: 'New dialysis is Yes, so the KDIGO stage must be 3.' },
    ],
  },
  {
    id: 'FU30', name: '30-Day Status', domain: 'DS', group: 'FU30G',
    items: [
      { id: 'MORT30', label: 'Status at 30 days after surgery', type: 'radio', cl: 'M30', req: true, sts: { name: 'Mt30Stat', seq: 7001, match: 'same' } },
      yn('READM30', 'Readmitted within 30 days', { sts: { name: 'Readmit', seq: 7140, match: 'related', note: 'check the STS readmission window definition' } }),
      { id: 'FUDAT', label: 'Date status confirmed', type: 'date', req: true, phi: 'date' },
    ],
    checks: [
      { id: 'FU_GE_SURG', item: 'FUDAT', ast: op('>=', R('FUDAT'), R('INTRAOP.SURGDAT')), msg: 'Status date is before the date of surgery.' },
      { id: 'M30_INHOSP', item: 'MORT30', ast: op('->', op('&&', eq('POSTOP.DSCHSTAT', 'DEAD'), op('<=', fn('days', R('INTRAOP.SURGDAT'), R('POSTOP.DTHDAT')), L(30))), eq('MORT30', 'DEAD')),
        msg: 'Died in hospital within 30 days of surgery: 30-day status must be Dead.' },
    ],
  },
  {
    id: 'AE', name: 'Adverse Events', domain: 'AE', group: 'AEG', repeating: true,
    items: [
      { id: 'AETERM', label: 'Adverse event (verbatim)', type: 'text', len: 200, req: true, cdash: 'AETERM' },
      { id: 'AESTDAT', label: 'Start date', type: 'date', req: true, cdash: 'AESTDAT', phi: 'date' },
      yn('AEONGO', 'Ongoing', { cdash: 'AEONGO' }),
      { id: 'AEENDAT', label: 'End date', type: 'date', req: true, vis: { simple: { item: 'AEONGO', is: 'N' } }, cdash: 'AEENDAT', phi: 'date' },
      { id: 'AESEV', label: 'Severity', type: 'radio', cl: 'AESEV', req: true, cdash: 'AESEV' },
      yn('AESER', 'Serious', { cdash: 'AESER' }),
      crit('AESDTH', 'Resulted in death'), crit('AESLIFE', 'Life-threatening'), crit('AESHOSP', 'Required or prolonged hospitalization'),
      crit('AESDISAB', 'Persistent or significant disability'), crit('AESCONG', 'Congenital anomaly or birth defect'), crit('AESMIE', 'Other medically important event'),
      { id: 'AEREL', label: 'Relationship to study procedure', type: 'radio', cl: 'AEREL', req: true, cdash: 'AEREL' },
      { id: 'AEOUT', label: 'Outcome', type: 'radio', cl: 'AEOUT', req: true, cdash: 'AEOUT' },
    ],
    checks: [
      { id: 'AEEND_GE_ST', item: 'AEENDAT', ast: op('>=', R('AEENDAT'), R('AESTDAT')), msg: 'End date is before the start date.' },
      { id: 'AE_SER_CRIT', item: 'AESER', ast: op('->', eq('AESER', 'Y'), op('||', ...['AESDTH', 'AESLIFE', 'AESHOSP', 'AESDISAB', 'AESCONG', 'AESMIE'].map((k) => eq(k, 'Y')))),
        needs: ['AESER'], msg: 'Serious is Yes: tick at least one seriousness criterion.' },
      { id: 'AE_DTH_FATAL', item: 'AEOUT', ast: op('->', eq('AESDTH', 'Y'), eq('AEOUT', 'FATAL')), needs: ['AESDTH', 'AEOUT'], msg: 'Resulted in death is Yes, so the outcome must be Fatal.' },
      { id: 'AE_FATAL_DTH', item: 'AESDTH', ast: op('->', eq('AEOUT', 'FATAL'), op('&&', eq('AESER', 'Y'), eq('AESDTH', 'Y'))), needs: ['AEOUT'], msg: 'Outcome is Fatal: mark the event serious with Resulted in death.' },
      { id: 'AE_ONGO_OUT', item: 'AEOUT', ast: op('->', eq('AEONGO', 'Y'), op('!', isIn('AEOUT', ['RECOV', 'RECSEQ', 'FATAL']))), needs: ['AEONGO', 'AEOUT'], msg: 'An ongoing event cannot have a recovered or fatal outcome.' },
    ],
  },
  {
    id: 'DS', name: 'Study Completion', domain: 'DS', group: 'DSG',
    items: [
      { id: 'DSDECOD', label: 'Completion status', type: 'radio', cl: 'NCOMPLT', req: true, cdash: 'DSDECOD' },
      { id: 'DSSTDAT', label: 'Date of completion or discontinuation', type: 'date', req: true, cdash: 'DSSTDAT', phi: 'date' },
      { id: 'DSTERM', label: 'Reason, if other', type: 'text', len: 200, req: true, vis: { simple: { item: 'DSDECOD', is: 'OTHER' } }, cdash: 'DSTERM' },
    ],
    checks: [
      { id: 'DS_GE_SURG', item: 'DSSTDAT', ast: op('>=', R('DSSTDAT'), R('INTRAOP.SURGDAT')), msg: 'Completion date is before the date of surgery.' },
    ],
  },
];

// Study-specific forms (not part of the library; each lives in one study).
export const STUDY_FORMS = {
  AORTDX: {
    id: 'AORTDX', name: 'Aortic Disease Details', domain: 'MH', group: 'AORTDXG',
    items: [
      { id: 'DISSECT', label: 'Aortic dissection', type: 'radio', cl: 'DISSECT', req: true },
      { id: 'EXTENT', label: 'Extent of repair', type: 'radio', cl: 'EXTENT', req: true },
      yn('ACP', 'Antegrade cerebral perfusion', { vis: { ast: eq('INTRAOP.CIRCARR', 'Y') } }),
    ],
    checks: [],
  },
  ELIG: {
    id: 'ELIG', name: 'Eligibility', domain: 'IE', group: 'ELIGG',
    items: [
      { id: 'CONSDAT', label: 'Date of informed consent', type: 'date', req: true, cdash: 'RFICDAT', phi: 'date' },
      yn('INCL01', 'Adult scheduled for cardiac surgery with bypass'),
      yn('INCL02', 'Able to attend the 30-day visit'),
      yn('EXCL01', 'Emergency or salvage operation'),
    ],
    checks: [
      { id: 'CONS_LE_SURG', item: 'CONSDAT', ast: op('<=', R('CONSDAT'), R('INTRAOP.SURGDAT')), msg: 'Consent date is after the date of surgery.' },
      { id: 'ELIG_MET', item: 'EXCL01', ast: op('&&', eq('INCL01', 'Y'), eq('INCL02', 'Y'), eq('EXCL01', 'N')), msg: 'The subject does not meet eligibility. Confirm with the investigator before continuing.' },
    ],
  },
};
