import { render } from 'preact';
import './styles/base.css';
import { App } from './ui/App.tsx';
import { loadEvents } from './storage/eventLog.ts';
import { defaultSettings, loadSettings } from './storage/settings.ts';

async function start(): Promise<void> {
  const [events, settings] = await Promise.all([
    loadEvents().catch((err) => {
      console.warn('Pip: could not read the event log', err);
      return [];
    }),
    loadSettings().catch(() => defaultSettings()),
  ]);
  const root = document.getElementById('app')!;
  root.textContent = '';
  render(<App initialEvents={events} initialSettings={settings} />, root);
  performance.mark('pip-card-ready');
}

void start();
