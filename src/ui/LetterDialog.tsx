// Pip's weekly letter, opened from the envelope by the nest.
import type { Letter } from '../engine/letter.ts';
import { Modal } from './Modal.tsx';

export function LetterDialog({ letter, onClose }: { letter: Letter; onClose: () => void }) {
  return (
    <Modal title="A letter from Pip" sub={`About week ${letter.week.slice(-2).replace(/^0/, '')}`} class="letter" testid="letter" onClose={onClose}>
      <article class="letter-paper">
        <p>{letter.greeting}</p>
        {letter.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <p class="signoff">{letter.signoff}</p>
        {letter.ps && <p class="muted">{letter.ps}</p>}
      </article>
    </Modal>
  );
}
