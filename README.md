# Cardiac surgery eCRF library for Viedoc study builds (demo site)

Static site. Deploy the folder as it is: Vercel reads vercel.json (no build step, strict CSP, noindex).

The Patapsco Cardiac Surgery Research Lab is fictional and every record is synthetic. The library, the three
study designs, the build checker, the UAT generator and the spreadsheet importer in `engine/` run in this page
and in Node (the kit). Nothing here connects to Viedoc.

## Measured

- Library: 7 modules, 72 items, 17 data checks, 4 calculated items (BMI, Cockcroft-Gault creatinine clearance, EuroSCORE II, post-op length of stay), 19 code lists; 22 items crosswalked to STS Adult Cardiac Surgery Database v4.20.1 short names (15 same, 7 related).
- Reuse: R-01 98.2%, R-02 94.7%, P-01 94.7% of items come unchanged from the library.
- Build check (22 rules): 0 findings on the three clean designs; 16 of 16 planted mistakes caught, each by its own rule, alone; all 16 together (19 findings, no other rule fired).
- Rename trap: renaming SURGDAT to PRSTDAT in R-01 version 1.1 breaks 5 references in production version 1.0 (PREOP.ADM_LE_SURG (data check); POSTOP.DSCH_GE_SURG (data check); POSTOP.LOSPO (function); FU30.FU_GE_SURG (data check); FU30.M30_INHOSP (data check)).
- UAT: 210 of 210 generated rows agree (generated Viedoc-style JavaScript run in Node against the specification); every one of the 39 data checks has a firing and a passing row; 2,340 random inputs agree; 332 range and required rows listed for Viedoc.
- EuroSCORE II: published worked example 0.64% (expected 0.64%); independent Python implementation agrees on 500 patients.
- ODM 1.3.2: 3 of 3 design exports validate against the official CDISC schema with xmllint; an invalid copy fails.
- Spreadsheet move, 424 synthetic rows (412 operations): importer 12,654 correct, 928 held as queries, 14 wrong (plausible typos), 0 lost, 0 identifier cells carried; first-draft script 320 wrong, 1,234 lost, 12 duplicate subjects, 863 identifier cells carried.
- Tests: 3,775 of 3,775 checks in 11 suites. Browser QA: 42 of 42 checks, 0 axe violations in 32 views (8 tabs at 1360 and 390 px, light and dark).

## Not measured

- Nothing was built or run inside Viedoc. The JavaScript follows the shapes in the Viedoc Designer guide and must be confirmed in a Viedoc test environment, including how Viedoc passes dates and coded answers to scripts.
- Viedoc's design import format is not ODM; the ODM files are for review and other tools.
- CDISC Controlled Terminology values are a typed subset; STS names are from the public v4.20.1 specifications.
- The spreadsheet's error rates are assumptions, not measurements of a real sheet.
- HIPAA and Part 11 points are engineering defaults, not legal advice.
