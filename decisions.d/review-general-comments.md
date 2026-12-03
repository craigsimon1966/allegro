## 4 Dec 2026: general review comments and the microphone auto-stop

- **General comments are stored as ordinary comments** against item kind `general`, id `general` (migration 0008 allows the kind on content_reviews). They reuse review_item, the history, drafts and the tally, with no new table. The page is /review/general.
- **The microphone stops after 30 seconds without hearing words**, and when the tab is hidden or the page is left. 30 seconds allows for a pause to think without leaving the mic on for long. While listening it flashes red (solid red with reduced motion).
