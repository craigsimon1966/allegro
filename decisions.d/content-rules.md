## 10 Dec 2026: Content rules from Denise's review

- **Content rules are checked with a shrinking known-issues list.** Existing content breaks some of the new rules, so the unit test compares against `tests/unit/contentRules.known.json` rather than requiring zero issues. New issues fail the test, and fixed ones must be taken off the list, so it only ever shrinks.
- **Units of measure are not notation issues.** m² and cm² are written as textbooks write them, so the R8 check skips them, and "count in 5s" is not a pronumeral.
- **Lesson builder misconceptions.** The reviewed misconceptions for the topic are now in the lesson builder's reference material, so its hinge question can use real errors (rule R10).
