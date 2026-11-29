// The key list, opened with "?".
import { Modal } from './Modal.tsx';

const KEYS: [string, string][] = [
  ['1 – 4', 'Pick an answer'],
  ['Enter', 'Check, continue, or take an offer'],
  ['Escape', 'Skip the card, say "not now", or close a window'],
  ['Tab', 'Move between buttons and fields'],
  ['?', 'Show these keys'],
];

export function KeysDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Keys" sub="Everything works from the keyboard." class="keys" testid="keys" onClose={onClose}>
      <dl class="keys-list">
        {KEYS.map(([k, what]) => (
          <div key={k}>
            <dt>
              <kbd>{k}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
