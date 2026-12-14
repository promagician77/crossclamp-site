# Office hours for the internal builders

Mapped to the topics of the self-paced Viedoc Study Build Certification. Each exercise is a planted mistake: find it, fix it, re-run the checker.

## Session 1: The library and its naming rules
Viedoc topic: Forms and workflow

Together: Build Demographics and Pre-Op Risk Factors of R-01 from the library spec, side by side in Viedoc Designer.

Exercises:
- Age at consent added as item "age". Rule V-RESERVED-FN. Fix: Rename to a non-reserved ID (CONSAGE) before the first save; export it as AGE through the Output Field ID if needed.
- XClamp added next to XCLAMP. Rule V-CASE-DUP. Fix: Use XCLAMP2. Viedoc treats XClamp and XCLAMP as the same ID.
- LBTESTCD next to coded item LBTEST. Rule V-CD-SUFFIX. Fix: Drop LBTESTCD: Viedoc already exports the code of LBTEST as LBTESTCD.

Done when: Both forms preview with the same item IDs as the spec, and the checker reports nothing.

## Session 2: Events and cross-form references
Viedoc topic: Forms and workflow

Together: Place the five library forms in the index admission event; compare with the six events of P-01.

Exercises:
- Creatinine clearance copied from R-01 with ADM.DM.SEX. Rule V-XREF. Fix: Point the reference at SCR.DM.SEX, or build from the library so references resolve per design.
- Form ID AORTIC_DISSECTION_DETAILS_FORM_V02. Rule V-LENGTH. Fix: AORTDX. Form IDs are limited to 33 characters and become dataset names.
- Site instructions form named README. Rule V-RESERVED-FORM. Fix: Use SITEINFO. README is one of the sheets in a Viedoc export.

Done when: Every EventID.FormID.ItemID reference resolves in both designs.

## Session 3: Data checks and the UAT rows that prove them
Viedoc topic: Edit check programming

Together: Write the intra-op and post-op checks from the library, then run their generated UAT rows in the test environment.

Exercises:
- Hand-written check with no test case. Rule T-UAT. Fix: Write the check in the library format so the UAT rows are generated, or record a firing and a passing case.
- AKI stage codes typed 00 to 03. Rule V-CODE-LEADZERO. Fix: Use 0, 1, 2, 3. Viedoc code lists should not have leading zeros.
- Ethnicity code "Not reported". Rule V-CODE-ALPHA. Fix: Code NR, label "Not reported", submission value NOT REPORTED.
- Checkbox option "None" coded -1. Rule V-CODE-NEG. Fix: Use a separate No/Yes question, or a positive code. Checkbox codes become SAS variable names.

Done when: Each check has a row that raises its query and a row that does not, and both behave as written.

## Session 4: Who enters, reviews, signs and sees what
Viedoc topic: Roles and responsibilities

Together: Set up abstractor, reviewer, monitor and investigator roles; investigator signature on P-01; no identifiers in chart reviews.

Exercises:
- Medical record number added to the chart review. Rule H-MINNEC. Fix: Keep MRN-to-subject links in a key file at the site, outside the EDC.

Done when: A test user in each role sees and can do only what the role table says.

## Session 5: Versions and the rename trap
Viedoc topic: Design version management

Together: Publish R-01 version 1.0, then make version 1.1 that adds an item, and compare the two.

Exercises:
- SURGDAT renamed to PRSTDAT in version 1.1. Rule R-RENAME. Fix: Keep the ID SURGDAT; the library already exports it as PRSTDAT through the Output Field ID.

Done when: The version comparison shows additions only; no production item ID changes.

## Session 6: Item groups, units and SAS-safe exports
Viedoc topic: Global design settings

Together: Review global settings and the export of R-02: dataset names, Output Field IDs, units.

Exercises:
- Study completion form reuses item group AEG. Rule V-GROUP-DUP. Fix: Give each form its own item group ID (DSG).
- 30-day status exported as 30DSTAT. Rule S-SASNAME. Fix: MORT30 or DSSTAT30: SAS names cannot start with a digit.
- Bypass time with no unit. Rule C-UNITS. Fix: Minutes. Without the unit, exports and annotated CRFs lose it too.

Done when: The export opens in SAS or R with every column named and unit-labelled.

## Session 7: Adverse events, then a study on your own
Viedoc topic: Post-live changes and configuration best practices

Together: Walk through the AE log of P-01 against ICH E2A; then each trainee builds a new chart review (R-03) from the library alone.

Exercises:
- AE form without "other medically important event". Rule C-AE-SERIOUS. Fix: Keep all six ICH E2A criteria; a serious event may meet only that one.

Done when: Sign-off: the checker reports nothing on R-03, every generated UAT row passes, and a reviewer walks through it with the trainee.
