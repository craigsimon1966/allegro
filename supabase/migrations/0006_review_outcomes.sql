-- Review outcomes (Craig, 4 Dec 2026). The reviewer now picks one of three:
--   Approved - no changes             action 'approve'        status approved, minor_changes false
--   Approved - minor change/s         action 'approve_minor'  status approved, minor_changes true (comment needed)
--   Not approved - major change/s     action 'flag'           status flagged (comment needed, as before)
-- Additive only: existing rows keep their status (approved rows read as "no changes") and the
-- old actions still work, so the site running before this deploy is unaffected.

alter table public.content_reviews
  add column if not exists minor_changes boolean not null default false;

alter table public.content_review_events
  drop constraint if exists content_review_events_action_check;
alter table public.content_review_events
  add constraint content_review_events_action_check
  check (action in ('approved','approved_minor','flagged','edited','commented','reopened'));

create or replace function public.review_item(
  p_kind text,
  p_id text,
  p_action text,
  p_version int,
  p_comment text default null,
  p_edits jsonb default null,
  p_hash text default null
)
returns public.content_reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  cur public.content_reviews;
  who text := public.reviewer_name();
  note text := nullif(btrim(coalesce(p_comment, '')), '');
  prev jsonb;
begin
  if not public.is_reviewer() then
    raise exception 'not_reviewer' using errcode = '42501';
  end if;
  if p_action not in ('approve','approve_minor','flag','edit','comment','reopen') then
    raise exception 'bad_action';
  end if;

  insert into public.content_reviews (item_kind, item_id) values (p_kind, p_id)
    on conflict do nothing;
  select * into cur from public.content_reviews
    where item_kind = p_kind and item_id = p_id for update;
  if cur.version <> p_version then
    raise exception 'stale';
  end if;

  if p_action in ('approve', 'approve_minor') then
    if p_hash is null then raise exception 'hash_required'; end if;
    if p_action = 'approve_minor' and note is null then raise exception 'comment_required'; end if;
    update public.content_reviews set status = 'approved', approved_hash = p_hash,
      minor_changes = (p_action = 'approve_minor'),
      reviewed_by_name = who, reviewed_at = now(), version = version + 1, updated_at = now()
      where item_kind = p_kind and item_id = p_id returning * into cur;
    insert into public.content_review_events (item_kind, item_id, action, comment, actor, actor_name)
      values (p_kind, p_id,
        case when p_action = 'approve_minor' then 'approved_minor' else 'approved' end,
        note, auth.uid(), who);

  elsif p_action = 'flag' then
    if note is null then raise exception 'comment_required'; end if;
    update public.content_reviews set status = 'flagged', approved_hash = null, minor_changes = false,
      reviewed_by_name = who, reviewed_at = now(), version = version + 1, updated_at = now()
      where item_kind = p_kind and item_id = p_id returning * into cur;
    insert into public.content_review_events (item_kind, item_id, action, comment, actor, actor_name)
      values (p_kind, p_id, 'flagged', note, auth.uid(), who);

  elsif p_action = 'edit' then
    if p_edits is null or jsonb_typeof(p_edits) <> 'object' then raise exception 'edits_required'; end if;
    if p_edits = cur.edits then raise exception 'no_change'; end if;
    prev := cur.edits;
    -- An edit to approved content needs approving again.
    update public.content_reviews set edits = p_edits,
      status = case when status = 'approved' then 'draft' else status end,
      approved_hash = case when status = 'approved' then null else approved_hash end,
      minor_changes = case when status = 'approved' then false else minor_changes end,
      version = version + 1, updated_at = now()
      where item_kind = p_kind and item_id = p_id returning * into cur;
    insert into public.content_review_events
      (item_kind, item_id, action, comment, before_edits, after_edits, actor, actor_name)
      values (p_kind, p_id, 'edited', note,
        prev, p_edits, auth.uid(), who);

  elsif p_action = 'comment' then
    if note is null then raise exception 'comment_required'; end if;
    update public.content_reviews set version = version + 1, updated_at = now()
      where item_kind = p_kind and item_id = p_id returning * into cur;
    insert into public.content_review_events (item_kind, item_id, action, comment, actor, actor_name)
      values (p_kind, p_id, 'commented', note, auth.uid(), who);

  else -- reopen
    update public.content_reviews set status = 'draft', approved_hash = null, minor_changes = false,
      version = version + 1, updated_at = now()
      where item_kind = p_kind and item_id = p_id returning * into cur;
    insert into public.content_review_events (item_kind, item_id, action, comment, actor, actor_name)
      values (p_kind, p_id, 'reopened', note, auth.uid(), who);
  end if;

  return cur;
end $$;
