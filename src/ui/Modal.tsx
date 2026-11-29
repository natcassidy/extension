// A native modal <dialog>: Chrome moves focus in, keeps Tab inside, closes
// on Escape and gives focus back to whatever opened it.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

interface Props {
  title: string;
  /** A short line beside the title. */
  sub?: string;
  class?: string;
  testid?: string;
  onClose: () => void;
  children: ComponentChildren;
}

export function Modal({ title, sub, class: cls, testid, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = `dlg-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  useLayoutEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);
  return (
    <dialog ref={ref} class={`journal ${cls ?? ''}`} aria-labelledby={id} onClose={onClose} onCancel={onClose} data-testid={testid}>
      <div class="journal-inner">
        <header class="journal-head">
          <h2 id={id} class="label">
            {title}
          </h2>
          {sub && <span class="muted">{sub}</span>}
          <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
            CLOSE
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
