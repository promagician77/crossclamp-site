// CDISC ODM 1.3.2 metadata for a design: a vendor-neutral copy of the forms, items, code lists, range checks,
// visibility conditions and calculations, with CDASH and STS names as Alias elements. tests/run_all.mjs validates
// it against the official ODM 1.3.2 schema with xmllint. (Viedoc's own design import format is not ODM; this file
// is for review, archiving and other tools.)
import { emitCheckFor, emitVis, emitCalc } from './emit.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DT = { text: 'text', number: 'float', date: 'date', radio: 'text', checkbox: 'text', dropdown: 'text', calc: 'float', static: 'text' };
const tt = (s) => `<TranslatedText xml:lang="en">${esc(s)}</TranslatedText>`;

export function designToOdm(design, { created = '2026-12-13T09:00:00' } = {}) {
  const L = [];
  const units = new Map();
  for (const f of Object.values(design.forms)) for (const it of f.items) if (it.unit && !units.has(it.unit)) units.set(it.unit, `MU.${units.size + 1}`);
  L.push('<?xml version="1.0" encoding="UTF-8"?>');
  L.push(`<ODM xmlns="http://www.cdisc.org/ns/odm/v1.3" xmlns:xlink="http://www.w3.org/1999/xlink" FileType="Snapshot" FileOID="F.${design.id}.${design.version}" CreationDateTime="${created}" ODMVersion="1.3.2" Description="${esc(design.title)} (fictional, synthetic)">`);
  L.push(`<Study OID="ST.${design.id}">`);
  L.push(`<GlobalVariables><StudyName>${esc(design.title)}</StudyName><StudyDescription>${esc(design.summary)}</StudyDescription><ProtocolName>${design.id}</ProtocolName></GlobalVariables>`);
  if (units.size) {
    L.push('<BasicDefinitions>');
    for (const [u, oid] of units) L.push(`<MeasurementUnit OID="${oid}" Name="${esc(u)}"><Symbol>${tt(u)}</Symbol></MeasurementUnit>`);
    L.push('</BasicDefinitions>');
  }
  L.push(`<MetaDataVersion OID="MDV.${design.id}.${design.version}" Name="Design version ${design.version}" Description="Assembled from library version ${design.libVersion}">`);
  L.push('<Protocol>');
  design.events.forEach((e, i) => L.push(`<StudyEventRef StudyEventOID="SE.${e.id}" OrderNumber="${i + 1}" Mandatory="${e.type === 'Common' ? 'No' : 'Yes'}"/>`));
  L.push('</Protocol>');
  for (const e of design.events) {
    L.push(`<StudyEventDef OID="SE.${e.id}" Name="${esc(e.name)}" Repeating="${e.type === 'Common' ? 'Yes' : 'No'}" Type="${e.type === 'Common' ? 'Common' : 'Scheduled'}">`);
    e.forms.forEach((fid, i) => L.push(`<FormRef FormOID="F.${fid}" OrderNumber="${i + 1}" Mandatory="Yes"/>`));
    L.push('</StudyEventDef>');
  }
  const forms = Object.values(design.forms);
  for (const f of forms) L.push(`<FormDef OID="F.${f.id}" Name="${esc(f.name)}" Repeating="${f.repeating ? 'Yes' : 'No'}"><ItemGroupRef ItemGroupOID="IG.${f.id}.${f.group}" Mandatory="Yes"/></FormDef>`);
  const conds = [], methods = [];
  for (const f of forms) {
    L.push(`<ItemGroupDef OID="IG.${f.id}.${f.group}" Name="${esc(f.group)}" Repeating="${f.repeating ? 'Yes' : 'No'}" SASDatasetName="${esc(f.id.slice(0, 8))}" Domain="${esc(f.domain)}">`);
    f.items.filter((it) => it.type !== 'static').forEach((it, i) => {
      const a = [`ItemOID="IT.${f.id}.${it.id}"`, `OrderNumber="${i + 1}"`, `Mandatory="${it.req ? 'Yes' : 'No'}"`];
      if (it.calc) { a.push(`MethodOID="MT.${f.id}.${it.id}"`); methods.push([f, it]); }
      if (it.vis) { a.push(`CollectionExceptionConditionOID="CD.${f.id}.${it.id}"`); conds.push([f, it]); }
      L.push(`<ItemRef ${a.join(' ')}/>`);
    });
    L.push('</ItemGroupDef>');
  }
  const cls = new Set();
  for (const f of forms) for (const it of f.items.filter((x) => x.type !== 'static')) {
    const dt = DT[it.type];
    const attrs = [`OID="IT.${f.id}.${it.id}"`, `Name="${esc(it.id)}"`, `DataType="${dt}"`];
    if (dt === 'text') attrs.push(`Length="${it.len || 8}"`);
    if (dt === 'float') { attrs.push(`Length="${8}"`, `SignificantDigits="${it.dec || 0}"`); }
    if (it.cdash) attrs.push(`SDSVarName="${esc(it.cdash)}"`);
    L.push(`<ItemDef ${attrs.join(' ')}>`);
    L.push(`<Question>${tt(it.label)}</Question>`);
    if (it.unit) L.push(`<MeasurementUnitRef MeasurementUnitOID="${units.get(it.unit)}"/>`);
    if (it.min != null && it.type === 'number') {
      L.push(`<RangeCheck Comparator="GE" SoftHard="Soft"><CheckValue>${it.min}</CheckValue><ErrorMessage>${tt(`${it.label} is below ${it.min} ${it.unit || ''}`.trim())}</ErrorMessage></RangeCheck>`);
      L.push(`<RangeCheck Comparator="LE" SoftHard="Soft"><CheckValue>${it.max}</CheckValue><ErrorMessage>${tt(`${it.label} is above ${it.max} ${it.unit || ''}`.trim())}</ErrorMessage></RangeCheck>`);
    }
    for (const c of f.checks.filter((x) => x.item === it.id)) {
      L.push(`<RangeCheck Comparator="EQ" SoftHard="Soft"><FormalExpression Context="JavaScript (Viedoc-style data check ${esc(c.id)})">${esc(emitCheckFor(design, f, c))}</FormalExpression><ErrorMessage>${tt(c.msg)}</ErrorMessage></RangeCheck>`);
    }
    if (it.cl) { L.push(`<CodeListRef CodeListOID="CL.${it.cl}"/>`); cls.add(it.cl); }
    if (it.out && it.out !== it.id) L.push(`<Alias Context="Viedoc Output Field ID" Name="${esc(it.out)}"/>`);
    if (it.sts) L.push(`<Alias Context="STS ACSD v4.20.1 (${it.sts.match})" Name="${esc(it.sts.name)}"/>`);
    L.push('</ItemDef>');
  }
  for (const id of cls) {
    const cl = design.codelists[id];
    L.push(`<CodeList OID="CL.${id}" Name="${esc(cl.name)}" DataType="${cl.dataType === 'integer' ? 'integer' : 'text'}">`);
    for (const c of cl.items) {
      L.push(`<CodeListItem CodedValue="${esc(c.code)}"><Decode>${tt(c.label)}</Decode>${c.sub ? `<Alias Context="CDISC submission value" Name="${esc(c.sub)}"/>` : ''}</CodeListItem>`);
    }
    if (cl.ct) L.push(`<Alias Context="nci:ExtCodeID" Name="${cl.ct}"/>`);
    L.push('</CodeList>');
  }
  for (const [f, it] of conds) {
    L.push(`<ConditionDef OID="CD.${f.id}.${it.id}" Name="Hide ${esc(it.id)}"><Description>${tt(`Not collected unless ${it.vis.simple ? `${it.vis.simple.item} is ${it.vis.simple.is}` : 'the JavaScript condition holds'}`)}</Description><FormalExpression Context="JavaScript (true when the item is hidden)">${esc(`!(${emitVis(design, f, it)})`)}</FormalExpression></ConditionDef>`);
  }
  for (const [f, it] of methods) {
    L.push(`<MethodDef OID="MT.${f.id}.${it.id}" Name="${esc(it.label)}" Type="Computation"><Description>${tt(it.label)}</Description><FormalExpression Context="JavaScript (Viedoc-style function logic)">${esc(emitCalc(design, f, it))}</FormalExpression></MethodDef>`);
  }
  L.push('</MetaDataVersion></Study></ODM>');
  return L.join('\n') + '\n';
}
