import '@javel/shared-ui/styles.css';
import { applyTheme, readTheme } from '@javel/shared-ui/hooks/use-theme';
import { captureInstallPrompt } from '@javel/shared-ui/lib/install-app';
import { createRoot } from 'react-dom/client';

import { createApp } from './app/create-app.tsx';

const container = document.querySelector('#root');
if (container === null) {
  throw new Error('The #root element is missing from index.html.');
}

captureInstallPrompt('accountant');
applyTheme(readTheme());
createRoot(container).render(await createApp());
