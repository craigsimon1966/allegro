-- Longer review comments (4 Dec 2026). Denise's dictated comments ran past the 4,000 character
-- limit from 0005, so saves failed with "We couldn't save that". Spoken comments get long
-- quickly, so allow 20,000 (src/lib/contentReview.ts MAX_COMMENT matches this).
alter table public.content_review_events
  drop constraint if exists content_review_events_comment_check;
alter table public.content_review_events
  add constraint content_review_events_comment_check
  check (char_length(comment) <= 20000);
