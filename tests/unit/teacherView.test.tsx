import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TeacherView } from '@/features/content-review/TeacherView';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <TeacherView unitId="alg-02-simplifying" open={open} onToggle={() => setOpen((v) => !v)} />
  );
}

describe('teacher view inside the review screen', () => {
  it('shows the real learn page in a frame on the same page, and hides it again', () => {
    render(<Harness />);
    expect(screen.queryByTitle('The unit as a teacher sees it')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the teacher view here' }));
    const frame = screen.getByTitle('The unit as a teacher sees it');
    expect(frame.getAttribute('src')).toBe('/learn/alg-02-simplifying');
    fireEvent.click(screen.getByRole('button', { name: 'Hide the teacher view' }));
    expect(screen.queryByTitle('The unit as a teacher sees it')).toBeNull();
  });
});
