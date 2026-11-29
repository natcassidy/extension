import { render } from 'preact';
import './styles/base.css';
import './styles/options.css';
import { Options } from './options/Options.tsx';
import { defaultSettings, loadSettings } from './storage/settings.ts';

void loadSettings()
  .catch(() => defaultSettings())
  .then((settings) => render(<Options initial={settings} />, document.getElementById('app')!));
