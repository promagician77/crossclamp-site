// Office-hours plan for the internal builders, mapped to the topics of the self-paced Viedoc Study Build
// Certification (as listed by Viedoc: forms and workflow, edit check programming, roles and responsibilities,
// design version management, global design settings, post-live changes and configuration best practices).
// Each planted mistake is an exercise: the trainee finds it in a build, fixes it, and the checker confirms.
export const SESSIONS = [
  { n: 1, topic: 'Forms and workflow', title: 'The library and its naming rules',
    together: 'Build Demographics and Pre-Op Risk Factors of R-01 from the library spec, side by side in Viedoc Designer.',
    exercises: ['P01', 'P13', 'P02'], done: 'Both forms preview with the same item IDs as the spec, and the checker reports nothing.' },
  { n: 2, topic: 'Forms and workflow', title: 'Events and cross-form references',
    together: 'Place the five library forms in the index admission event; compare with the six events of P-01.',
    exercises: ['P07', 'P16', 'P03'], done: 'Every EventID.FormID.ItemID reference resolves in both designs.' },
  { n: 3, topic: 'Edit check programming', title: 'Data checks and the UAT rows that prove them',
    together: 'Write the intra-op and post-op checks from the library, then run their generated UAT rows in the test environment.',
    exercises: ['P10', 'P04', 'P05', 'P06'], done: 'Each check has a row that raises its query and a row that does not, and both behave as written.' },
  { n: 4, topic: 'Roles and responsibilities', title: 'Who enters, reviews, signs and sees what',
    together: 'Set up abstractor, reviewer, monitor and investigator roles; investigator signature on P-01; no identifiers in chart reviews.',
    exercises: ['P12'], done: 'A test user in each role sees and can do only what the role table says.' },
  { n: 5, topic: 'Design version management', title: 'Versions and the rename trap',
    together: 'Publish R-01 version 1.0, then make version 1.1 that adds an item, and compare the two.',
    exercises: ['P11'], done: 'The version comparison shows additions only; no production item ID changes.' },
  { n: 6, topic: 'Global design settings', title: 'Item groups, units and SAS-safe exports',
    together: 'Review global settings and the export of R-02: dataset names, Output Field IDs, units.',
    exercises: ['P08', 'P15', 'P14'], done: 'The export opens in SAS or R with every column named and unit-labelled.' },
  { n: 7, topic: 'Post-live changes and configuration best practices', title: 'Adverse events, then a study on your own',
    together: 'Walk through the AE log of P-01 against ICH E2A; then each trainee builds a new chart review (R-03) from the library alone.',
    exercises: ['P09'], done: 'Sign-off: the checker reports nothing on R-03, every generated UAT row passes, and a reviewer walks through it with the trainee.' },
];
