# Prompt coverage — measured by mutation

- Measured: 2026-11-26T07:52:55.488Z
- Method: one defect per prompt section (the first body word of the section replaced); the shipped suite runs in a throwaway copy; caught = the suite exits non-zero
- Result: **35 of 274 sections caught (12.8%)**
- Of those: 23 caught by the record's section hash (the policy self-check), 12 caught by a semantic check that names the content
- Unheld: 239 sections — a defect in them passes the whole shipped suite

## Per asset

| asset | sections | caught | unheld |
| --- | ---: | ---: | ---: |
| prompt-overlay.md | 48 | 10 | 38 |
| runtime-note.md | 14 | 0 | 14 |
| swarm-prompt.md | 1 | 1 | 0 |
| skills/swarm-engineering/swarm-engineering.md | 72 | 12 | 60 |
| skills/swarm-engineering/shared.md | 20 | 5 | 15 |
| skills/swarm-engineering/developer.md | 6 | 1 | 5 |
| skills/swarm-engineering/tester.md | 6 | 0 | 6 |
| skills/swarm-engineering/reviewer.md | 7 | 1 | 6 |
| skills/swarm-engineering/languages/python.md | 20 | 1 | 19 |
| skills/swarm-engineering/languages/java.md | 20 | 1 | 19 |
| skills/swarm-engineering/languages/go.md | 20 | 1 | 19 |
| skills/swarm-engineering/languages/typescript.md | 20 | 1 | 19 |
| skills/swarm-engineering/languages/rust.md | 20 | 1 | 19 |

## The caught sections and the check that caught them

| asset | section | caught by |
| --- | --- | --- |
| prompt-overlay.md | #### 2.2.2 Tool-Call Budgets | [policy self-check] prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded 10CFC6D78EF8365516B67A52B445F46D22654632A1B0887044D091657F1C7B80, now 2102F8450BA0EC33431DC7FCBC27B82A200F315598D314D7098A85E802815247); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | #### 2.2.3 The End Event Binds the Next Action | [policy self-check] prompt-overlay.md :: 2.2.3 The End Event Binds the Next Action  the record is out of date: the bundle section changed since it was recorded (recorded DA0A980902D67B393F331A406EBE3E6989B451AEA555EABFECCC1DAC79E29C0A, now B2BB8676F07A7403D8941D6324A68CA8BFE1731BC8F837D10A95E586491994A1); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | #### 2.2.4 Bounding the Read Phase of a Direct Task | [policy self-check] prompt-overlay.md :: 2.2.4 Bounding the Read Phase of a Direct Task  the record is out of date: the bundle section changed since it was recorded (recorded 5931DBB8BB8F87958064ADFE8C256856CF2BC186064E53B5B5848750384C5948, now 7A02D83AF2864E7C3BFEC1B4B468F1CCC23E7F69AB426BB0372552EA8A5BC67A); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | #### 2.2.5 Bounding the Verification Phase | [policy self-check] prompt-overlay.md :: 2.2.5 Bounding the Verification Phase  the record is out of date: the bundle section changed since it was recorded (recorded EBE84DD913BCA1AF9C838A987F3A71D622937B06E82DBA4DB75C43C256FD8F26, now EA8588597E4484C1D214460B70B6F8D2A0A17F3B1CBDA1CF43D1B28D3CB8867C); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | ## 11. Policy and Tool Boundaries | [policy self-check] prompt-overlay.md :: 11. Policy and Tool Boundaries  the record is out of date: the bundle section changed since it was recorded (recorded CD902B3B7B67692A9E244C7C73CBFCE5D33D62DDBCAD8C75DF84E5002B739C1C, now D06091EF9C02DE93F8289F7AC3586225B848CF18F882D1FAADDF77C861B2AFC9); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | ## 12. Swarm Orchestration | [policy self-check] prompt-overlay.md :: 12. Swarm Orchestration  the record is out of date: the bundle section changed since it was recorded (recorded 38203C6ADA9540976796BBBAA7B033F58B33470018BDCA2B35283D69B8F82CF0, now 55FC50094E181C4EDFF6C6DE40ABE8713B6C902D82EBCD0AF295C89DCE5BAD71); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | ### 12.4 Independent Verification | [policy self-check] prompt-overlay.md :: 12.4 Independent Verification  the record is out of date: the bundle section changed since it was recorded (recorded 12A3A49E5FE91233F14F2F4B2D37434DEBCB878788BF8F0F2ADB74E2FF5912EA, now 9CDB393789E7DCC0E6A35C06694CE3E3B4FF0542507759B9D00971BA10988AAE); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | ### 12.5 Assignment Brief | [policy self-check] prompt-overlay.md :: 12.5 Assignment Brief  the record is out of date: the bundle section changed since it was recorded (recorded D550FBD913E75A03C293C0082FB90A4896AD8A0FCE456993902B84D2AB60FBCD, now 7064466DF4F67C526EE8900A1DD5661F601D5594CCE28F52EE9239282CEF9009); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | ### 12.7 Parallelism, Waiting, and Recovery | [policy self-check] prompt-overlay.md :: 12.7 Parallelism, Waiting, and Recovery  the record is out of date: the bundle section changed since it was recorded (recorded D2AFA51248B03A5B16C05A4CBFE3B276D449553A743729EF4BC6EDB6AF13D4E1, now 04D034C05E6E3D059CD2E873D1A7CD6192495D94B545F06A9EC47BA85795EB2D); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| prompt-overlay.md | ### 12.8 Enforcing a Lane's Bound | [policy self-check] prompt-overlay.md :: 12.8 Enforcing a Lane's Bound  the record is out of date: the bundle section changed since it was recorded (recorded 1652D0E53A9093B0D461E0A7498B1E13E31B41ABAE8240092886962CAB8125A4, now 074D25DF3434AA931469B758FDFC51E32B2D62F463645AC79DD44F83C19C7C9B); [policy self-check] prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file |
| swarm-prompt.md | (preamble) | [policy self-check] swarm-prompt.md :: (preamble)  the record is out of date: the bundle section changed since it was recorded (recorded 8DF79154BD39E1734F7FA1342CF3DF0BCE2E18CCE4F42C58287E302147198586, now 4DF51E94A7F6F8726F64A8FBFF7AD27CEF905ED46CDAA0EB27EC98D6FD172BB6); [policy self-check] swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 1. Purpose | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 1. Purpose  the record is out of date: the bundle section changed since it was recorded (recorded D9C94B3E470F66B71901A792AB4D58CAB31B07A9C46E50D731837917798E5D0A, now A196758B96355EF7A8A09EB14991B0C0EC04651B8364B3AA2C455968913718F2); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | #### 2.3.3 The End Event Binds the Next Action | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 2.3.3 The End Event Binds the Next Action  the record is out of date: the bundle section changed since it was recorded (recorded 1DB041AD0AE316B94C070AF5BD93495DDF48A4E60B2EC70220603F2B3234C731, now 60B8402C3FC0C031E0BD5CF9C6E4338A8E9B58EA06F0AB8F1465CC1F5B97ECD2); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | #### 2.3.5 Bounding the Verification Phase | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 2.3.5 Bounding the Verification Phase  the record is out of date: the bundle section changed since it was recorded (recorded A21AD72E5964F0B36253A2406D6509766E2ADC0578B7982D15E9F18D789B28FD, now 1339B249FF230FDFE86BE35D60FC2E0635D8E88EA16AE68CFC3017C5B9005678); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ### 2.4 Phase Progression | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 2.4 Phase Progression  the record is out of date: the bundle section changed since it was recorded (recorded 6BBC57107E19D9D2051B68615418D57EC7496136C9C2D4ED273C741D961BDA4D, now D3BB32B9FDD44E833731BCA9075D4BAA9E0756C0A4A8FB237CF68B0AC30F6675); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 8. Assignment and Reporting Contract | [render-prompt.test.mjs] worker: the assignment contract body is in it; [gating.test.mjs] V3 the assignment contract carries its own body -> false (expected true); [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 8. Assignment and Reporting Contract  the record is out of date: the bundle section changed since it was recorded (recorded 2533B252E6364BBA0680FFC7FBD253B9F175866C2D8E38CEE7E1E3A6205D6A2F, now 802353ACBFFBF6B301CD9D5BDC37FE03B882A5B7318437224860FDD9635298FC); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 10. Skill Availability and Execution | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 10. Skill Availability and Execution  the record is out of date: the bundle section changed since it was recorded (recorded 76A15D0FE87944173A5B0AB9E3F96848A131141DAA637645F2FD024C4220C528, now 45685252560E8E6DCABDA8C57EEE5FE25AF53BE0829F9F9BA73302E34DAB2111); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 11. Coordinator Practice | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 11. Coordinator Practice  the record is out of date: the bundle section changed since it was recorded (recorded 91BB40FE93C4406AFCB226D1D5968823C6BE44DF8EFB5BD24F4E971A23253839, now E5D7BC8D824C6C94EC90EB2528C143606716A272D33430696FBE16F6DD053B99); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ### 11.1 Stopping a Lane That Overran Its Brief | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 11.1 Stopping a Lane That Overran Its Brief  the record is out of date: the bundle section changed since it was recorded (recorded 060336D884B6FCDB08B62EDD5F099D985AF6CAF57743A9412345206EDE97F934, now AFD4E092246C1F24C73842ED186A22AE1D0C01887B5CCB17FFACBCC76165BB91); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 12. Requirement Matching | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 12. Requirement Matching  the record is out of date: the bundle section changed since it was recorded (recorded FAF877D0CD06077CAA53DCF62C58275263EA6D16301F4620C358681F3888E963, now B9E2E59CAB42D203F7EA5DBA8C2815A2516404BC906E3E767219FDBC44E2D73A); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 13. Requirement Handover | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 13. Requirement Handover  the record is out of date: the bundle section changed since it was recorded (recorded C70287544642BD62AD27634B985D4165B27FA3C0230E0A7419AAC11C8BDC26C2, now 6890AC3C96953B598CC1F54E9A796EDAB58A5575EBFEDB701DFF690360B22D27); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ## 14. The Verification Paths This Host Offers | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 14. The Verification Paths This Host Offers  the record is out of date: the bundle section changed since it was recorded (recorded 7768556AC4F87FB25F9BC38EB78971BEBDF0132BC42353F8284370C70994C56B, now 0DE6F3F9FC461D4FD2B514FE6A20A95B90121B2D153315E86CD3DE109E57810D); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/swarm-engineering.md | ### 14.1 No End-of-Turn Trigger Exists on This Host | [policy self-check] skills/swarm-engineering/swarm-engineering.md :: 14.1 No End-of-Turn Trigger Exists on This Host  the record is out of date: the bundle section changed since it was recorded (recorded AC3D6FF5C127065A226B5465ED83C68B40EAEBFD53035F23371470F4912DD763, now D4B66516E2EDDC6C3CF48D71280F85E4D8F44333EDC578135DFFD24F852A48B4); [policy self-check] swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file |
| skills/swarm-engineering/shared.md | ## 1. How to use this file | [method.test.mjs] craft: shared section 1 says which file owns the process and which the craft |
| skills/swarm-engineering/shared.md | ### 2.1 Make the check falsifiable | [method.test.mjs] craft: shared check 2.1 carries the three labels |
| skills/swarm-engineering/shared.md | ### 2.2 Re-derive every number a second way | [method.test.mjs] craft: shared check 2.2 carries the three labels |
| skills/swarm-engineering/shared.md | ### 2.3 Validate where the artifact runs | [method.test.mjs] craft: shared check 2.3 carries the three labels |
| skills/swarm-engineering/shared.md | ## 5. What this directory does not cover | [method.test.mjs] craft: shared section 5 says what this directory does not cover |
| skills/swarm-engineering/developer.md | ## 1. How to use this file | [method.test.mjs] craft: developer.md section 1 says what the file owns |
| skills/swarm-engineering/reviewer.md | ## 1. How to use this file | [method.test.mjs] craft: reviewer.md section 1 says what the file owns |
| skills/swarm-engineering/languages/python.md | ## 0. How to use this file | [method.test.mjs] craft: section 0 of the python file says which file owns the idioms; [method.test.mjs] craft: every language file's section 0 names the piece, the example and the closing sentence -> python.md section 0 does not say which file owns the idioms |
| skills/swarm-engineering/languages/java.md | ## 0. How to use this file | [method.test.mjs] craft: every language file's section 0 names the piece, the example and the closing sentence -> java.md section 0 does not say which file owns the idioms |
| skills/swarm-engineering/languages/go.md | ## 0. How to use this file | [method.test.mjs] craft: every language file's section 0 names the piece, the example and the closing sentence -> go.md section 0 does not say which file owns the idioms |
| skills/swarm-engineering/languages/typescript.md | ## 0. How to use this file | [method.test.mjs] craft: every language file's section 0 names the piece, the example and the closing sentence -> typescript.md section 0 does not say which file owns the idioms |
| skills/swarm-engineering/languages/rust.md | ## 0. How to use this file | [method.test.mjs] craft: every language file's section 0 names the piece, the example and the closing sentence -> rust.md section 0 does not say which file owns the idioms |

## Which suites held the prompt

- policy self-check: 46 catches
- method.test.mjs: 13 catches
- render-prompt.test.mjs: 1 catches
- gating.test.mjs: 1 catches

## The unheld sections (a defect here passes the suite)

### prompt-overlay.md (38)

- ## 1. Mission and Ownership  (mutated word: Advance)
- ## 2. Goal-Directed Execution Principle  (mutated word: Reasoning)
- ### 2.1 Objective Alignment  (mutated word: investigation)
- ### 2.2 Evidence Sufficiency  (mutated word: Gather)
- #### 2.2.1 Evidence Thresholds  (mutated word: investigation)
- ### 2.3 Progressive Execution  (mutated word: evidence)
- ### 2.4 Cost-Aware Context Gathering  (mutated word: Additional)
- ### 2.5 Goal-Oriented Completion  (mutated word: Evaluate)
- ## 3. Understand the Objective  (mutated word: acting)
- ## 4. Evidence-Driven Investigation  (mutated word: Investigation)
- ### 4.1 Define the Investigation Question  (mutated word: substantial)
- ### 4.2 Use Relevant Evidence  (mutated word: Prefer)
- ### 4.3 Investigation Exit Criteria  (mutated word: investigation)
- ### 4.4 Investigation Report  (mutated word: substantial)
- ## 5. Engineering Phase Progression  (mutated word: Default)
- ## 6. Planning and Delegation  (mutated word: Choose)
- ## 7. Engineering Integrity  (mutated word: Preserve)
- ### 7.0 Code Health and Change Risk Policy  (mutated word: Code)
- #### 7.1 Two Distinct Assessments  (mutated word: Keep)
- #### 7.2 Assessment Scope  (mutated word: Assess)
- #### 7.3 Baseline and Evidence  (mutated word: significant)
- #### 7.4 Change Risk Assessment  (mutated word: Evaluate)
- #### 7.5 Strategy Adaptation  (mutated word: Code)
- #### 7.6 Post-Change Comparison  (mutated word: significant)
- #### 7.7 Acceptance Principle  (mutated word: Code)
- ## 8. Verification and Review Discipline  (mutated word: Verification)
- ### 8.1 Verification  (mutated word: Determine)
- ### 8.2 Finding Classification  (mutated word: Blocking)
- ### 8.3 Review Completion  (mutated word: review)
- ### 8.4 Verification Completion  (mutated word: Verification)
- ## 9. Evidence-Driven Recovery  (mutated word: execution)
- ## 10. Completion and Communication  (mutated word: task)
- ### 12.1 Mission and Ownership  (mutated word: primary)
- ### 12.2 When to Delegate  (mutated word: Delegate)
- ### 12.3 Roles  (mutated word: Roles)
- ### 12.6 Investigation Management  (mutated word: delegated)
- ### 12.9 Integration and Final Acceptance  (mutated word: accepting)
- ### 12.10 Completion Criteria  (mutated word: Swarm)

### runtime-note.md (14)

- (preamble)  (mutated word: file)
- # Runtime note — this host is DeepSeek Harness, not Jcode  (mutated word: file)
- ## Host identity  (mutated word: host)
- ## The host's model-facing tools  (mutated word: swarm)
- ## Surface map: Jcode to DeepSeek Harness  (mutated word: table)
- ## Requirement handover on this host  (mutated word: rule)
- ## Where the work is written down on this host  (mutated word: artefact)
- ## Independent verification on this host  (mutated word: host)
- ## The craft guidance on this host  (mutated word: bundle)
- ## Live capabilities of this session  (mutated word: block)
- ## The Coordinator on this host  (mutated word: session)
- ## The worker lane on this host  (mutated word: delegated)
- ## The skill on this host  (mutated word: Skill)
- ## The names in the skill that are runtime names  (mutated word: skill)

### skills/swarm-engineering/swarm-engineering.md (60)

- ## 2. Common Engineering Principles  (mutated word: roles)
- ### 2.1 Work Within the Assignment  (mutated word: silently)
- ### 2.2 Evidence Before Conclusions  (mutated word: Base)
- ### 2.3 Bounded Investigation  (mutated word: substantial)
- #### 2.3.1 Evidence Thresholds  (mutated word: Sufficiency)
- #### 2.3.2 Tool-Call Budgets  (mutated word: assignment)
- #### 2.3.4 No Third Read of the Same Path  (mutated word: second)
- ### 2.5 Honest Validation  (mutated word: Report)
- ### 2.6 Preserve Existing Work  (mutated word: Respect)
- ### 2.7 Code Health and Change Risk Assessment  (mutated word: These)
- #### 2.7.1 Keep the Assessments Separate  (mutated word: Code)
- #### 2.7.2 Scope the Assessment  (mutated word: Assess)
- #### 2.7.3 Collect Evidence  (mutated word: Prefer)
- #### 2.7.4 Assess Change Risk  (mutated word: Consider)
- #### 2.7.5 Adapt the Work  (mutated word: assessment)
- #### 2.7.6 Compare Before and After  (mutated word: significant)
- #### 2.7.7 Role Responsibilities  (mutated word: Coordinator)
- ### 3.1 Mission  (mutated word: Implement)
- #### Step 1: Understand  (mutated word: Identify)
- #### Step 2: Investigate  (mutated word: Inspect)
- #### Step 3: Design  (mutated word: Choose)
- #### Step 4: Implement  (mutated word: focused)
- #### Step 5: Validate  (mutated word: targeted)
- #### Step 6: Report  (mutated word: Provide)
- ### 3.3 Developer Investigation Exit Criteria  (mutated word: Stop)
- ### 3.4 Developer Boundaries  (mutated word: Developer)
- ### 3.5 Developer Deliverable  (mutated word: Report)
- ### 4.1 Mission  (mutated word: Establish)
- ### 4.2 Default Boundary  (mutated word: Tester)
- #### Step 1: Understand Requirements  (mutated word: Translate)
- #### Step 2: Investigate Test Context  (mutated word: Inspect)
- #### Step 3: Design Tests  (mutated word: Choose)
- #### Step 4: Execute Tests  (mutated word: tests)
- #### Step 5: Diagnose Failures  (mutated word: failure)
- #### Step 6: Report  (mutated word: Summarize)
- ### 4.4 Tester Investigation Exit Criteria  (mutated word: Stop)
- ### 4.5 Tester Verification Exit Criteria  (mutated word: Verification)
- ### 4.6 Tester Boundaries  (mutated word: Tester)
- ### 4.7 Tester Deliverable  (mutated word: Report)
- ### 5.1 Mission  (mutated word: Independently)
- ### 5.2 Default Boundary  (mutated word: Reviewer)
- ### 5.3 Review Scope  (mutated word: Review)
- #### Step 1: Understand the Change  (mutated word: Establish)
- #### Step 2: Inspect the Actual Diff  (mutated word: Review)
- #### Step 3: Investigate Potential Defects  (mutated word: Investigate)
- #### Step 4: Classify Findings  (mutated word: these)
- #### Step 5: Report Actionable Findings  (mutated word: material)
- #### Step 6: Complete the Review  (mutated word: Summarize)
- ### 5.5 Reviewer Investigation Exit Criteria  (mutated word: Stop)
- ### 5.6 Review Completion Criteria  (mutated word: review)
- ### 5.7 Avoid Review Loops  (mutated word: repeat)
- ### 5.8 Reviewer Boundaries  (mutated word: Reviewer)
- ### 5.9 Reviewer Deliverable  (mutated word: Report)
- ## 6. Role Handoffs  (mutated word: Role)
- ### 6.1 Developer → Tester  (mutated word: Provide)
- ### 6.2 Developer → Reviewer  (mutated word: Provide)
- ### 6.3 Tester or Reviewer → Developer  (mutated word: material)
- ### 6.4 Remediation → Verification  (mutated word: remediation)
- ## 7. Role Composition  (mutated word: Roles)
- ## 9. Definition of Success  (mutated word: Engineering)

### skills/swarm-engineering/shared.md (15)

- ## 2. The three checks that hold in every language  (mutated word: These)
- ## 3. The pieces that hold in every language  (mutated word: piece)
- ### 3.1 Boundaries and modules  (mutated word: module)
- ### 3.2 Types and contracts  (mutated word: Model)
- ### 3.3 Errors, exit codes and streams  (mutated word: error)
- ### 3.4 Dependencies and the standard library  (mutated word: standard)
- ### 3.5 State, data and its shape  (mutated word: Keep)
- ### 3.6 Time, concurrency and ordering  (mutated word: Read)
- ### 3.7 Input, output and the outside world  (mutated word: Everything)
- ### 3.8 Performance, and how you know  (mutated word: Measure)
- ### 3.9 Tests and test design  (mutated word: behaviour)
- ### 3.10 Security and secrets  (mutated word: Secrets)
- ### 3.11 Diagnostics and logging  (mutated word: boundary)
- ### 3.12 Naming, comments and documentation  (mutated word: Names)
- ## 4. The same piece in another stack  (mutated word: craft)

### skills/swarm-engineering/developer.md (5)

- ## 2. Name the target before the edit  (mutated word: Name)
- ## 3. Shape the change  (mutated word: bullets)
- ## 4. Make the code say what it means  (mutated word: contract)
- ## 5. Prove it as you go  (mutated word: Write)
- ## 6. The language pieces  (mutated word: language)

### skills/swarm-engineering/tester.md (6)

- ## 1. How to use this file  (mutated word: skill)
- ## 2. Choose the oracle  (mutated word: oracle)
- ## 3. Make the check discriminate  (mutated word: check)
- ## 4. Cover the boundary, not the middle  (mutated word: cases)
- ## 5. Prove the check can fail  (mutated word: write)
- ## 6. Report honestly  (mutated word: Report)

### skills/swarm-engineering/reviewer.md (6)

- ## 2. Read the change as a claim  (mutated word: change)
- ## 3. Re-derive the evidence yourself  (mutated word: report)
- ## 4. The review smells  (mutated word: reviewer)
- ## 5. Hunt the check that cannot fail  (mutated word: most)
- ## 6. Name what you did not check  (mutated word: boundary)
- ## 7. The severity vocabulary  (mutated word: Severity)

### skills/swarm-engineering/languages/python.md (19)

- ## 1. The surface: layout, packaging, the version floor  (mutated word: layout)
- ## 2. Typing  (mutated word: Annotate)
- ## 3. Data modelling  (mutated word: dataclass)
- ## 4. Collections and the standard library  (mutated word: Counter)
- ## 5. Iteration and laziness  (mutated word: comprehension)
- ## 6. Errors  (mutated word: Catch)
- ## 7. Resources  (mutated word: resource)
- ## 8. Files and paths  (mutated word: Path)
- ## 9. The shell and the outside world  (mutated word: subprocess)
- ## 10. Time and clocks  (mutated word: datetime)
- ## 11. Concurrency  (mutated word: threading)
- ## 12. Testing  (mutated word: unittest)
- ## 13. The command line  (mutated word: argparse)
- ## 14. Performance  (mutated word: cProfile)
- ## 15. Style, naming and docstrings  (mutated word: snake)
- ## 16. Dependencies and environments  (mutated word: Declare)
- ## 17. Logging and diagnostics  (mutated word: logging)
- ## 18. Security  (mutated word: secrets)
- ## 19. The common traps  (mutated word: checklist)

### skills/swarm-engineering/languages/java.md (19)

- ## 1. The surface: layout, packaging, the version floor  (mutated word: main)
- ## 2. Typing  (mutated word: List)
- ## 3. Data modelling  (mutated word: record)
- ## 4. Collections and the standard library  (mutated word: Arrays)
- ## 5. Iteration and laziness  (mutated word: stream)
- ## 6. Errors  (mutated word: Checked)
- ## 7. Resources  (mutated word: resources)
- ## 8. Files and paths  (mutated word: Path)
- ## 9. The shell and the outside world  (mutated word: ProcessBuilder)
- ## 10. Time and clocks  (mutated word: Instant)
- ## 11. Concurrency  (mutated word: synchronized)
- ## 12. Testing  (mutated word: JUnit)
- ## 13. The command line  (mutated word: parser)
- ## 14. Performance  (mutated word: Measure)
- ## 15. Style, naming and documentation comments  (mutated word: camelCase)
- ## 16. Dependencies and environments  (mutated word: Declare)
- ## 17. Logging and diagnostics  (mutated word: logging)
- ## 18. Security  (mutated word: Secrets)
- ## 19. The common traps  (mutated word: checklist)

### skills/swarm-engineering/languages/go.md (19)

- ## 1. The surface: layout, packaging, the version floor  (mutated word: module)
- ## 2. Typing  (mutated word: value)
- ## 3. Data modelling  (mutated word: struct)
- ## 4. Collections and the standard library  (mutated word: slices)
- ## 5. Iteration and the loop variable  (mutated word: lazy)
- ## 6. Errors  (mutated word: error)
- ## 7. Resources  (mutated word: defer)
- ## 8. Files and paths  (mutated word: ReadFile)
- ## 9. The shell and the outside world  (mutated word: exec)
- ## 10. Time and clocks  (mutated word: time)
- ## 11. Concurrency  (mutated word: goroutine)
- ## 12. Testing  (mutated word: testing)
- ## 13. The command line  (mutated word: flag)
- ## 14. Performance  (mutated word: Measure)
- ## 15. Style, naming and docstrings  (mutated word: CamelCase)
- ## 16. Dependencies and environments  (mutated word: standard)
- ## 17. Logging and diagnostics  (mutated word: slog)
- ## 18. Security  (mutated word: crypto)
- ## 19. The common traps  (mutated word: checklist)

### skills/swarm-engineering/languages/typescript.md (19)

- ## 1. The surface: layout, packaging, the version floor  (mutated word: tsconfig)
- ## 2. Typing and the compiler options  (mutated word: unknown)
- ## 3. Data modelling  (mutated word: Model)
- ## 4. Collections and the standard library  (mutated word: keyed)
- ## 5. Iteration and laziness  (mutated word: arrays)
- ## 6. Errors  (mutated word: throw)
- ## 7. Resources  (mutated word: await)
- ## 8. Files and paths  (mutated word: node)
- ## 9. The shell and the outside world  (mutated word: execFile)
- ## 10. Time and clocks  (mutated word: Date)
- ## 11. Concurrency  (mutated word: Promise)
- ## 12. Testing  (mutated word: node)
- ## 13. The command line  (mutated word: parseArgs)
- ## 14. Performance  (mutated word: Measure)
- ## 15. Style, naming and docstrings  (mutated word: camelCase)
- ## 16. Dependencies and environments  (mutated word: dependencies)
- ## 17. Logging and diagnostics  (mutated word: library)
- ## 18. Security  (mutated word: Secrets)
- ## 19. The common traps  (mutated word: checklist)

### skills/swarm-engineering/languages/rust.md (19)

- ## 1. The surface: layout, packaging, the version floor  (mutated word: cargo)
- ## 2. Typing  (mutated word: Absence)
- ## 3. Data modelling  (mutated word: enum)
- ## 4. Collections and the standard library  (mutated word: HashMap)
- ## 5. Iteration and laziness  (mutated word: Iterator)
- ## 6. Errors and the Result type  (mutated word: library)
- ## 7. Resources  (mutated word: Drop)
- ## 8. Files and paths  (mutated word: Path)
- ## 9. The shell and the outside world  (mutated word: Command)
- ## 10. Time and clocks  (mutated word: Instant)
- ## 11. Concurrency  (mutated word: Send)
- ## 12. Testing  (mutated word: cargo)
- ## 13. The command line  (mutated word: clap)
- ## 14. Performance  (mutated word: cargo)
- ## 15. Style, naming and docstrings  (mutated word: snake)
- ## 16. Dependencies and environments  (mutated word: Cargo)
- ## 17. Logging and diagnostics  (mutated word: tracing)
- ## 18. Security  (mutated word: unsafe)
- ## 19. The common traps  (mutated word: checklist)

## The checks that held it

- 12× swarm-engineering skill  (80 sections, 13 adapted, 0 in sync)  1 problem(s) in this file
- 10× prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file
- 1× prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded 10CFC6D78EF8365516B67A52B445F46D22654632A1B0887044D091657F1C7B80, now 2102F8450BA0EC33431DC7FCBC27B82A200F315598D314D7098A85E802815247)
- 1× prompt-overlay.md :: 2.2.3 The End Event Binds the Next Action  the record is out of date: the bundle section changed since it was recorded (recorded DA0A980902D67B393F331A406EBE3E6989B451AEA555EABFECCC1DAC79E29C0A, now B2BB8676F07A7403D8941D6324A68CA8BFE1731BC8F837D10A95E586491994A1)
- 1× prompt-overlay.md :: 2.2.4 Bounding the Read Phase of a Direct Task  the record is out of date: the bundle section changed since it was recorded (recorded 5931DBB8BB8F87958064ADFE8C256856CF2BC186064E53B5B5848750384C5948, now 7A02D83AF2864E7C3BFEC1B4B468F1CCC23E7F69AB426BB0372552EA8A5BC67A)
- 1× prompt-overlay.md :: 2.2.5 Bounding the Verification Phase  the record is out of date: the bundle section changed since it was recorded (recorded EBE84DD913BCA1AF9C838A987F3A71D622937B06E82DBA4DB75C43C256FD8F26, now EA8588597E4484C1D214460B70B6F8D2A0A17F3B1CBDA1CF43D1B28D3CB8867C)
- 1× prompt-overlay.md :: 11. Policy and Tool Boundaries  the record is out of date: the bundle section changed since it was recorded (recorded CD902B3B7B67692A9E244C7C73CBFCE5D33D62DDBCAD8C75DF84E5002B739C1C, now D06091EF9C02DE93F8289F7AC3586225B848CF18F882D1FAADDF77C861B2AFC9)
- 1× prompt-overlay.md :: 12. Swarm Orchestration  the record is out of date: the bundle section changed since it was recorded (recorded 38203C6ADA9540976796BBBAA7B033F58B33470018BDCA2B35283D69B8F82CF0, now 55FC50094E181C4EDFF6C6DE40ABE8713B6C902D82EBCD0AF295C89DCE5BAD71)
- 1× prompt-overlay.md :: 12.4 Independent Verification  the record is out of date: the bundle section changed since it was recorded (recorded 12A3A49E5FE91233F14F2F4B2D37434DEBCB878788BF8F0F2ADB74E2FF5912EA, now 9CDB393789E7DCC0E6A35C06694CE3E3B4FF0542507759B9D00971BA10988AAE)
- 1× prompt-overlay.md :: 12.5 Assignment Brief  the record is out of date: the bundle section changed since it was recorded (recorded D550FBD913E75A03C293C0082FB90A4896AD8A0FCE456993902B84D2AB60FBCD, now 7064466DF4F67C526EE8900A1DD5661F601D5594CCE28F52EE9239282CEF9009)
- 1× prompt-overlay.md :: 12.7 Parallelism, Waiting, and Recovery  the record is out of date: the bundle section changed since it was recorded (recorded D2AFA51248B03A5B16C05A4CBFE3B276D449553A743729EF4BC6EDB6AF13D4E1, now 04D034C05E6E3D059CD2E873D1A7CD6192495D94B545F06A9EC47BA85795EB2D)
- 1× prompt-overlay.md :: 12.8 Enforcing a Lane's Bound  the record is out of date: the bundle section changed since it was recorded (recorded 1652D0E53A9093B0D461E0A7498B1E13E31B41ABAE8240092886962CAB8125A4, now 074D25DF3434AA931469B758FDFC51E32B2D62F463645AC79DD44F83C19C7C9B)
- 1× swarm-prompt.md :: (preamble)  the record is out of date: the bundle section changed since it was recorded (recorded 8DF79154BD39E1734F7FA1342CF3DF0BCE2E18CCE4F42C58287E302147198586, now 4DF51E94A7F6F8726F64A8FBFF7AD27CEF905ED46CDAA0EB27EC98D6FD172BB6)
- 1× swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)  1 problem(s) in this file
- 1× skills/swarm-engineering/swarm-engineering.md :: 1. Purpose  the record is out of date: the bundle section changed since it was recorded (recorded D9C94B3E470F66B71901A792AB4D58CAB31B07A9C46E50D731837917798E5D0A, now A196758B96355EF7A8A09EB14991B0C0EC04651B8364B3AA2C455968913718F2)
- 1× skills/swarm-engineering/swarm-engineering.md :: 2.3.3 The End Event Binds the Next Action  the record is out of date: the bundle section changed since it was recorded (recorded 1DB041AD0AE316B94C070AF5BD93495DDF48A4E60B2EC70220603F2B3234C731, now 60B8402C3FC0C031E0BD5CF9C6E4338A8E9B58EA06F0AB8F1465CC1F5B97ECD2)
- 1× skills/swarm-engineering/swarm-engineering.md :: 2.3.5 Bounding the Verification Phase  the record is out of date: the bundle section changed since it was recorded (recorded A21AD72E5964F0B36253A2406D6509766E2ADC0578B7982D15E9F18D789B28FD, now 1339B249FF230FDFE86BE35D60FC2E0635D8E88EA16AE68CFC3017C5B9005678)
- 1× skills/swarm-engineering/swarm-engineering.md :: 2.4 Phase Progression  the record is out of date: the bundle section changed since it was recorded (recorded 6BBC57107E19D9D2051B68615418D57EC7496136C9C2D4ED273C741D961BDA4D, now D3BB32B9FDD44E833731BCA9075D4BAA9E0756C0A4A8FB237CF68B0AC30F6675)
- 1× worker: the assignment contract body is in it
- 1× V3 the assignment contract carries its own body -> false (expected true)
- 1× skills/swarm-engineering/swarm-engineering.md :: 8. Assignment and Reporting Contract  the record is out of date: the bundle section changed since it was recorded (recorded 2533B252E6364BBA0680FFC7FBD253B9F175866C2D8E38CEE7E1E3A6205D6A2F, now 802353ACBFFBF6B301CD9D5BDC37FE03B882A5B7318437224860FDD9635298FC)
- 1× skills/swarm-engineering/swarm-engineering.md :: 10. Skill Availability and Execution  the record is out of date: the bundle section changed since it was recorded (recorded 76A15D0FE87944173A5B0AB9E3F96848A131141DAA637645F2FD024C4220C528, now 45685252560E8E6DCABDA8C57EEE5FE25AF53BE0829F9F9BA73302E34DAB2111)
- 1× skills/swarm-engineering/swarm-engineering.md :: 11. Coordinator Practice  the record is out of date: the bundle section changed since it was recorded (recorded 91BB40FE93C4406AFCB226D1D5968823C6BE44DF8EFB5BD24F4E971A23253839, now E5D7BC8D824C6C94EC90EB2528C143606716A272D33430696FBE16F6DD053B99)
- 1× skills/swarm-engineering/swarm-engineering.md :: 11.1 Stopping a Lane That Overran Its Brief  the record is out of date: the bundle section changed since it was recorded (recorded 060336D884B6FCDB08B62EDD5F099D985AF6CAF57743A9412345206EDE97F934, now AFD4E092246C1F24C73842ED186A22AE1D0C01887B5CCB17FFACBCC76165BB91)
- 1× skills/swarm-engineering/swarm-engineering.md :: 12. Requirement Matching  the record is out of date: the bundle section changed since it was recorded (recorded FAF877D0CD06077CAA53DCF62C58275263EA6D16301F4620C358681F3888E963, now B9E2E59CAB42D203F7EA5DBA8C2815A2516404BC906E3E767219FDBC44E2D73A)
- 1× skills/swarm-engineering/swarm-engineering.md :: 13. Requirement Handover  the record is out of date: the bundle section changed since it was recorded (recorded C70287544642BD62AD27634B985D4165B27FA3C0230E0A7419AAC11C8BDC26C2, now 6890AC3C96953B598CC1F54E9A796EDAB58A5575EBFEDB701DFF690360B22D27)
- 1× skills/swarm-engineering/swarm-engineering.md :: 14. The Verification Paths This Host Offers  the record is out of date: the bundle section changed since it was recorded (recorded 7768556AC4F87FB25F9BC38EB78971BEBDF0132BC42353F8284370C70994C56B, now 0DE6F3F9FC461D4FD2B514FE6A20A95B90121B2D153315E86CD3DE109E57810D)
- 1× skills/swarm-engineering/swarm-engineering.md :: 14.1 No End-of-Turn Trigger Exists on This Host  the record is out of date: the bundle section changed since it was recorded (recorded AC3D6FF5C127065A226B5465ED83C68B40EAEBFD53035F23371470F4912DD763, now D4B66516E2EDDC6C3CF48D71280F85E4D8F44333EDC578135DFFD24F852A48B4)
- 1× craft: shared section 1 says which file owns the process and which the craft
- 1× craft: shared check 2.1 carries the three labels
- 1× craft: shared check 2.2 carries the three labels
- 1× craft: shared check 2.3 carries the three labels
- 1× craft: shared section 5 says what this directory does not cover
- 1× craft: developer.md section 1 says what the file owns
- 1× craft: reviewer.md section 1 says what the file owns
- 1× craft: section 0 of the python file says which file owns the idioms
- 1× craft: every language file's section 0 names the piece, the example and the closing sentence -> python.md section 0 does not say which file owns the idioms
- 1× craft: every language file's section 0 names the piece, the example and the closing sentence -> java.md section 0 does not say which file owns the idioms
- 1× craft: every language file's section 0 names the piece, the example and the closing sentence -> go.md section 0 does not say which file owns the idioms
- 1× craft: every language file's section 0 names the piece, the example and the closing sentence -> typescript.md section 0 does not say which file owns the idioms
- 1× craft: every language file's section 0 names the piece, the example and the closing sentence -> rust.md section 0 does not say which file owns the idioms

## The second tier: the guard in Check mode (a developer tool, not part of the suite)

The suite runs the guard in **Self** mode, which holds only the 24 recorded sections by their
hash. Run by hand with the canonical present, **Check** mode holds much more:

| tier | what it holds | evidence |
| --- | --- | --- |
| the three policy files | 131 sections — prompt-overlay.md 50 (10 adapted + 40 in sync), swarm-prompt.md 1, the skill core 80 (13 adapted + 67 in sync) | a mutation in prompt-overlay.md §1 → Check exits 1, "FAIL prompt-overlay.md  (50 sections, 10 adapted, 39 in sync)  1 problem(s) in this file", "RESULT: NOT CLEAN" |
| the nine craft files | each file as a whole, through the repair rules R-I/R-J/L-01/L-02 | a mutation in skills/swarm-engineering/languages/python.md §0 → Check exits 1 |
| runtime-note.md | nothing — it is bundle-only prose with no canonical counterpart | a mutation in its "## Surface map" section → Check exits 0, "RESULT: CLEAN" |

The record's own sections: 24 rows, 23 of them mutated by the plan, and **all 23 held** by the
hash. The 24th row is the skill core's preamble, which carries no body line before its first
heading, so the plan did not mutate it.

## What the numbers mean

- **12.8 %** is the share of prompt sections where a changed sentence is *noticed by the shipped
  suite*. The other 239 sections can be changed without any check complaining.
- The mutation is a blunt instrument: it replaces the first content word of a section's first
  body line. It measures "would any check notice?", not how strong the assertion is.
- The policy text is what the canonical owns, and it is held twice (the record's hash in Self,
  the canonical comparison in Check). The craft guidance is the bundle's own prose, and almost
  nothing holds it.
