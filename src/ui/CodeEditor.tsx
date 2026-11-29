import { useEffect, useRef } from 'preact/hooks';

interface Props {
  id: string;
  label: string;
  value: string;
  language: 'sql' | 'javascript';
  readOnly?: boolean;
  onInput: (v: string) => void;
  /** Ctrl+Enter (or Cmd+Enter). */
  onRun: () => void;
}

/** A plain textarea that behaves a little like an editor: Tab indents, Ctrl+Enter runs. */
export function CodeEditor({ id, label, value, language, readOnly, onInput, onRun }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const lines = Math.min(16, Math.max(5, value.split('\n').length + 1));

  useEffect(() => {
    // Only take focus when the page already has it (never on a fresh tab).
    if (document.hasFocus() && !readOnly) ref.current?.focus({ preventScroll: true });
  }, [readOnly]);

  return (
    <div class="editor">
      <label class="sr-only" for={id}>
        {label}
      </label>
      <textarea
        ref={ref}
        id={id}
        class="code code-input"
        rows={lines}
        spellcheck={false}
        autocomplete="off"
        autocapitalize="off"
        data-language={language}
        data-testid="editor"
        value={value}
        readOnly={readOnly}
        onInput={(e) => onInput((e.target as HTMLTextAreaElement).value)}
        onKeyDown={(e) => {
          const t = e.currentTarget;
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            onRun();
          } else if (e.key === 'Tab' && !e.shiftKey && !readOnly) {
            e.preventDefault();
            const { selectionStart: a, selectionEnd: b } = t;
            const next = `${t.value.slice(0, a)}  ${t.value.slice(b)}`;
            onInput(next);
            requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2));
          } else if (e.key === 'Escape') {
            t.blur(); // leaves the editor so Tab can move on and Escape can skip
          }
        }}
      />
    </div>
  );
}
