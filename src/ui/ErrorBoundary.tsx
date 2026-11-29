// Catches a crash in one part of the page so the rest keeps working. Pip
// never shows a stack trace; the details go to the console.
import { Component, type ComponentChildren } from 'preact';

interface Props {
  /** What broke, in a few words ("the journal"). */
  what: string;
  children: ComponentChildren;
  /** Called when the user dismisses it (e.g. to close a dialog). */
  onReset?: () => void;
}

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(err: unknown): void {
    console.error(`Pip: ${this.props.what} tripped over something`, err);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section class="panel card-panel oops" role="alert" data-testid="oops">
        <div class="card-body">
          <h2 class="prompt">Pip tripped over {this.props.what}.</h2>
          <p class="muted">Your progress is safe. Try again, or open a new tab.</p>
          <button
            type="button"
            class="btn go"
            onClick={() => {
              this.setState({ failed: false });
              this.props.onReset?.();
            }}
          >
            TRY AGAIN
          </button>
        </div>
      </section>
    );
  }
}
