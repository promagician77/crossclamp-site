// Viedoc naming facts used by the build checker, from the Viedoc Designer User Guide
// ("Reserved words in events, forms, items, functions, and variables" and "Configuring form item settings").
export const FN_WORDS = ['addDays', 'age', 'bmi', 'createRangeValue', 'date', 'days', 'getDecimalCount', 'getRangeValue', 'getRangeValueFormattedNumber', 'hours', 'inRange', 'minute', 'now', 'parseDate', 'parseRangeValue', 'parseTime', 'subDays', 'time', 'today'];
export const ITEM_RESERVED = ['__ARID', '__DATASTATUS', '__format', '__GROUPDATASTATUS', '__SDV', 'ActivityId', 'ActivityName', 'DesignVersion', 'EventDate', 'EventId', 'EventName', 'EventSeq', 'HAS_FILTERED_VALUES', 'InitiatedBy', 'InitiatedDate', 'LastEditedBy', 'LastEditedDate', 'SiteCode', 'SiteName', 'SiteSeq', 'SubjectId', 'SubjectSeq'];
export const OID_RESERVED = ['ActivityDefId', 'Category', 'CountryCode', 'EventDate', 'FormDefId', 'FormId', 'FormRepeatKey', 'Language', 'OriginSubjectFormSeqNo', 'RoleDefId', 'SiteCode', 'SiteSubjectSeqNo', 'SourceSubjectFormSeqNo', 'StudyEventDefId', 'StudyEventId', 'StudyEventName', 'StudyEventRepeatKey', 'StudyEventType', 'StudyId', 'StudySiteId', 'StudySubjectSeqNo', 'SubjectFormSeqNo', 'SubjectId', 'SubjectKey', '$EVENT', '$LAST', '$PREV', '$THIS'];
export const FORM_RESERVED = ['CodeLists', 'Event dates', 'Items', 'Queries', 'README', 'Review status', 'SDV', 'WHODrug', 'MedDRA', 'ATC'];
export const JS_KEYWORDS = ['abstract', 'arguments', 'await', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'double', 'else', 'enum', 'eval', 'export', 'extends', 'false', 'final', 'finally', 'float', 'for', 'function', 'goto', 'if', 'implements', 'import', 'in', 'instanceof', 'int', 'interface', 'let', 'long', 'native', 'new', 'null', 'package', 'private', 'protected', 'public', 'return', 'short', 'static', 'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'true', 'try', 'typeof', 'var', 'void', 'volatile', 'while', 'with', 'yield'];
export const FORM_ID_MAX = 33;   // "Form ID: 33 characters"
export const EVENT_ID_MAX = 32;  // "Activity ID and Event ID: truncated at 32 characters"

// CDISC Controlled Terminology submission values for the code lists that carry a CT code (subset used here).
export const CT = {
  C66742: ['N', 'Y', 'U', 'NA'],
  C66731: ['F', 'M', 'U', 'UNDIFFERENTIATED'],
  C66790: ['HISPANIC OR LATINO', 'NOT HISPANIC OR LATINO', 'NOT REPORTED', 'UNKNOWN'],
  C74457: ['AMERICAN INDIAN OR ALASKA NATIVE', 'ASIAN', 'BLACK OR AFRICAN AMERICAN', 'NATIVE HAWAIIAN OR OTHER PACIFIC ISLANDER', 'WHITE', 'NOT REPORTED', 'UNKNOWN', 'MULTIPLE', 'OTHER'],
  C66769: ['MILD', 'MODERATE', 'SEVERE'],
  C66768: ['FATAL', 'NOT RECOVERED/NOT RESOLVED', 'RECOVERED/RESOLVED', 'RECOVERED/RESOLVED WITH SEQUELAE', 'RECOVERING/RESOLVING', 'UNKNOWN'],
  C66727: ['COMPLETED', 'WITHDRAWAL BY SUBJECT', 'DEATH', 'LOST TO FOLLOW-UP', 'OTHER', 'ADVERSE EVENT', 'PHYSICIAN DECISION', 'PROTOCOL DEVIATION', 'SCREEN FAILURE'],
};

export const RULES = [
  { id: 'V-RESERVED-FN', title: 'Item or form ID is a Viedoc function name (age, bmi, date, days, today...)', source: 'Viedoc Designer guide: reserved words; IDs that differ only in case count as the same ID' },
  { id: 'V-RESERVED-ITEM', title: 'Item ID or Output ID is reserved by Viedoc (SubjectId, EventDate, SiteCode...)', source: 'Viedoc Designer guide: reserved words' },
  { id: 'V-RESERVED-FORM', title: 'Form ID is reserved (Items, CodeLists, README, Queries, SDV, MedDRA...)', source: 'Viedoc Designer guide: reserved words' },
  { id: 'V-CD-SUFFIX', title: 'Item ID ends in CD: the Excel/CSV export adds <ID>CD for every coded item', source: 'Viedoc Designer guide: reserved words' },
  { id: 'V-CASE-DUP', title: 'Two IDs differ only by upper or lower case', source: 'Viedoc Designer guide: reserved words' },
  { id: 'V-LENGTH', title: 'Form ID over 33 characters, or event ID over 32', source: 'Viedoc Designer guide: reserved words, length limits' },
  { id: 'V-JS-KEYWORD', title: 'Item ID is a JavaScript reserved word', source: 'Viedoc Designer guide: reserved words' },
  { id: 'V-CODE-LEADZERO', title: 'Code list value has a leading zero', source: 'Viedoc Designer guide: form item settings' },
  { id: 'V-CODE-NEG', title: 'Code list value is negative (breaks checkbox export to SAS)', source: 'Viedoc Designer guide: form item settings and reserved words' },
  { id: 'V-CODE-ALPHA', title: 'Text code has spaces, punctuation or lower case (codes should be capitals, under 8 characters)', source: 'Viedoc Designer guide: form item settings' },
  { id: 'V-CODE-LABEL', title: 'Code list label is blank or repeated within one item', source: 'Viedoc Designer guide: form item settings' },
  { id: 'V-GROUP-DUP', title: 'Item group ID used in two forms (the form will not save)', source: 'Viedoc Designer guide: form item settings' },
  { id: 'V-XREF', title: 'A check, visibility condition or function points at an event, form or item that is not in this design', source: 'Viedoc Designer guide: cross-form references EventID.FormID.ItemID' },
  { id: 'V-WATCH', title: 'An ID or label that is just "watch" exports a blank CRF', source: 'Viedoc Designer guide: reserved words' },
  { id: 'S-SASNAME', title: 'Export name is not a valid SAS name (letter or underscore first, 32 characters at most)', source: 'SAS variable naming rules' },
  { id: 'C-AE-SERIOUS', title: 'Serious adverse event without all six seriousness criteria and a check that one is ticked', source: 'ICH E2A seriousness criteria, CDASH AE domain' },
  { id: 'C-UNITS', title: 'Numeric item without a unit', source: 'Library convention' },
  { id: 'C-CT', title: 'Submission value not in the CDISC Controlled Terminology code list it claims', source: 'CDISC Controlled Terminology' },
  { id: 'T-UAT', title: 'A check or function has no recorded test that makes it fire and pass', source: 'FDA, Electronic Systems ... Q&A (2024), Q7 and Q8: validate protocol-specific configuration, document UAT' },
  { id: 'R-RENAME', title: 'An item ID in the production version is missing from the new version', source: 'Viedoc Designer guide: item IDs should not change between versions in a production study' },
  { id: 'R-TYPE', title: 'An item changed data type between the production and new version', source: 'Library convention' },
  { id: 'H-MINNEC', title: 'Direct identifier (name, MRN, phone, address...) collected in a retrospective design', source: 'HIPAA minimum necessary, 45 CFR 164.502(b); limited data set, 164.514(e) (engineering default, not legal advice)' },
];
export const RULE_IDS = RULES.map((r) => r.id);
