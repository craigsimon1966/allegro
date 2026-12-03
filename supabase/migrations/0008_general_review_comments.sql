-- General review comments (Craig, 4 Dec 2026): feedback not tied to one item, from the
-- "General comments" button on the review queue. Stored as 'comment' actions against
-- item_kind 'general', item_id 'general', so they reuse review_item, the history and the tally.
alter table public.content_reviews
  drop constraint if exists content_reviews_item_kind_check;
alter table public.content_reviews
  add constraint content_reviews_item_kind_check
  check (item_kind in ('unit','misconception','diagnostic','topic','general'));
