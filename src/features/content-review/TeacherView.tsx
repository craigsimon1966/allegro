import { Button } from '@/components/Button';

/**
 * The unit as a teacher sees it, inside the review screen. Leaving the page (or switching tabs)
 * ends browser speech recognition, so a reviewer dictating a comment looks at the teacher view
 * here instead. It is the real /learn page in a frame, so it always matches what teachers get.
 */
export function TeacherView({
  unitId,
  open,
  onToggle,
}: {
  unitId: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div id="teacher-view" className="mt-3 scroll-mt-4">
      <Button variant="secondary" onClick={onToggle} aria-expanded={open}>
        {open ? 'Hide the teacher view' : 'Show the teacher view here'}
      </Button>
      {open && (
        <iframe
          title="The unit as a teacher sees it"
          src={`/learn/${encodeURIComponent(unitId)}`}
          className="mt-3 block h-[65vh] min-h-[420px] w-full rounded-sm border-2 border-ink bg-surface"
        />
      )}
    </div>
  );
}
