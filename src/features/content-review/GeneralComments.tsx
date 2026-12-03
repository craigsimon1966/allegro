import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { MarginLayout } from '@/components/MarginLayout';
import { Label, SectionRule } from '@/components/Label';
import { Button } from '@/components/Button';
import { VoiceInputButton } from '@/components/VoiceInputButton';
import {
  GENERAL,
  loadCommentDraft,
  loadItemEvents,
  MAX_COMMENT,
  refreshContentReviews,
  reviewItem,
  saveCommentDraft,
  useReviewStore,
  type ReviewEvent,
} from '@/lib/contentReview';
import {
  addSpoken,
  canSpeak,
  formatWhen,
  ReviewGate,
  useReviewAccess,
  VOICE_NOTE,
} from './reviewCommon';

// /review/general: feedback that isn't about one item (Craig, 4 Dec 2026). Saved as comments
// against the "general" item, so they count in the comment tally and show in recent activity.

export default function GeneralComments() {
  const access = useReviewAccess();
  return (
    <ReviewGate access={access} path="/review/general">
      {() => <General />}
    </ReviewGate>
  );
}

function General() {
  const row = useReviewStore((s) =>
    s.rows.find((r) => (r.item_kind as string) === GENERAL.kind && r.item_id === GENERAL.id),
  );
  const [comment, setComment] = useState(() => loadCommentDraft(GENERAL.kind, GENERAL.id));
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');

  const loadEvents = useCallback(() => {
    void loadItemEvents(GENERAL.kind, GENERAL.id).then(setEvents);
  }, []);
  useEffect(() => {
    void refreshContentReviews();
    loadEvents();
  }, [loadEvents]);
  useEffect(() => saveCommentDraft(GENERAL.kind, GENERAL.id, comment), [comment]);

  const save = async () => {
    if (!comment.trim()) {
      setProblem('Please write a comment first.');
      return;
    }
    setBusy(true);
    setProblem('');
    setDone('');
    try {
      await reviewItem({
        kind: GENERAL.kind,
        id: GENERAL.id,
        action: 'comment',
        version: row?.version ?? 0,
        comment,
      });
      setComment('');
      setDone('Comment saved.');
      loadEvents();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const comments = events.filter((e) => e.comment);

  return (
    <>
      <SiteHeader />
      <main id="main">
        <MarginLayout className="lg:mx-auto lg:max-w-[960px]">
          <p>
            <Link className="font-bold text-green-700 underline" to="/review">
              Back to the review queue
            </Link>
          </p>
          <Label className="mt-4">Content review</Label>
          <h1 className="mt-1 text-[28px] leading-tight">General comments</h1>
          <p className="mt-2 max-w-prose">
            For feedback that isn’t about one item: the overall approach, something that keeps
            coming up, or ideas for the content as a whole.
          </p>

          <section className="mt-6" aria-labelledby="general-new-h">
            <SectionRule id="general-new-h">Your comment</SectionRule>
            <label htmlFor="general-comment" className="mb-1.5 mt-3 block font-bold">
              Comment
            </label>
            <div className="flex items-start gap-2">
              <textarea
                id="general-comment"
                rows={5}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                aria-describedby={canSpeak ? 'general-voice-note' : undefined}
                className="w-full rounded border-2 border-ink bg-field px-3 py-2 text-[17px] text-ink"
              />
              <VoiceInputButton onText={(t) => setComment((c) => addSpoken(c, t))} />
            </div>
            {comment.length > MAX_COMMENT * 0.8 && (
              <p
                className={`mt-1.5 text-[15px] font-bold ${comment.length > MAX_COMMENT ? 'text-error' : 'text-ink'}`}
              >
                {comment.length.toLocaleString('en-AU')} of {MAX_COMMENT.toLocaleString('en-AU')}{' '}
                characters
              </p>
            )}
            {canSpeak && (
              <p id="general-voice-note" className="mt-1.5 text-[15px] text-muted">
                {VOICE_NOTE}
              </p>
            )}
            {problem && (
              <p role="alert" className="mt-2 font-bold text-error">
                {problem}
              </p>
            )}
            {done && (
              <p role="status" className="mt-2 font-bold text-success">
                {done}
              </p>
            )}
            <Button className="mt-3" onClick={() => void save()} disabled={busy}>
              Save comment
            </Button>
          </section>

          <section className="mt-8" aria-labelledby="general-list-h">
            <SectionRule id="general-list-h">
              {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
            </SectionRule>
            {!comments.length && <p className="mt-2 text-muted">No general comments yet.</p>}
            <ol className="mt-1">
              {comments.map((e) => (
                <li key={e.id} className="border-b border-rule py-2 text-[15px]">
                  <p>
                    <strong>{e.actor_name}</strong>,{' '}
                    <span className="text-muted">{formatWhen(e.created_at)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{e.comment}</p>
                </li>
              ))}
            </ol>
          </section>
        </MarginLayout>
      </main>
    </>
  );
}
