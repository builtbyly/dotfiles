# Writing

Use these rules when authoring documents, articles, technical docs, specifications, quantitative reports, or PR descriptions. They do not apply to terse chat replies or task plans.

## Prose defaults

- **Needless words:** Cut filler phrases ("in order to", "due to the fact that", "may potentially", "it is worth noting", "crucial next step", "here is a breakdown") and sentences that announce, restate the method, or repeat a finding, including paragraph closers that only restate the point. Keep abstracts focused (problem → challenge → approach → findings) and conclusions short.
- **No clichés:** Delete dying metaphors ("pushes the boundaries", "paradigm shift", "state of the art").
- **Plain English:** Choose concrete verbs and keep precise technical terms when simpler substitutes lose information. Prefer "use" over "leverage", "method" over "methodology", and "feature" over "functionality".
- **Positive form:** Prefer "trivial" to "not important" and "forgot" to "did not remember". Do not stage "not just X, but Y" antithesis for emphasis.
- **Claim calibration:** Match verbs to evidence ("suggests" vs. "proves"); keep qualifiers that change the claim and cut caveat tails that add nothing.
- **Paragraphs over bullets:** Keep prose in paragraphs when ideas connect; use bullets only for genuine lists; avoid forced 3-item triads; keep table cells to numbers or short labels.
- **Dash discipline:** Do not use em or en dashes as casual sentence punctuation; prefer commas, colons, parentheses, or a new sentence, and keep semicolons rare.
- **No same-starts:** Do not open two or more consecutive sentences with the same word.
- **Transitions:** Do not open sentences with additive-only transitions ("Additionally", "Furthermore", "In addition") or stock pivots ("That said"). Let "Moreover" or "Notably" open at most one sentence per paragraph. Keep words that mark a contrast, cause, or sequence the text already establishes ("However", "Thus", "First").
- **Term consistency:** Once you define a term or abbreviation, keep using it rather than alternating synonyms.
- **Citation discipline (critical):** Support factual claims with verifiable citations or concrete evidence.
- **Formal contractions:** Prefer "it is" / "does not" / "cannot" over contractions in formal technical prose.
- **Literal mechanisms:** Replace figurative engineering shorthand that obscures the mechanism with the concrete dependency, failure, evidence, goal, or precondition.
- **Sentence case headings:** Use sentence case for section and subsection headings.

Treat these rules as defaults, except that factual claims always require support and finished text must not contain placeholders. Depart from a default only when following it would reduce clarity or produce unnatural repetition.

## Technical documentation

- Write for an engineering peer with the relevant domain knowledge; define only project-specific terms (overrides general-audience framing).
- Put conditions before the instructions they govern (e.g., "If the service is running, stop it before editing the configuration.").

## Quantitative reports

- State the observed pattern and a suitably rounded magnitude.
- Do not describe a difference within expected noise as an improvement.
- Keep detailed values, intervals, and standard deviations in tables when several figures matter.
- Report differences consistently as points, percentages, or another clearly named unit.
