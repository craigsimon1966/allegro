## 4 Dec 2026: three review outcomes and a comment tally

Craig asked for three outcomes on the review screen in place of Approve and Flag, and a tally of comments at the top of the queue. Simplest options chosen:

- **Stored as the existing statuses plus a flag.** "Approved - no changes" and "Approved - minor change/s" are both status `approved`; a new `minor_changes` column on content_reviews (migration 0006) tells them apart. "Not approved - major change/s" is the old `flagged`. The migration is additive, so the live site kept working before this deploy, and an item approved with minor changes still drops its Draft label for teachers.
- **Minor and major both need a comment**, as Flag did. "No changes" can still carry an optional comment.
- **The tally counts every action that carries a comment** (approvals, not approved, edits and plain comments), per type and in total, and each item in the list shows its own count.
