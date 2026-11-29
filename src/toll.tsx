import { render } from 'preact';
import './styles/base.css';
import { TollApp } from './ui/TollApp.tsx';
import { loadEvents } from './storage/eventLog.ts';
import { defaultSettings, loadSettings } from './storage/settings.ts';

async function start(): Promise<void> {
  const [events, settings] = await Promise.all([loadEvents().catch(() => []), loadSettings().catch(() => defaultSettings())]);
  const target = decodeURIComponent(location.hash.slice(1)) || '';
  const root = document.getElementById('app')!;
  root.textContent = '';
  render(<TollApp initialEvents={events} settings={settings} target={target} />, root);
}

void start();
